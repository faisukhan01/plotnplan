/* ============================================================
   PLOT & PLAN — Live 3D/5D Prototype · tour.js  (v2.0)
   Stage 6 · INSIDE TOUR — walk through the furnished home.
   - Roof cutaway + warm interior lights
   - Cinematic arc flights between rooms (over the walls)
   - Room chip bar UI + arrival tag + click-to-travel
   ============================================================ */
(function () {
  'use strict';
  const PNP = window.PNP;
  const EASE = PNP.EASE;
  if (!PNP.ROOMS) return;

  /* eye-level cameras per room (index = PNP.ROOMS index) */
  const CAMS = {
    0: { cam: [-1.15, 2.05, 4.05],look: [-4.95, 0.9, 0.9] },   // Lounge — corner diagonal
    1: { cam: [-2.55, 2.0, -0.35],look: [-4.85, 0.85, -3.5] }, // Dining
    2: { cam: [-1.5, 1.95, -1.4], look: [0.5, 0.8, -3.8] },    // Kitchen
    3: { cam: [1.95, 2.0, 0.0],  look: [5.1, 0.8, -3.6] },     // Bedroom 2
    4: { cam: [4.5, 2.5, 2.3],   look: [2.9, 0.4, 1.2] },     // Bath (G) — high corner listing shot
    5: { cam: [0.0, 1.9, 2.7],   look: [1.45, 0.8, 4.15] },    // Foyer
    6: { cam: [2.45, 1.9, 4.2],  look: [5.3, 1.9, 2.0] },      // Stair Hall
    7: { cam: [-5.0, 1.7, 7.0],  look: [-7.9, 0.85, 2.3] },   // Garage — through the open door
    8: { cam: [-0.7, 5.35, -0.4],look: [-4.5, 4.15, -2.8] },   // Master Suite
    9: { cam: [2.5, 5.35, -0.65],look: [2.5, 4.15, -4.0] },    // Bedroom 1
    10:{ cam: [0.35, 5.15, 1.35],look: [2.1, 4.25, -0.1] },    // Bath (U)
    11:{ cam: [-3.55, 5.3, 0.6], look: [-3.65, 4.15, 2.9] },   // Study
    12:{ cam: [1.8, 5.25, -0.1], look: [3.7, 4.2, 2.7] }       // Terrace
  };

  /* ---------------- tour stops = 13 rooms + lawn/garden + poolside ---------------- */
  const STOPS = PNP.ROOMS.map(function (r, i) {
    const c = CAMS[i] || { cam: [r.cx, (r.y > 0 ? 5.1 : 1.9), r.cz], look: [r.cx, (r.y > 0 ? 4.4 : 1.0), r.cz] };
    return {
      name: r.name === 'Terrace' ? 'Terrace · Balcony' : r.name,
      floor: r.floor, room: i,
      cam: c.cam, look: c.look
    };
  });
  STOPS.push({
    name: 'Lawn & Garden', floor: 'Outdoor', room: -1,
    cam: [-6.8, 1.6, 6.8], look: [-0.8, 0.8, 4.7]
  });
  STOPS.push({
    name: 'Poolside', floor: 'Outdoor', room: -1,
    cam: [5.6, 1.6, 4.8], look: [9.4, 0.5, -1.2]
  });

  let active = false, current = -1, flight = null, tagTimer = null;
  const els = {
    bar: document.getElementById('tourBar'),
    chips: document.getElementById('tourChips'),
    tag: document.getElementById('tourTag'),
    prev: document.getElementById('tourPrev'),
    next: document.getElementById('tourNext')
  };

  /* ---------------- chip bar ---------------- */
  const chipEls = [];
  STOPS.forEach(function (s, i) {
    const b = document.createElement('button');
    const outdoor = s.floor === 'Outdoor';
    b.className = 'tchip' + (outdoor ? ' outdoor' : '');
    b.innerHTML = (s.floor === 'Upper Floor' ? '<i class="up"></i>' : outdoor ? '<i class="out"></i>' : '<i></i>') + s.name;
    b.addEventListener('click', function () { flyRoom(i, 2000); });
    els.chips.appendChild(b);
    chipEls.push(b);
  });

  function setActive(i) {
    chipEls.forEach(function (c, k) { c.classList.toggle('active', k === i); });
    const on = chipEls[i];
    if (on && on.scrollIntoView) on.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
  }

  function showTag(i) {
    const s = STOPS[i];
    const r = s.room >= 0 ? PNP.ROOMS[s.room] : null;
    els.tag.innerHTML = '<b>' + s.name + '</b>' + (r ? '<span>' + r.sqft.toLocaleString() + ' sqft · ' + r.dims + '</span>' : '<span>Outdoor living</span>');
    els.tag.classList.add('show');
    if (tagTimer) clearTimeout(tagTimer);
    tagTimer = setTimeout(function () { els.tag.classList.remove('show'); }, 2600);
  }

  /* ---------------- enter / exit ---------------- */
  function enterTour() {
    if (active) return;
    active = true;
    current = -1;
    PNP.setRoofVisible(false);
    PNP.setInteriorLights(true);
    PNP.controls.minDistance = 0.35;
    PNP.controls.maxDistance = 4.6;
    PNP.controls.maxPolarAngle = 1.52;
    PNP.camera.fov = 55; PNP.camera.updateProjectionMatrix();   // wide-angle interior lens
    els.bar.classList.remove('hidden');
    flyRoom(0, 2600);
  }
  function exitTour() {
    if (!active) return;
    active = false;
    if (flight) { PNP.killTween(flight); flight = null; }
    PNP.setRoofVisible(true);
    PNP.setInteriorLights(false);
    PNP.controls.minDistance = 7;
    PNP.controls.maxDistance = 36;
    PNP.controls.maxPolarAngle = 1.42;
    PNP.camera.fov = 40; PNP.camera.updateProjectionMatrix();
    PNP.controls.enabled = false;
    els.bar.classList.add('hidden');
    els.tag.classList.remove('show');
    setActive(-1);
    current = -1;
  }

  /* ---------------- cinematic room flight (arc over the walls) ---------------- */
  function flyRoom(i, dur) {
    if (i < 0 || i >= STOPS.length || !active) return;
    if (flight) PNP.killTween(flight);
    current = i;
    setActive(i);
    PNP.controls.enabled = false;
    const stop = STOPS[i];
    const p0 = PNP.camera.position.clone();
    const l0 = PNP.controls.target.clone();
    const p2 = new THREE.Vector3(stop.cam[0], stop.cam[1], stop.cam[2]);
    const l1 = new THREE.Vector3(stop.look[0], stop.look[1], stop.look[2]);
    // arc control point: above the walls, midway
    const midX = (p0.x + p2.x) / 2, midZ = (p0.z + p2.z) / 2;
    const arcY = Math.max(p0.y, p2.y) + 3.4;
    const p1 = new THREE.Vector3(midX, arcY, midZ);
    const dist = p0.distanceTo(p2);
    const D = Math.max(1400, Math.min(2600, (dur || 2000) + dist * 60));
    const V = new THREE.Vector3();
    flight = PNP.tween({
      dur: D, ease: EASE.ioCubic,
      update: function (k) {
        // quadratic bezier: p0 -> p1 -> p2
        const a = (1 - k) * (1 - k), b = 2 * (1 - k) * k, c = k * k;
        V.set(
          a * p0.x + b * p1.x + c * p2.x,
          a * p0.y + b * p1.y + c * p2.y,
          a * p0.z + b * p1.z + c * p2.z
        );
        PNP.camera.position.copy(V);
        PNP.controls.target.lerpVectors(l0, l1, k);
        PNP.camera.lookAt(PNP.controls.target);
      },
      done: function () {
        flight = null;
        PNP.controls.target.copy(l1);
        PNP.controls.enabled = true;
        PNP.controls.update();
        showTag(i);
      }
    });
  }

  /* ---------------- public API ---------------- */
  PNP.tour = {
    enter: enterTour,
    exit: exitTour,
    flyRoom: flyRoom,
    isActive: function () { return active; },
    current: function () { return current; }
  };

  /* prev / next */
  if (els.prev) els.prev.addEventListener('click', function () { if (active) flyRoom(Math.max(0, current - 1)); });
  if (els.next) els.next.addEventListener('click', function () { if (active) flyRoom(Math.min(STOPS.length - 1, current + 1)); });

  /* click a room while touring → fly there */
  let downPos = null;
  document.getElementById('c').addEventListener('pointerdown', function (e) { downPos = [e.clientX, e.clientY]; });
  document.getElementById('c').addEventListener('click', function (e) {
    if (!active) return;
    if (downPos && Math.hypot(e.clientX - downPos[0], e.clientY - downPos[1]) > 6) return;
    const idx = PNP.pickRoom(e.clientX, e.clientY);
    if (idx >= 0) flyRoom(idx, 1800);
  });
})();
