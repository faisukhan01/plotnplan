/* ============================================================
   PLOT & PLAN — Live 3D/5D Prototype · scene.js
   Three.js scene: diorama plot, procedural modern villa,
   drawable 2D blueprint, room hitboxes, tween engine.
   Built with Three.js r128 (UMD) — works offline / file://
   ============================================================ */
(function () {
  'use strict';
  window.PNP = window.PNP || {};

  /* ---------------- tween engine ---------------- */
  const tweens = [];
  PNP.EASE = {
    ioCubic: function (t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; },
    oCubic:  function (t) { return 1 - Math.pow(1 - t, 3); },
    oQuint:  function (t) { return 1 - Math.pow(1 - t, 5); },
    oBack:   function (t) { const c = 2.0; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); },
    oElastic:function (t) { return t === 0 ? 0 : t === 1 ? 1 : Math.pow(2, -10 * t) * Math.sin((t * 10 - .75) * (2 * Math.PI / 3)) + 1; }
  };
  PNP.tween = function (opt) {
    const tw = {
      t0: performance.now() + (opt.delay || 0), dur: opt.dur || 600,
      ease: opt.ease || PNP.EASE.ioCubic,
      update: opt.update || function () {}, done: opt.done || null, cancelled: false
    };
    tweens.push(tw); return tw;
  };
  PNP.killTween = function (tw) { if (tw) tw.cancelled = true; };
  function stepTweens(now) {
    for (let i = tweens.length - 1; i >= 0; i--) {
      const tw = tweens[i];
      if (tw.cancelled) { tweens.splice(i, 1); continue; }
      if (now < tw.t0) continue;
      const k = (now - tw.t0) / tw.dur;
      if (k >= 1) { tw.update(tw.ease(1)); if (tw.done) tw.done(); tweens.splice(i, 1); }
      else tw.update(tw.ease(Math.max(0, k)));
    }
  }

  /* ---------------- data: rooms & costs (illustrative) ---------------- */
  const M2FT = 3.28084, RATE = 3400; // PKR per sqft — assumption, marked in UI
  const ROOMS = [
    // Ground floor
    { name: 'Lounge',        floor: 'Ground Floor', x0: -5.7, x1: -0.6, z0:  0.4, z1: 4.2, y: 0,    tint: 0x2176F0 },
    { name: 'Dining',        floor: 'Ground Floor', x0: -5.7, x1: -2.3, z0: -4.2, z1: -0.1, y: 0,   tint: 0x2176F0 },
    { name: 'Kitchen',       floor: 'Ground Floor', x0: -1.9, x1:  1.3, z0: -4.2, z1: -1.2, y: 0,   tint: 0xC25508 },
    { name: 'Bedroom 2',     floor: 'Ground Floor', x0:  1.8, x1:  5.7, z0: -4.2, z1:  0.1, y: 0,   tint: 0x0C8F6B },
    { name: 'Bath',          floor: 'Ground Floor', x0:  1.8, x1:  3.9, z0:  0.5, z1:  2.0, y: 0,   tint: 0x7FB6F8 },
    { name: 'Foyer',         floor: 'Ground Floor', x0: -0.2, x1:  1.6, z0:  2.6, z1:  4.3, y: 0,   tint: 0x1D4575 },
    { name: 'Stair Hall',    floor: 'Ground Floor', x0:  2.3, x1:  5.7, z0:  2.3, z1:  4.3, y: 0,   tint: 0x1D4575 },
    { name: 'Garage',        floor: 'Ground Floor', x0: -9.3, x1: -6.4, z0:  0.7, z1:  4.3, y: 0,   tint: 0x8B9AB1 },
    // Upper floor
    { name: 'Master Suite',  floor: 'Upper Floor',  x0: -4.7, x1: -0.3, z0: -4.2, z1:  0.1, y: 3.4, tint: 0x0C8F6B },
    { name: 'Bedroom 1',     floor: 'Upper Floor',  x0:  0.2, x1:  4.7, z0: -4.2, z1: -0.6, y: 3.4, tint: 0x0C8F6B },
    { name: 'Bath',          floor: 'Upper Floor',  x0:  0.2, x1:  2.3, z0: -0.2, z1:  1.5, y: 3.4, tint: 0x7FB6F8 },
    { name: 'Study / Dress', floor: 'Upper Floor',  x0: -4.7, x1: -2.5, z0:  0.5, z1:  3.1, y: 3.4, tint: 0x1D4575 },
    { name: 'Terrace',       floor: 'Upper Floor',  x0:  1.6, x1:  4.7, z0: -0.2, z1:  3.1, y: 3.4, tint: 0xC25508 }
  ];
  ROOMS.forEach(function (r) {
    const w = (r.x1 - r.x0), d = (r.z1 - r.z0);
    r.w = w; r.d = d; r.cx = (r.x0 + r.x1) / 2; r.cz = (r.z0 + r.z1) / 2;
    r.sqft = Math.max(30, Math.round(w * d * M2FT * M2FT / 5) * 5);
    r.cost = Math.round(r.sqft * RATE / 1000) * 1000;
    r.dims = Math.round(w * M2FT) + '\u2032 \u00D7 ' + Math.round(d * M2FT) + '\u2032';
  });
  PNP.ROOMS = ROOMS;
  PNP.COVERED_SQFT = 1900;   // assumption incl. walls & circulation
  PNP.RATE = RATE;

  /* ---------------- phases (4D/5D) ---------------- */
  PNP.PHASES = [
    { key: 'foundation', chip: 'Foundation',        name: 'Foundation & Structure',       m0: 0,   m1: 2.5, cost: 2455000 },
    { key: 'envelope',   chip: 'Envelope & Roof',   name: 'Envelope & Roofing',           m0: 2.5, m1: 5.0, cost: 1809000 },
    { key: 'finishes',   chip: 'Finishes',          name: 'Finishes & Cladding',          m0: 5.0, m1: 7.5, cost: 1357000 },
    { key: 'fittings',   chip: 'Doors & Windows',   name: 'Windows, Doors & Fittings',    m0: 7.5, m1: 8.5, cost: 517000  },
    { key: 'landscape',  chip: 'Landscaping',       name: 'Landscaping & Handover',       m0: 8.5, m1: 9.0, cost: 323000  }
  ];
  PNP.TOTAL_COST = PNP.PHASES.reduce(function (s, p) { return s + p.cost; }, 0); // 6,461,000
  PNP.MONTHS = 9;

  /* ---------------- renderer / scene / camera ---------------- */
  const canvas = document.getElementById('c');
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch (e) {
    document.getElementById('errorOverlay').classList.add('show');
    return;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(0x000000, 0);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 200);
  PNP.CAMS = {
    overview:  { pos: [15, 10, 16.5],     tgt: [0, 1.4, 0] },
    blueprint: { pos: [0.5, 15.5, 6.0],   tgt: [0, 0, 0.8] },
    hero:      { pos: [14.5, 8.6, 17.8],  tgt: [-0.3, 2.6, 0] },
    fourD:     { pos: [11.8, 6.6, 14.6],  tgt: [0, 2.8, 0] },
    fiveD:     { pos: [-13.8, 7.6, 15.2], tgt: [0, 2.4, 0] }
  };
  camera.position.set(17.5, 11.5, 19.5);

  const controls = new THREE.OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true; controls.dampingFactor = 0.08;
  controls.minDistance = 7; controls.maxDistance = 36;
  controls.maxPolarAngle = 1.42; controls.enabled = false;
  controls.target.set(0, 1.6, 0);
  PNP.controls = controls;
  PNP.camera = camera;

  /* ---------------- lights ---------------- */
  scene.add(new THREE.HemisphereLight(0xdceaff, 0xdfe7d8, 0.8));
  const sun = new THREE.DirectionalLight(0xfff8ec, 1.0);
  sun.position.set(13, 22, 9);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -18; sun.shadow.camera.right = 18;
  sun.shadow.camera.top = 18; sun.shadow.camera.bottom = -18;
  sun.shadow.camera.near = 4; sun.shadow.camera.far = 60;
  sun.shadow.bias = -0.0004;
  scene.add(sun);
  const fill = new THREE.DirectionalLight(0xdfeeff, 0.28);
  fill.position.set(-10, 7, -8); scene.add(fill);

  /* ---------------- materials ---------------- */
  function mat(color, opt) {
    const m = new THREE.MeshStandardMaterial(Object.assign({ color: color, roughness: 0.92, metalness: 0.02 }, opt || {}));
    return m;
  }
  const M = {
    plaster:   mat(0xEDE9DF),
    plasterIn: mat(0xE4DFD2),
    upperWall: mat(0xF4F1E9),
    concrete:  mat(0xC9C3B4),
    slabTop:   mat(0xB9C4D0, { roughness: 0.85 }),
    plinth:    mat(0xECE7DC),
    grass:     mat(0x8CBE72, { roughness: 1 }),
    grassDeep: mat(0x8BBD77, { roughness: 1 }),
    drive:     mat(0xCFD6DE, { roughness: 1 }),
    path:      mat(0xE7DFCE, { roughness: 1 }),
    wood:      mat(0xC9A87C, { roughness: 0.8 }),
    woodDark:  mat(0xB08D5F, { roughness: 0.8 }),
    frame:     mat(0x3D4C63, { roughness: 0.6 }),
    glass:     mat(0xAED4F5, { transparent: true, opacity: 0.34, roughness: 0.15, metalness: 0.1 }),
    glassRail: mat(0xBCE0F8, { transparent: true, opacity: 0.3, roughness: 0.1, metalness: 0.1 }),
    doorOrange:mat(0xC25508, { roughness: 0.55 }),
    garageDoor:mat(0x77879B, { roughness: 0.7 }),
    roofBlue:  mat(0xA7B6C6, { roughness: 0.9 }),
    water:     mat(0x2E9BC6, { transparent: true, opacity: 0.85, roughness: 0.25, metalness: 0.15 }),
    poolDeck:  mat(0xEDE7DB, { roughness: 1 }),
    trunk:     mat(0x8A6B4F, { roughness: 1 }),
    leaf1:     mat(0x7FB069, { roughness: 1 }),
    leaf2:     mat(0x6BA15C, { roughness: 1 }),
    leaf3:     mat(0x8FBF73, { roughness: 1 }),
    lamp:      mat(0xFFF2C8, { emissive: 0xFFD98A, emissiveIntensity: 0.9 }),
    pole:      mat(0x46586E, { roughness: 0.7 })
  };
  PNP.MATS = M;

  /* ---------------- geometry helpers (origin at bottom) ---------------- */
  function box(w, h, d, material, x, y, z, mode) {
    const g = new THREE.BoxGeometry(w, h, d);
    g.translate(0, h / 2, 0);
    const mesh = new THREE.Mesh(g, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true; mesh.receiveShadow = true;
    mesh.userData.growMode = mode || 'up';
    return mesh;
  }
  function cyl(rTop, rBot, h, material, x, y, z, seg) {
    const g = new THREE.CylinderGeometry(rTop, rBot, h, seg || 14);
    g.translate(0, h / 2, 0);
    const mesh = new THREE.Mesh(g, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true; mesh.receiveShadow = true;
    mesh.userData.growMode = 'up';
    return mesh;
  }

  /* ---------------- diorama base & plot ---------------- */
  const baseGroup = new THREE.Group();
  const plinth = box(26, 1.1, 20, M.plinth, 0, -1.1, 0);
  plinth.castShadow = false; plinth.receiveShadow = true;
  baseGroup.add(plinth);
  const lawn = box(24.6, 0.1, 18.6, M.grass, 0, -0.08, 0);
  lawn.castShadow = false;
  baseGroup.add(lawn);
  scene.add(baseGroup);

  /* ---------------- labels ---------------- */
  const labelLayer = document.getElementById('labelLayer');
  const labels = [];
  PNP.addLabel = function (html, cls, x, y, z) {
    const el = document.createElement('div');
    el.className = cls; el.innerHTML = html;
    labelLayer.appendChild(el);
    const rec = { el: el, pos: new THREE.Vector3(x, y, z), visible: false };
    labels.push(rec); return rec;
  };
  PNP.setLabelVisible = function (rec, v) { rec.visible = v; if (!v) rec.el.style.opacity = 0; };
  const projV = new THREE.Vector3();
  PNP.project = function (x, y, z) {
    projV.set(x, y, z).project(camera);
    return {
      x: (projV.x * 0.5 + 0.5) * canvas.clientWidth,
      y: (-projV.y * 0.5 + 0.5) * canvas.clientHeight,
      behind: projV.z > 1
    };
  };
  function updateLabels() {
    for (let i = 0; i < labels.length; i++) {
      const L = labels[i];
      if (!L.visible) continue;
      const p = PNP.project(L.pos.x, L.pos.y, L.pos.z);
      if (p.behind) { L.el.style.opacity = 0; continue; }
      L.el.style.left = p.x + 'px'; L.el.style.top = p.y + 'px';
      L.el.style.opacity = 1;
    }
  }

  /* ---------------- blueprint (stage 1) ---------------- */
  const bpGroup = new THREE.Group();
  const hiGroup = new THREE.Group();
  scene.add(hiGroup);
  const bp = { rooms: [], tints: [], highlights: [], dim: [], grid: null, upperOutline: null, plotOutline: null };
  function rectPoints(x0, x1, z0, z1, y) {
    return [
      new THREE.Vector3(x0, y, z0), new THREE.Vector3(x1, y, z0),
      new THREE.Vector3(x1, y, z1), new THREE.Vector3(x0, y, z1),
      new THREE.Vector3(x0, y, z0)
    ];
  }
  function makeLine(points, color, dashed) {
    const g = new THREE.BufferGeometry().setFromPoints(points);
    const m = dashed
      ? new THREE.LineDashedMaterial({ color: color, dashSize: 0.45, gapSize: 0.3, transparent: true, opacity: 0.95 })
      : new THREE.LineBasicMaterial({ color: color, transparent: true, opacity: 0.95 });
    const line = new THREE.Line(g, m);
    if (dashed) line.computeLineDistances();
    line.geometry.setDrawRange(0, 0);
    return line;
  }
  (function buildBlueprint() {
    // subtle grid
    const grid = new THREE.GridHelper(26, 26, 0xD9E8F9, 0xE9F2FD);
    grid.material.transparent = true; grid.material.opacity = 0.4;
    grid.position.y = 0.04;
    bp.grid = grid; bpGroup.add(grid);
    // plot outline + dims
    bp.plotOutline = makeLine(rectPoints(-12.3, 12.3, -9.3, 9.3, 0.07), 0x1B5FD0);
    bpGroup.add(bp.plotOutline);
    // ground outer wall outline (solid) & upper outline (dashed)
    bp.outerLine = makeLine(rectPoints(-6, 6, -4.5, 4.5, 0.075), 0x163A67);
    bpGroup.add(bp.outerLine);
    bp.upperOutline = makeLine(rectPoints(-5, 5, -4.5, 3.4, 0.075), 0x1B5FD0, true);
    bpGroup.add(bp.upperOutline);
    bp.garageOutline = makeLine(rectPoints(-9.3, -6.4, 0.7, 4.3, 0.075), 0x163A67);
    bpGroup.add(bp.garageOutline);
    // room outlines + tints
    ROOMS.forEach(function (r, i) {
      const line = makeLine(rectPoints(r.x0, r.x1, r.z0, r.z1, 0.08), 0x163A67);
      bp.rooms.push(line); bpGroup.add(line);
      const tg = new THREE.PlaneGeometry(r.w, r.d);
      tg.rotateX(-Math.PI / 2);
      const tm = new THREE.MeshBasicMaterial({ color: r.tint, transparent: true, opacity: 0, depthWrite: false });
      const tint = new THREE.Mesh(tg, tm);
      tint.position.set(r.cx, 0.055, r.cz);
      bp.tints.push(tint); bpGroup.add(tint);
      // highlight plane (explore stage)
      const hg = new THREE.PlaneGeometry(r.w - 0.1, r.d - 0.1);
      hg.rotateX(-Math.PI / 2);
      const hm = new THREE.MeshBasicMaterial({ color: 0x2176F0, transparent: true, opacity: 0.3, depthWrite: false });
      const hi = new THREE.Mesh(hg, hm);
      hi.position.set(r.cx, r.y + 0.09, r.cz);
      hi.visible = false;
      bp.highlights.push(hi); hiGroup.add(hi);
      // label
      const lift = r.y > 0 ? 0 : 0;
      r.label = PNP.addLabel(r.name + '<small>' + r.sqft.toLocaleString() + ' sqft · ' + r.dims + '</small>', 'blabel', r.cx, r.y + 0.45, r.cz);
    });
    // dimension labels (HTML, projected)
    bp.dimWidth = PNP.addLabel('24.0 m plot width', 'dlabel', 0, 0.4, -9.75);
    bp.dimDepth = PNP.addLabel('18.0 m plot depth', 'dlabel', -12.8, 0.4, 0);
    bp.dimArea = PNP.addLabel('Covered ≈ 1,900 sqft · illustrative', 'dlabel', 8.6, 0.4, 6.4);
    scene.add(bpGroup);
  })();
  PNP.bp = bp;

  /* ---------------- villa (phased build) ---------------- */
  const villaGroup = new THREE.Group();
  const phaseParts = [[], [], [], [], []]; // meshes per phase
  function part(phaseIdx, mesh) { mesh.userData.phase = phaseIdx; phaseParts[phaseIdx].push(mesh); villaGroup.add(mesh); return mesh; }

  (function buildVilla() {
    // ---- P0: foundation & ground structure ----
    part(0, box(12.7, 0.22, 9.7, M.concrete, 0, 0, 0, 'drop'));                       // foundation slab
    part(0, box(12, 0.18, 9, M.concrete, 0, 0.22, 0, 'drop'));                        // ground slab
    // front pillars (z = +4.5)
    [[-6, -5.5], [-0.8, -0.35], [1.5, 1.95], [5.5, 6]].forEach(function (s) {
      part(0, box(s[1] - s[0], 3.15, 0.3, M.plaster, (s[0] + s[1]) / 2, 0.4, 4.35));
    });
    part(0, box(12, 0.5, 0.3, M.plaster, 0, 2.65, 4.35));                             // front header
    part(0, box(12, 3.15, 0.3, M.plaster, 0, 0.4, -4.35));                            // back wall
    part(0, box(0.3, 3.15, 9, M.plaster, -5.85, 0.4, 0));                             // left wall
    part(0, box(0.3, 3.15, 9, M.plaster, 5.85, 0.4, 0));                              // right wall
    // interior partitions (visible through glass)
    part(0, box(0.22, 3.15, 3.95, M.plasterIn, -0.55, 0.4, 2.4));
    part(0, box(0.22, 3.15, 3.5, M.plasterIn, 1.65, 0.4, 0.65));
    part(0, box(3.4, 3.15, 0.22, M.plasterIn, -4.0, 0.4, 0.15));
    part(0, box(3.2, 3.15, 0.22, M.plasterIn, -0.3, 0.4, -1.15));
    part(0, box(12, 0.25, 9, M.concrete, 0, 3.4, 0, 'drop'));                         // ground ceiling slab
    // garage shell
    part(0, box(2.9, 3.0, 0.25, M.plaster, -7.85, 0.4, 0.7));                         // garage back
    part(0, box(0.25, 3.0, 3.6, M.plaster, -9.3, 0.4, 2.5));                          // garage left
    part(0, box(0.25, 3.0, 1.4, M.plaster, -6.4, 0.4, 1.35));                         // garage right (front open for door)
    part(0, box(2.8, 0.25, 3.7, M.concrete, -7.85, 3.15, 2.45, 'drop'));              // garage roof
    part(0, box(0.22, 3.15, 4.15, M.plasterIn, 2.35, 0.4, 2.35));                     // stair partition
    // driveway + entry path (site works)
    part(0, box(3.6, 0.06, 4.2, M.drive, -11.0, 0, 2.4, 'drop'));
    part(0, box(2.0, 0.06, 2.4, M.path, 0.7, 0, 5.8, 'drop'));

    // ---- P1: envelope & roofing ----
    // upper floor (x -5..5, z -4.5..3.4, y 3.4..6.3)
    [[-5, -4.55], [-2.4, -1.95], [1.2, 1.65], [4.55, 5]].forEach(function (s) {
      part(1, box(s[1] - s[0], 2.9, 0.3, M.upperWall, (s[0] + s[1]) / 2, 3.65, 3.25));
    });
    part(1, box(10, 0.45, 0.3, M.upperWall, 0, 5.85, 3.25));                          // upper front header
    part(1, box(10, 2.9, 0.3, M.upperWall, 0, 3.65, -4.35));                          // upper back
    part(1, box(0.3, 2.9, 8, M.upperWall, -4.85, 3.65, -0.55));                       // upper left
    part(1, box(0.3, 2.9, 8, M.upperWall, 4.85, 3.65, -0.55));                        // upper right
    part(1, box(0.22, 2.9, 7.3, M.plasterIn, -0.15, 3.65, -0.55));                    // upper partition 1
    part(1, box(9.3, 2.9, 0.22, M.plasterIn, 0, 3.65, -0.45));                        // upper partition 2
    part(1, box(10.5, 0.35, 9.5, M.slabTop, 0, 6.55, -0.5, 'drop'));                   // roof slab
    // parapet
    part(1, box(10.5, 0.45, 0.16, M.upperWall, 0, 6.9, -5.15));
    part(1, box(10.5, 0.45, 0.16, M.upperWall, 0, 6.9, 4.15));
    part(1, box(0.16, 0.45, 9.3, M.upperWall, -5.15, 6.9, -0.5));
    part(1, box(0.16, 0.45, 9.3, M.upperWall, 5.15, 6.9, -0.5));
    // pergola posts over terrace (ground roof)
    [[1.9, 3.6], [5.5, 3.6], [1.9, 4.2], [5.5, 4.2]].forEach(function (p) {
      part(1, cyl(0.06, 0.06, 2.3, M.woodDark, p[0], 3.65, p[1], 10));
    });
    part(1, box(3.9, 0.14, 0.14, M.woodDark, 3.7, 5.95, 3.6));
    part(1, box(3.9, 0.14, 0.14, M.woodDark, 3.7, 5.95, 4.2));

    // ---- P2: finishes & cladding ----
    part(2, box(2.1, 2.9, 0.16, M.wood, -3.45, 3.65, 3.42));                          // wood slat panel upper front-left
    part(2, box(0.16, 2.9, 3.6, M.wood, 5.02, 3.65, -2.6));                           // wood accent upper right
    part(2, box(4.2, 0.07, 0.9, M.wood, 3.7, 3.4, 3.95, 'drop'));                     // terrace decking
    part(2, box(0.5, 3.3, 0.5, M.plaster, -6.15, 0.4, 3.9));                          // corner column accent
    part(2, box(2.3, 0.14, 1.3, M.upperWall, 0.6, 2.95, 5.0, 'drop'));                // entry canopy
    part(2, cyl(0.035, 0.035, 0.55, M.frame, 0.05, 2.4, 5.35, 8));                    // canopy rod 1
    part(2, cyl(0.035, 0.035, 0.55, M.frame, 1.25, 2.4, 5.35, 8));                    // canopy rod 2
    part(2, box(12.3, 0.25, 0.16, M.upperWall, 0, 3.65, 4.42));                       // ground roof front parapet
    part(2, box(0.16, 0.25, 9.3, M.upperWall, 6.07, 3.65, 0));                        // ground roof right parapet

    // ---- P3: windows, doors & fittings ----
    // ground front glass (3 panes)
    [[-5.5, -0.8, 4.7], [-0.35, 1.5, 1.85], [1.95, 5.5, 3.55]].forEach(function (s) {
      part(3, box(s[2], 2.25, 0.1, M.glass, (s[0] + s[1]) / 2, 0.42, 4.4));
      part(3, box(s[2], 0.1, 0.18, M.frame, (s[0] + s[1]) / 2, 0.4, 4.4));            // sill
    });
    // upper front glass (3 panes)
    [[-4.55, -2.4, 2.15], [-1.95, 1.2, 3.15], [1.65, 4.55, 2.9]].forEach(function (s) {
      part(3, box(s[2], 2.2, 0.1, M.glass, (s[0] + s[1]) / 2, 3.67, 3.3));
      part(3, box(s[2], 0.09, 0.16, M.frame, (s[0] + s[1]) / 2, 3.64, 3.3));
    });
    // front door (brand orange)
    part(3, box(0.95, 2.5, 0.12, M.doorOrange, 0.55, 0.4, 4.42));
    part(3, box(0.05, 0.3, 0.06, M.frame, 0.88, 1.5, 4.5));
    // garage door + grooves
    part(3, box(2.5, 2.35, 0.1, M.garageDoor, -7.85, 0.42, 4.22));
    [0.8, 1.4, 2.0].forEach(function (y) {
      part(3, box(2.4, 0.03, 0.05, M.frame, -7.85, y, 4.29));
    });
    // terrace glass railing
    part(3, box(4.2, 0.8, 0.05, M.glassRail, 3.7, 3.66, 4.4));
    part(3, box(4.3, 0.06, 0.1, M.frame, 3.7, 4.44, 4.4));
    // pergola fins
    for (let i = 0; i < 6; i++) {
      part(3, box(0.12, 0.1, 0.75, M.wood, 2.0 + i * 0.68, 6.05, 3.9));
    }
    // interior floor hint planes (visible through glass)
    const floorHint = new THREE.Mesh(new THREE.PlaneGeometry(11.4, 8.4), mat(0xD8CFC0));
    floorHint.rotation.x = -Math.PI / 2; floorHint.position.set(0, 0.42, 0);
    floorHint.receiveShadow = true; floorHint.userData.growMode = 'drop';
    part(3, floorHint);

    // ---- P4: landscaping & handover ----
    function tree(x, z, s, leaf) {
      const g = new THREE.Group();
      const t = cyl(0.09 * s, 0.13 * s, 1.0 * s, M.trunk, 0, 0, 0, 10);
      g.add(t);
      const c1 = new THREE.Mesh(new THREE.IcosahedronGeometry(0.85 * s, 0), leaf);
      c1.position.set(0, 1.5 * s, 0); c1.castShadow = true;
      const c2 = new THREE.Mesh(new THREE.IcosahedronGeometry(0.6 * s, 0), leaf);
      c2.position.set(0.3 * s, 2.0 * s, 0.15 * s); c2.castShadow = true;
      g.add(c1); g.add(c2);
      g.position.set(x, 0, z);
      g.userData.growMode = 'pop';
      return g;
    }
    part(4, tree(-11.3, -6.6, 1.15, M.leaf1));
    part(4, tree(11.4, -6.9, 1.3, M.leaf2));
    part(4, tree(8.9, 5.8, 0.95, M.leaf3));
    part(4, tree(-11.6, 6.6, 0.8, M.leaf2));
    function bush(x, z, s, leaf) {
      const b = new THREE.Mesh(new THREE.IcosahedronGeometry(s, 0), leaf);
      b.position.set(x, s * 0.8, z); b.castShadow = true; b.scale.y = 0.75;
      b.userData.growMode = 'pop';
      return b;
    }
    part(4, bush(-4.8, 5.5, 0.55, M.leaf1));
    part(4, bush(2.8, 5.6, 0.45, M.leaf3));
    part(4, bush(-2.4, 6.2, 0.4, M.leaf2));
    // pool (right of house)
    part(4, box(4.4, 0.14, 5.4, M.poolDeck, 9.2, 0, -0.8, 'drop'));                   // deck
    part(4, box(3.4, 0.3, 4.4, M.frame, 9.2, 0.0, -0.8));                             // basin rim (dark)
    const water = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 4.2), M.water);
    water.rotation.x = -Math.PI / 2; water.position.set(9.2, 0.34, -0.8);
    water.userData.growMode = 'pop';
    part(4, water);
    // loungers
    [[7.7, 2.4, 0.3], [10.8, 2.4, -0.3]].forEach(function (p) {
      part(4, box(0.55, 0.1, 1.3, M.wood, p[0], 0.14, p[1]));
    });
    // path lights
    [[-0.5, 5.4], [1.9, 5.4], [-0.5, 7.0]].forEach(function (p) {
      part(4, cyl(0.03, 0.04, 0.42, M.pole, p[0], 0, p[1], 8));
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), M.lamp);
      tip.position.set(p[0], 0.48, p[1]); tip.userData.growMode = 'pop';
      part(4, tip);
    });
    scene.add(villaGroup);
  })();

  /* ---------------- build progress API ---------------- */
  function setPartProgress(mesh, p) {
    p = Math.max(0, Math.min(1, p));
    if (p <= 0.004) { mesh.visible = false; return; }
    mesh.visible = true;
    const mode = mesh.userData.growMode;
    if (mode === 'up') {
      mesh.scale.y = Math.max(0.02, p);
    } else if (mode === 'drop') {
      mesh.position.y = mesh.userData.baseY + 3.2 * (1 - PNP.EASE.oCubic(p));
    } else { // pop
      const s = PNP.EASE.oBack(p);
      mesh.scale.set(Math.max(0.001, s), Math.max(0.001, s), Math.max(0.001, s));
    }
  }
  phaseParts.forEach(function (arr, pi) {
    arr.forEach(function (mesh) {
      mesh.userData.baseY = mesh.position.y;
      mesh.userData.idx = mesh.userData.idx !== undefined ? mesh.userData.idx : 0;
    });
  });
  PNP.setPhaseProgress = function (pi, p) {
    const arr = phaseParts[pi], n = arr.length;
    for (let i = 0; i < n; i++) {
      const local = Math.max(0, Math.min(1, p * n - i));
      setPartProgress(arr[i], local);
    }
  };
  PNP.setAllPhases = function (p) {
    for (let i = 0; i < phaseParts.length; i++) PNP.setPhaseProgress(i, p);
  };
  PNP.PHASE_PART_COUNTS = phaseParts.map(function (a) { return a.length; });
  PNP.ALL_PARTS = phaseParts.reduce(function (s, a) { return s.concat(a); }, []);
  // transparent glass/water shouldn't cast solid shadows; flat ground pieces shouldn't self-shadow
  const flatMats = [M.drive, M.path, M.poolDeck];
  PNP.ALL_PARTS.forEach(function (m) {
    if (m.material && m.material.transparent) m.castShadow = false;
    if (flatMats.indexOf(m.material) !== -1) m.castShadow = false;
  });
  PNP.setAllPhases(0);

  /* ---------------- hitboxes (explore stage) ---------------- */
  const hitGroup = new THREE.Group();
  const hitboxes = [];
  ROOMS.forEach(function (r, i) {
    const g = new THREE.BoxGeometry(r.w, r.y > 0 ? 2.6 : 3.0, r.d);
    const m = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
    const hit = new THREE.Mesh(g, m);
    hit.position.set(r.cx, r.y + (r.y > 0 ? 1.3 : 1.5), r.cz);
    hit.userData.roomIndex = i;
    hitboxes.push(hit); hitGroup.add(hit);
  });
  scene.add(hitGroup);
  PNP.hitboxes = hitboxes;

  /* ---------------- raycasting ---------------- */
  const raycaster = new THREE.Raycaster();
  const mouseNDC = new THREE.Vector2();
  PNP.pickRoom = function (clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    mouseNDC.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    mouseNDC.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(mouseNDC, camera);
    const hits = raycaster.intersectObjects(hitboxes, false);
    return hits.length ? hits[0].object.userData.roomIndex : -1;
  };

  /* ---------------- camera fly-to ---------------- */
  PNP.flyTo = function (preset, dur, onDone) {
    const c = PNP.CAMS[preset];
    const p0 = camera.position.clone(), t0 = controls.target.clone();
    const p1 = new THREE.Vector3(c.pos[0], c.pos[1], c.pos[2]);
    const t1 = new THREE.Vector3(c.tgt[0], c.tgt[1], c.tgt[2]);
    PNP.tween({
      dur: dur || 1500, ease: PNP.EASE.ioCubic,
      update: function (k) {
        camera.position.lerpVectors(p0, p1, k);
        controls.target.lerpVectors(t0, t1, k);
        camera.lookAt(controls.target);
      },
      done: onDone
    });
  };

  /* ---------------- resize ---------------- */
  PNP.resize = function () {
    const vp = document.getElementById('viewport');
    const w = vp.clientWidth || 1, h = vp.clientHeight || 1;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    // narrow viewports (embed mode): pull the blueprint camera back so the plan fits
    PNP.CAMS.blueprint = (w / h < 1.45)
      ? { pos: [0.5, 18.0, 8.0], tgt: [0, 0, 0.8] }
      : { pos: [0.5, 15.5, 6.0], tgt: [0, 0, 0.8] };
  };
  window.addEventListener('resize', PNP.resize);
  PNP.resize();

  /* ---------------- frame loop ---------------- */
  const onFrameHooks = [];
  PNP.onFrame = function (fn) { onFrameHooks.push(fn); };
  function frame(now) {
    stepTweens(now);
    if (controls.enabled) controls.update();
    for (let i = 0; i < onFrameHooks.length; i++) onFrameHooks[i](now, performance.now());
    updateLabels();
    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
