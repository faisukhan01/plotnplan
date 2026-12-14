/* ============================================================
   PLOT & PLAN — Live 3D/5D Prototype · journey.js  (v2.0)
   6-stage journey: Blueprint → Build 3D → Explore → 4D Time →
   5D Cost (popup card) → Inside Tour (furnished walkthrough).
   Plus: room cost popups, auto orbit tour, embed mode, keys.
   ============================================================ */
(function () {
  'use strict';
  const PNP = window.PNP;
  const EASE = PNP.EASE;
  function $(id) { return document.getElementById(id); }

  const els = {
    hud: $('hud'), hudKick: $('hudKick'), hudTitle: $('hudTitle'), hudBody: $('hudBody'),
    popup: $('roomPopup'), rpFloor: $('rpFloor'), rpName: $('rpName'), rpArea: $('rpArea'),
    rpCost: $('rpCost'), rpDims: $('rpDims'), rpClose: $('rpClose'),
    pills: Array.prototype.slice.call(document.querySelectorAll('.stage-pill')),
    backBtn: $('backBtn'), nextBtn: $('nextBtn'), tourBtn: $('tourBtn'),
    siTitle: $('siTitle'), siHint: $('siHint'),
    timelinePanel: $('timelinePanel'), phaseSlider: $('phaseSlider'), tlMonth: $('tlMonth'),
    tlPlay: $('tlPlay'), phaseChips: $('phaseChips'),
    costModal: $('costModal'), costCard: $('costCard'), costClose: $('costClose'),
    costReopen: $('costReopen'), cpTotal: $('cpTotal'), cpRate: $('cpRate'), cpRows: $('cpRows'),
    landing: $('landing'), startBtn: $('startBtn'), canvas: $('c')
  };

  PNP.state = { stage: -1, tourOn: false, playing: false, selectedRoom: -1, sliderG: 0, committed: 0, shownCost: 0 };
  const S = PNP.state;

  /* ---------------- stage definitions ---------------- */
  const STAGES = [
    {
      key: 'blueprint', title: 'Stage 1 · The Blueprint',
      hint: 'An architect-grade floor plan draws itself in real time',
      next: 'Build in 3D →',
      hud: ['1 · BLUEPRINT · 2D', 'A real 2D floor plan', 'Walls, room fills, furniture symbols and dimensions draw themselves on a full drawing sheet — the exact plan that is about to become a live 3D model.']
    },
    {
      key: 'build', title: 'Stage 2 · Blueprint → 3D',
      hint: 'The model rises live — real geometry, no video',
      next: 'Explore the model →',
      hud: ['2 · BUILD · 3D GEOMETRY', 'Geometry rises from the plan', 'Every wall, slab and window is real 3D geometry, built procedurally — not a video, not an image.']
    },
    {
      key: 'explore', title: 'Stage 3 · Explore in Real Time',
      hint: 'Drag to orbit · click any room for its live cost card',
      next: 'Add the 4th Dimension →',
      hud: ['3 · EXPLORE · REAL-TIME 3D', 'Walk around your future home', 'Drag to orbit, scroll to zoom, and click any room — its area and indicative cost appear instantly.']
    },
    {
      key: 'time4d', title: 'Stage 4 · 4D — Time',
      hint: 'Drag the timeline: the house builds itself month by month',
      next: 'Add the 5th Dimension →',
      hud: ['4 · TIME · CONSTRUCTION PROGRAMME', 'The 4th dimension: time', 'Drag the timeline — the house builds itself month by month, from foundation to handover, exactly to programme.']
    },
    {
      key: 'cost5d', title: 'Stage 5 · 5D — Cost',
      hint: 'Budget accrues live — summary card pops up, close it anytime',
      next: 'Inside the House →',
      hud: ['5 · COST · 5D BUDGET', 'The 5th dimension: cost', 'Cost is joined to the model — as time advances, the committed budget grows. The summary card pops up; close it to explore the model freely.']
    },
    {
      key: 'tour', title: 'Stage 6 · Inside Tour',
      hint: 'Walk in — every room fully furnished, roof off for the view',
      next: 'Replay Journey ↺',
      hud: ['6 · INSIDE TOUR · WALKTHROUGH', 'Step inside your future home', 'Fly through every room — lounge, kitchen, bedrooms, baths, stair, terrace, lawn and poolside. Drag to look around, pick rooms below.']
    }
  ];

  /* ---------------- ui helpers ---------------- */
  let camTween = null;
  function flyTo(preset, dur, onDone) {
    if (camTween) PNP.killTween(camTween);
    PNP.controls.enabled = false;
    camTween = PNP.flyTo(preset, dur, function () {
      camTween = null;
      PNP.controls.enabled = (S.stage === 2);
      if (PNP.controls.enabled) PNP.controls.update();
      if (onDone) onDone();
    });
  }
  function setPills(active) {
    els.pills.forEach(function (p, i) {
      p.classList.toggle('active', i === active);
      p.classList.remove('locked');
    });
    // journey progress bar in the navbar (stage 1..6 → 1/6..6/6)
    const pct = active < 0 ? 0 : ((active + 1) / els.pills.length) * 100;
    document.documentElement.style.setProperty('--sp', pct.toFixed(1) + '%');
  }
  function showHud(def) {
    els.hudKick.textContent = def[0];
    els.hudTitle.textContent = def[1];
    els.hudBody.textContent = def[2];
    els.hud.classList.remove('hidden');
  }

  /* ================= STAGE 0 · BLUEPRINT ================= */
  const bp = PNP.bp;
  const bpLines = [bp.plotOutline, bp.outerLine, bp.upperOutline, bp.garageOutline, bp.doorArc]
    .concat(bp.sheetLines).concat(bp.dim).concat(bp.rooms).concat(bp.furn);
  const bpMeshes = bp.walls2d.concat(bp.glass2d);
  function resetBlueprint() {
    bpLines.forEach(function (l) { l.geometry.setDrawRange(0, 0); });
    bp.tints.forEach(function (t) { t.material.opacity = 0; });
    bp.grid.material.opacity = 0;
    bp.paper.material.opacity = 1;
    bpMeshes.forEach(function (m) { m.material.opacity = 1; });
    PNP.ROOMS.forEach(function (r) { PNP.setLabelVisible(r.label, false); });
    [bp.dimWidth, bp.dimDepth, bp.dimArea, bp.tbLabel, bp.nLabel].forEach(function (l) { PNP.setLabelVisible(l, false); });
    bpGroupVisible(true);
  }
  function bpGroupVisible(v) { bp.grid.parent.visible = v; }
  function drawLine(line, dur, delay) {
    const count = line.geometry.attributes.position.count;
    PNP.tween({
      dur: dur, delay: delay, ease: EASE.oCubic,
      update: function (k) { line.geometry.setDrawRange(0, Math.round(k * count)); }
    });
  }
  let bpAnims = [];
  function killBpAnims() { bpAnims.forEach(PNP.killTween); bpAnims = []; }
  function playBlueprint() {
    killBpAnims();
    resetBlueprint();
    // sheet + grid fade in
    bpAnims.push(PNP.tween({ dur: 550, update: function (k) { bp.grid.material.opacity = 0.4 * k; } }));
    // sheet border + title block
    bp.sheetLines.forEach(function (l, i) { drawLine(l, 340, 100 + i * 110); });
    // plot outline
    drawLine(bp.plotOutline, 600, 400);
    // wall poché fades in as a block
    bpAnims.push(PNP.tween({
      dur: 700, delay: 780, ease: EASE.oCubic,
      update: function (k) { bpMeshes.forEach(function (m) { m.material.opacity = k; }); }
    }));
    drawLine(bp.doorArc, 300, 1230);
    // room lines + tints staggered
    bp.rooms.forEach(function (line, i) {
      const d = 1150 + i * 88;
      drawLine(line, 260, d);
      bpAnims.push(PNP.tween({
        dur: 340, delay: d + 80, ease: EASE.oCubic,
        update: function (k) { bp.tints[i].material.opacity = (PNP.ROOMS[i].y > 0 ? 0.16 : 0.3) * k; }
      }));
    });
    // furniture plan symbols
    bp.furn.forEach(function (line, i) {
      drawLine(line, 180, 1150 + bp.rooms.length * 88 + i * 16);
    });
    const afterRooms = 1150 + bp.rooms.length * 88 + 240;
    drawLine(bp.outerLine, 420, afterRooms);
    drawLine(bp.garageOutline, 340, afterRooms + 210);
    drawLine(bp.upperOutline, 480, afterRooms + 420);
    // labels
    PNP.ROOMS.forEach(function (r, i) {
      bpAnims.push(PNP.tween({
        dur: 10, delay: afterRooms + 660 + i * 62,
        update: function () {}, done: function () { PNP.setLabelVisible(r.label, true); }
      }));
    });
    bpAnims.push(PNP.tween({ dur: 10, delay: afterRooms + 660 + PNP.ROOMS.length * 62 + 180, update: function () {}, done: function () {
      PNP.setLabelVisible(bp.dimWidth, true);
      PNP.setLabelVisible(bp.dimDepth, true);
      PNP.setLabelVisible(bp.dimArea, true);
      PNP.setLabelVisible(bp.tbLabel, true);
      PNP.setLabelVisible(bp.nLabel, true);
    } }));
  }
  function fadeBlueprintTo(opLine, opTint, opGrid, dur) {
    killBpAnims();
    const starts = bpLines.map(function (l) { return l.material.opacity; });
    const meshStarts = bpMeshes.map(function (m) { return m.material.opacity; });
    const tintStarts = bp.tints.map(function (t) { return t.material.opacity; });
    const gridStart = bp.grid.material.opacity;
    const paperStart = bp.paper.material.opacity;
    PNP.tween({
      dur: dur, ease: EASE.oCubic,
      update: function (k) {
        bpLines.forEach(function (l, i) { l.material.opacity = starts[i] + (opLine - starts[i]) * k; });
        bpMeshes.forEach(function (m, i) { m.material.opacity = meshStarts[i] + (opLine - meshStarts[i]) * k; });
        bp.tints.forEach(function (t, i) { t.material.opacity = tintStarts[i] + (opTint - tintStarts[i]) * k; });
        bp.grid.material.opacity = gridStart + (opGrid - gridStart) * k;
        bp.paper.material.opacity = paperStart * (1 - k);
      }
    });
    PNP.ROOMS.forEach(function (r) { PNP.setLabelVisible(r.label, false); });
    [bp.dimWidth, bp.dimDepth, bp.dimArea, bp.tbLabel, bp.nLabel].forEach(function (l) { PNP.setLabelVisible(l, false); });
  }
  // fully-drawn blueprint, labels hidden (used by stage 1 before the build)
  function showFullBlueprint() {
    bpLines.forEach(function (l) { l.geometry.setDrawRange(0, l.geometry.attributes.position.count); });
    bp.tints.forEach(function (t, i) { t.material.opacity = PNP.ROOMS[i].y > 0 ? 0.16 : 0.3; });
    bp.grid.material.opacity = 0.4;
    bp.paper.material.opacity = 1;
    bpMeshes.forEach(function (m) { m.material.opacity = 0.96; });
    PNP.ROOMS.forEach(function (r) { PNP.setLabelVisible(r.label, false); });
    [bp.dimWidth, bp.dimDepth, bp.dimArea, bp.tbLabel, bp.nLabel].forEach(function (l) { PNP.setLabelVisible(l, false); });
    bpGroupVisible(true);
  }

  /* ================= STAGE 1 · BUILD 3D ================= */
  let buildTimers = [];
  function killBuild() {
    buildTimers.forEach(function (t) { clearTimeout(t.t); if (t.tw) PNP.killTween(t.tw); });
    buildTimers = [];
  }
  function playBuild(thenAutoNext) {
    killBuild();
    PNP.setAllPhases(0);
    PNP.setFurnishings(0);
    let delay = 500;
    PNP.PHASE_PART_COUNTS.forEach(function (count, pi) {
      const dur = 750 + count * 95;
      buildTimers.push({
        t: setTimeout(function () {
          const tw = PNP.tween({
            dur: dur, ease: EASE.oCubic,
            update: function (k) { PNP.setPhaseProgress(pi, k); }
          });
          buildTimers.push({ tw: tw });
          // furnishings pop in with the fittings phase
          if (pi === 3) {
            const ftw = PNP.tween({
              dur: dur * 0.85, delay: dur * 0.25, ease: EASE.oCubic,
              update: function (k) { PNP.setFurnishings(k); }
            });
            buildTimers.push({ tw: ftw });
          }
        }, delay)
      });
      delay += dur * 0.72; // phases overlap for flow
    });
    if (thenAutoNext) {
      buildTimers.push({ t: setTimeout(function () { if (S.stage === 1) goStage(2); }, delay + 1000) });
    }
  }

  /* ================= STAGE 2 · EXPLORE / POPUPS ================= */
  function closePopup() {
    if (S.selectedRoom >= 0) {
      bp.highlights[S.selectedRoom].visible = false;
      S.selectedRoom = -1;
    }
    // reset inline styles too — the per-frame projector may have set opacity:1 inline
    els.popup.style.opacity = 0;
    els.popup.style.pointerEvents = 'none';
    els.popup.classList.add('hidden');
  }
  function selectRoom(idx) {
    if (S.selectedRoom >= 0 && S.selectedRoom !== idx) bp.highlights[S.selectedRoom].visible = false;
    const r = PNP.ROOMS[idx];
    S.selectedRoom = idx;
    bp.highlights[idx].visible = true;
    els.rpFloor.textContent = r.floor.toUpperCase();
    els.rpName.textContent = r.name;
    els.rpArea.textContent = r.sqft.toLocaleString() + ' sqft';
    els.rpCost.textContent = 'PKR ' + r.cost.toLocaleString();
    els.rpDims.textContent = r.dims;
    els.popup.classList.remove('hidden');
  }
  PNP.onFrame(function () {
    if (S.selectedRoom >= 0 && S.stage === 2) {
      const r = PNP.ROOMS[S.selectedRoom];
      const p = PNP.project(r.cx, r.y + (r.y > 0 ? 3.1 : 3.5), r.cz);
      if (p.behind) { els.popup.style.opacity = 0; els.popup.style.pointerEvents = 'none'; return; }
      els.popup.style.opacity = 1;
      els.popup.style.pointerEvents = 'auto';
      els.popup.style.left = p.x + 'px';
      els.popup.style.top = p.y + 'px';
    }
  });
  // click vs drag detection
  let downPos = null;
  els.canvas.addEventListener('pointerdown', function (e) { downPos = [e.clientX, e.clientY]; if (S.tourOn) stopTour(); });
  els.canvas.addEventListener('click', function (e) {
    if (S.stage !== 2) return;
    if (downPos && Math.hypot(e.clientX - downPos[0], e.clientY - downPos[1]) > 6) return;
    const idx = PNP.pickRoom(e.clientX, e.clientY);
    if (idx >= 0) selectRoom(idx); else closePopup();
  });
  els.canvas.addEventListener('pointermove', function (e) {
    if (S.stage !== 2) { els.canvas.style.cursor = 'grab'; return; }
    const idx = PNP.pickRoom(e.clientX, e.clientY);
    els.canvas.style.cursor = idx >= 0 ? 'pointer' : 'grab';
  });
  els.rpClose.addEventListener('click', closePopup);

  /* ================= STAGE 3/4 · 4D + 5D ================= */
  // phase chips
  const chipEls = PNP.PHASES.map(function (p) {
    const el = document.createElement('span');
    el.className = 'phase-chip';
    el.textContent = p.chip;
    els.phaseChips.appendChild(el);
    return el;
  });
  // cost rows
  const rowEls = PNP.PHASES.map(function (p) {
    const row = document.createElement('div');
    row.className = 'cp-row';
    row.innerHTML = '<div class="t"><span>' + p.name + '</span><b>PKR ' + p.cost.toLocaleString() + '</b></div>' +
                    '<div class="bar"><i></i></div>';
    els.cpRows.appendChild(row);
    return { fill: row.querySelector('.bar i') };
  });

  function applyBuild(g, opts) {
    g = Math.max(0, Math.min(1, g));
    S.sliderG = g;
    const month = g * PNP.MONTHS;
    let committed = 0;
    let fittingsLocal = 0;
    PNP.PHASES.forEach(function (p, i) {
      const local = Math.max(0, Math.min(1, (month - p.m0) / (p.m1 - p.m0)));
      PNP.setPhaseProgress(i, local);
      committed += p.cost * local;
      chipEls[i].className = 'phase-chip' + (local >= 1 ? ' done' : local > 0 ? ' now' : '');
      rowEls[i].fill.style.width = (local * 100).toFixed(1) + '%';
      if (i === 3) fittingsLocal = local;
    });
    PNP.setFurnishings(fittingsLocal);
    S.committed = committed;
    els.tlMonth.textContent = 'Month ' + (month).toFixed(1) + ' of ' + PNP.MONTHS;
    els.phaseSlider.style.background = 'linear-gradient(90deg,#2176F0 0%,#2176F0 ' + (g * 100) + '%,#DFE9F5 ' + (g * 100) + '%)';
    if (S.stage === 4 || (opts && opts.cost)) updateCostPanel();
  }
  let costTween = null;
  function updateCostPanel() {
    const target = S.committed;
    const from = S.shownCost;
    if (costTween) PNP.killTween(costTween);
    costTween = PNP.tween({
      dur: 450, ease: EASE.oCubic,
      update: function (k) {
        S.shownCost = from + (target - from) * k;
        els.cpTotal.textContent = Math.round(S.shownCost).toLocaleString();
      }
    });
    const pct = Math.round(target / PNP.TOTAL_COST * 100);
    els.cpRate.textContent = '≈ ' + pct + '% of budget committed · ' +
      'PKR ' + Math.round(PNP.TOTAL_COST - target).toLocaleString() + ' remaining';
  }
  // slider events
  els.phaseSlider.addEventListener('input', function () {
    stopPlay();
    applyBuild(els.phaseSlider.value / 1000);
  });
  els.phaseSlider.addEventListener('pointerdown', stopPlay);
  // play animation
  let playTween = null;
  function stopPlay() {
    if (playTween) { PNP.killTween(playTween); playTween = null; }
    S.playing = false;
    els.tlPlay.textContent = '▶ Play build';
  }
  els.tlPlay.addEventListener('click', function () {
    if (S.playing) { stopPlay(); return; }
    const from = S.sliderG > 0.97 ? 0 : S.sliderG;
    S.playing = true;
    els.tlPlay.textContent = '⏸ Pause';
    playTween = PNP.tween({
      dur: 14000, ease: function (t) { return t; },
      update: function (k) {
        const g = from + (1 - from) * k;
        els.phaseSlider.value = g * 1000;
        applyBuild(g);
      },
      done: function () {
        S.playing = false;
        els.tlPlay.textContent = '↺ Replay build';
      }
    });
  });

  /* ================= 5D COST POPUP CARD ================= */
  let costModalOpen = false;
  function openCostModal() {
    costModalOpen = true;
    els.costModal.classList.add('show');
    els.costCard.classList.add('show');
    els.costReopen.classList.remove('show');
  }
  function closeCostModal() {
    costModalOpen = false;
    els.costModal.classList.remove('show');
    els.costCard.classList.remove('show');
    if (S.stage === 4) els.costReopen.classList.add('show');
  }
  els.costClose.addEventListener('click', closeCostModal);
  els.costReopen.addEventListener('click', openCostModal);
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && costModalOpen) closeCostModal();
  });

  /* ================= AUTO ORBIT TOUR ================= */
  let tourT = 0, lastNow = 0;
  function startTour() {
    S.tourOn = true;
    PNP.controls.enabled = false;
    els.tourBtn.classList.add('on');
    els.tourBtn.innerHTML = '⏹ Stop Tour';
    tourT = Math.atan2(PNP.CAMS.hero.pos[2], PNP.CAMS.hero.pos[0]); // start near current angle
  }
  function stopTour() {
    if (!S.tourOn) return;
    S.tourOn = false;
    els.tourBtn.classList.remove('on');
    els.tourBtn.innerHTML = '⟳ Auto Tour';
    PNP.controls.enabled = (S.stage === 2);
    if (PNP.controls.enabled) PNP.controls.update();
  }
  els.tourBtn.addEventListener('click', function () { S.tourOn ? stopTour() : startTour(); });
  PNP.onFrame(function (now) {
    const dt = Math.min(0.05, (now - lastNow) / 1000 || 0.016);
    lastNow = now;
    if (S.tourOn) {
      tourT += dt * 0.30;
      const radius = 16.5 + Math.sin(tourT * 0.35) * 2.2;
      const height = 7.5 + Math.sin(tourT * 0.22) * 2.6;
      PNP.camera.position.set(Math.sin(tourT) * radius, height, Math.cos(tourT) * radius);
      PNP.controls.target.lerp(new THREE.Vector3(0, 2.3, 0), 0.06);
      PNP.camera.lookAt(PNP.controls.target);
    }
  });

  /* ================= STAGE MACHINE ================= */
  let autoNextTimer = null;
  function hideBpLabels() {
    PNP.ROOMS.forEach(function (r) { PNP.setLabelVisible(r.label, false); });
    [bp.dimWidth, bp.dimDepth, bp.dimArea, bp.tbLabel, bp.nLabel].forEach(function (l) { PNP.setLabelVisible(l, false); });
  }
  function goStage(i) {
    if (autoNextTimer) { clearTimeout(autoNextTimer); autoNextTimer = null; }
    if (S.tourOn) stopTour();
    if (S.playing) stopPlay();
    if (S.stage === 5 && i !== 5) PNP.tour.exit();
    closePopup();
    killBuild();
    killBpAnims();
    PNP.controls.autoRotate = false;
    S.stage = i;
    const def = STAGES[i];
    setPills(i);
    els.siTitle.textContent = def.title;
    els.siHint.textContent = def.hint;
    els.nextBtn.innerHTML = def.next;
    els.backBtn.style.visibility = i === 0 ? 'hidden' : 'visible';
    els.tourBtn.style.display = (i >= 2 && i <= 4) ? 'inline-flex' : 'none';
    els.timelinePanel.classList.toggle('hidden', !(i === 3 || i === 4));
    document.getElementById('footerNote').style.display = (i >= 3) ? 'none' : '';
    if (i !== 4) { els.costModal.classList.remove('show'); els.costCard.classList.remove('show'); els.costReopen.classList.remove('show'); costModalOpen = false; }
    if (i >= 2) hideBpLabels();
    showHud(def.hud);

    if (i === 0) {
      PNP.controls.enabled = false;
      PNP.setAllPhases(0);
      PNP.setFurnishings(0);
      flyTo('blueprint', 1300);
      playBlueprint();
    } else if (i === 1) {
      PNP.controls.enabled = false;
      showFullBlueprint();
      fadeBlueprintTo(0.16, 0.03, 0.10, 1600);
      flyTo('hero', 2800);
      playBuild(true);
    } else if (i === 2) {
      bpGroupVisible(false);
      PNP.setAllPhases(1);
      PNP.setFurnishings(1);
      flyTo('hero', 1100);
    } else if (i === 3) {
      bpGroupVisible(false);
      PNP.setAllPhases(1);
      PNP.setFurnishings(1);
      // dramatic reset: finished house dissolves back to foundation, then the timeline owns it
      const tw = PNP.tween({
        dur: 900, ease: EASE.oCubic,
        update: function (k) { PNP.setAllPhases(1 - k); PNP.setFurnishings(1 - k); },
        done: function () { S.sliderG = 0; els.phaseSlider.value = 0; applyBuild(0); }
      });
      buildTimers.push({ tw: tw });
      flyTo('fourD', 1500);
      els.tlPlay.textContent = '▶ Play build';
    } else if (i === 4) {
      bpGroupVisible(false);
      // opening 5D cold (slider never touched): show the finished house + full budget as the payoff view
      if (S.sliderG < 0.02) { S.sliderG = 1; els.phaseSlider.value = 1000; }
      applyBuild(S.sliderG);
      flyTo('fiveD', 1500);
      setTimeout(function () { if (S.stage === 4 && !costModalOpen) openCostModal(); }, 1100);
    } else if (i === 5) {
      bpGroupVisible(false);
      PNP.setAllPhases(1);
      PNP.setFurnishings(1);
      PNP.tour.enter();
    }
  }
  PNP.goStage = goStage;

  /* ---------------- navigation wiring ---------------- */
  els.nextBtn.addEventListener('click', function () {
    if (S.stage === -1) { startDemo(); return; }
    if (S.stage >= 5) { goStage(0); return; }
    goStage(S.stage + 1);
  });
  els.backBtn.addEventListener('click', function () {
    if (S.stage > 0) goStage(S.stage - 1);
  });
  els.pills.forEach(function (p) {
    p.addEventListener('click', function () {
      const i = parseInt(p.getAttribute('data-stage'), 10);
      if (S.stage === -1) startDemo();
      goStage(i);
    });
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowRight') { if (S.stage === -1) startDemo(); else goStage(Math.min(5, S.stage + 1)); }
    else if (e.key === 'ArrowLeft') { if (S.stage > 0) goStage(S.stage - 1); }
    else if (e.key >= '1' && e.key <= '6') { if (S.stage === -1) startDemo(); goStage(parseInt(e.key, 10) - 1); }
  });

  /* ---------------- landing / embed ---------------- */
  function startDemo() {
    els.landing.classList.add('hidden');
    goStage(0);
  }
  els.startBtn.addEventListener('click', startDemo);

  const params = new URLSearchParams(window.location.search);
  const isEmbed = params.get('embed') === '1';
  if (isEmbed) {
    document.body.classList.add('embed');
    els.landing.classList.add('hidden');
    setTimeout(function () { goStage(0); }, 350);
  } else {
    // overview idle state behind landing card
    setPills(-1);
    els.hud.classList.add('hidden');
    els.backBtn.style.visibility = 'hidden';
    els.siTitle.textContent = 'PLOT & PLAN · Live Product Prototype';
    els.siHint.textContent = 'Press Start — or navigate with ← → keys and pills above';
    els.nextBtn.innerHTML = '▶ Start the Journey';
    PNP.controls.enabled = true;             // gentle manual orbit behind landing
    PNP.controls.autoRotate = true;
    PNP.controls.autoRotateSpeed = 0.55;
  }
})();
