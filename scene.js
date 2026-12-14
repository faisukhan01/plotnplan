/* ============================================================
   PLOT & PLAN — Live 3D/5D Prototype · scene.js  (v2.3)
   Three.js scene: architect-style drawable 2D blueprint with
   annotated callouts, realistic procedural modern villa
   (textured lawn & pavers, layered landscaping, furnished
   interiors), room hitboxes, tween engine.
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
    blueprint: { pos: [0.4, 21.2, 5.0],   tgt: [0, 0, 0.3] },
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
  const hemi = new THREE.HemisphereLight(0xdceaff, 0xdfe7d8, 0.72);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff2df, 1.02);
  sun.position.set(14, 24, 10);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -18; sun.shadow.camera.right = 18;
  sun.shadow.camera.top = 18; sun.shadow.camera.bottom = -18;
  sun.shadow.camera.near = 4; sun.shadow.camera.far = 60;
  sun.shadow.bias = -0.0004;
  scene.add(sun);
  const fill = new THREE.DirectionalLight(0xdfeeff, 0.3);
  fill.position.set(-10, 7, -8); scene.add(fill);
  // warm interior lights (used by Inside Tour)
  const interiorLights = [
    [-3.0, 2.6,  1.5], [0.0, 2.6, -2.6], [3.6, 2.6, -2.0], [-7.8, 2.4, 2.5],
    [-2.5, 5.9, -2.0], [2.4, 5.9, -2.2], [-3.6, 5.9, 1.8], [3.2, 5.9, 1.4]
  ].map(function (p) {
    const l = new THREE.PointLight(0xffd9a0, 0, 8.5, 2);
    l.position.set(p[0], p[1], p[2]); scene.add(l); return l;
  });
  PNP.setInteriorLights = function (on) {
    interiorLights.forEach(function (l) {
      PNP.tween({ dur: 700, update: function (k) { l.intensity = (on ? 0.45 : 0) * k; } });
    });
  };

  /* ---------------- materials ---------------- */
  function mat(color, opt) {
    const m = new THREE.MeshStandardMaterial(Object.assign({ color: color, roughness: 0.92, metalness: 0.02 }, opt || {}));
    return m;
  }
  const M = {
    plaster:   mat(0xE9E2D3),                                   // warm greige render
    plasterIn: mat(0xE3DAC5),
    upperWall: mat(0xF3EFE5),
    accent:    mat(0x39424F, { roughness: 0.78 }),              // charcoal cladding
    concrete:  mat(0xC4BEAF),
    slabTop:   mat(0x3A434E, { roughness: 0.85 }),              // dark roof
    plinth:    mat(0xECE7DC),
    grass:     mat(0x79AC5E, { roughness: 1 }),
    grassLit:  mat(0x8ABA6C, { roughness: 1 }),
    hedge:     mat(0x4E7C3B, { roughness: 1, flatShading: true }),
    soil:      mat(0x6B5136, { roughness: 1 }),
    drive:     mat(0xC7CDD5, { roughness: 1 }),
    path:      mat(0xE7DFCE, { roughness: 1 }),
    wood:      mat(0xA9793F, { roughness: 0.72 }),              // warm oak cladding
    woodDark:  mat(0x8B6B45, { roughness: 0.75 }),
    deckWood:  mat(0xB08550, { roughness: 0.85 }),
    frame:     mat(0x2E3745, { roughness: 0.55, metalness: 0.25 }),
    glass:     mat(0xAED4F5, { transparent: true, opacity: 0.32, roughness: 0.12, metalness: 0.15 }),
    glassRail: mat(0xBCE0F8, { transparent: true, opacity: 0.3, roughness: 0.1, metalness: 0.1 }),
    doorOrange:mat(0xC25508, { roughness: 0.5 }),
    garageDoor:mat(0x55606E, { roughness: 0.7 }),
    roofBlue:  mat(0xA7B6C6, { roughness: 0.9 }),
    water:     mat(0x2FA6C9, { transparent: true, opacity: 0.82, roughness: 0.18, metalness: 0.2 }),
    waterLit:  mat(0x66C8E2, { transparent: true, opacity: 0.45, roughness: 0.2, metalness: 0.1 }),
    poolDeck:  mat(0xEDE7DB, { roughness: 1 }),
    coping:    mat(0xF4F1E8, { roughness: 0.9 }),
    trunk:     mat(0x6D543E, { roughness: 1 }),
    leaf1:     mat(0x6FA254, { roughness: 1, flatShading: true }),
    leaf2:     mat(0x5E9148, { roughness: 1, flatShading: true }),
    leaf3:     mat(0x83B468, { roughness: 1, flatShading: true }),
    leafDark:  mat(0x47703E, { roughness: 1, flatShading: true }),
    flowerO:   mat(0xE07B39, { roughness: 0.8 }),
    flowerW:   mat(0xF3EFE4, { roughness: 0.8 }),
    flowerR:   mat(0xC74A4A, { roughness: 0.8 }),
    lamp:      mat(0xFFF2C8, { emissive: 0xFFD98A, emissiveIntensity: 0.9 }),
    pole:      mat(0x46586E, { roughness: 0.7 })
  };
  PNP.MATS = M;

  /* soft contact shadow texture (grounds the house realistically) */
  function contactShadow(w, d, opacity, x, y, z) {
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 256;
    const ctx = cv.getContext('2d');
    const g = ctx.createRadialGradient(128, 128, 20, 128, 128, 126);
    g.addColorStop(0, 'rgba(30,42,60,' + opacity + ')');
    g.addColorStop(0.55, 'rgba(30,42,60,' + opacity * 0.45 + ')');
    g.addColorStop(1, 'rgba(30,42,60,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 256, 256);
    const tex = new THREE.CanvasTexture(cv);
    const msh = new THREE.Mesh(
      new THREE.PlaneGeometry(w, d),
      new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false })
    );
    msh.rotation.x = -Math.PI / 2; msh.position.set(x, y, z);
    msh.renderOrder = 1;
    return msh;
  }

  /* ---------------- procedural canvas textures (realism kit) ---------------- */
  function makeTex(w, h, fn, rx, ry) {
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    fn(cv.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(cv);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(rx || 1, ry || 1);
    t.anisotropy = 8;
    return t;
  }
  // mown-lawn: alternating stripes + speckle noise
  const grassTex = makeTex(512, 512, function (ctx, w, h) {
    ctx.fillStyle = '#6E9E52'; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = i % 2 ? 'rgba(255,255,255,.055)' : 'rgba(18,42,10,.085)';
      ctx.fillRect(0, i * 64, w, 64);
    }
    for (let i = 0; i < 2600; i++) {
      ctx.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,.05)' : 'rgba(20,45,10,.09)';
      ctx.fillRect(Math.random() * w, Math.random() * h, 1.6, 2.6);
    }
  }, 5, 4);
  // concrete pavers with grout joints (driveway)
  const paverTex = makeTex(256, 256, function (ctx, w, h) {
    ctx.fillStyle = '#9AA2AC'; ctx.fillRect(0, 0, w, h);
    const n = 4, s = w / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const v = 200 + Math.round(Math.random() * 22);
      ctx.fillStyle = 'rgb(' + v + ',' + (v + 3) + ',' + (v + 8) + ')';
      ctx.fillRect(i * s + 1.5, j * s + 1.5, s - 3, s - 3);
    }
  }, 2, 2);
  // stone stepping path
  const pathTex = makeTex(256, 256, function (ctx, w, h) {
    ctx.fillStyle = '#E4DCC8'; ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 42) { ctx.fillStyle = 'rgba(120,105,80,.35)'; ctx.fillRect(0, y, w, 2.5); }
    for (let i = 0; i < 900; i++) { ctx.fillStyle = 'rgba(120,105,80,.09)'; ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
  }, 1, 2);
  // timber decking planks (terrace)
  const deckTex = makeTex(256, 256, function (ctx, w, h) {
    ctx.fillStyle = '#B08550'; ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 24) { ctx.fillStyle = 'rgba(60,35,10,.28)'; ctx.fillRect(0, y, w, 2); }
    for (let i = 0; i < 700; i++) { ctx.fillStyle = 'rgba(255,230,200,.05)'; ctx.fillRect(Math.random() * w, Math.random() * h, 3, 1.4); }
  }, 3, 3);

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
  lawn.castShadow = false; lawn.receiveShadow = true;
  baseGroup.add(lawn);
  // striped-mown lawn skin for a realistic lawn
  const lawnSkin = new THREE.Mesh(new THREE.PlaneGeometry(24.4, 18.4),
    new THREE.MeshStandardMaterial({ map: grassTex, roughness: 1 }));
  lawnSkin.rotation.x = -Math.PI / 2; lawnSkin.position.y = 0.028;
  lawnSkin.receiveShadow = true; baseGroup.add(lawnSkin);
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

  /* ---------------- blueprint (stage 1) — architect sheet ---------------- */
  const bpGroup = new THREE.Group();
  const hiGroup = new THREE.Group();
  scene.add(hiGroup);
  const bp = { rooms: [], tints: [], highlights: [], dim: [], grid: null, upperOutline: null, plotOutline: null,
               walls2d: [], glass2d: [], sheetLines: [], furn: [], paper: null };
  function rectPoints(x0, x1, z0, z1, y) {
    return [
      new THREE.Vector3(x0, y, z0), new THREE.Vector3(x1, y, z0),
      new THREE.Vector3(x1, y, z1), new THREE.Vector3(x0, y, z1),
      new THREE.Vector3(x0, y, z0)
    ];
  }
  function makeLine(points, color, dashed, opacity) {
    const g = new THREE.BufferGeometry().setFromPoints(points);
    const m = dashed
      ? new THREE.LineDashedMaterial({ color: color, dashSize: 0.45, gapSize: 0.3, transparent: true, opacity: opacity || 0.95 })
      : new THREE.LineBasicMaterial({ color: color, transparent: true, opacity: opacity || 0.95 });
    const line = new THREE.Line(g, m);
    if (dashed) line.computeLineDistances();
    line.geometry.setDrawRange(0, 0);
    return line;
  }
  // registers a 2D footprint rectangle (used by furniture.js to draw plan symbols)
  PNP.addBlueprintSymbol = function (x, z, w, d, rot) {
    const hw = w / 2, hd = d / 2, c = Math.cos(rot || 0), s = Math.sin(rot || 0);
    function pt(lx, lz) { return new THREE.Vector3(x + lx * c - lz * s, 0.1, z + lx * s + lz * c); }
    const pts = [pt(-hw, -hd), pt(hw, -hd), pt(hw, hd), pt(-hw, hd), pt(-hw, -hd)];
    const line = makeLine(pts, 0x54687F, false, 0.8);
    bp.furn.push(line); bpGroup.add(line);
    return line;
  };
  (function buildBlueprint() {
    // drawing-sheet paper
    const paperM = new THREE.MeshBasicMaterial({ color: 0xF7FAFF, transparent: true, opacity: 1, depthWrite: false });
    const paper = new THREE.Mesh(new THREE.PlaneGeometry(26.6, 20.2), paperM);
    paper.rotation.x = -Math.PI / 2; paper.position.y = 0.03; paper.renderOrder = 0;
    bp.paper = paper; bpGroup.add(paper);
    // subtle grid
    const grid = new THREE.GridHelper(26, 26, 0xD9E8F9, 0xE9F2FD);
    grid.material.transparent = true; grid.material.opacity = 0.4;
    grid.position.y = 0.04;
    bp.grid = grid; bpGroup.add(grid);
    // sheet border + title block strip
    bp.sheetLines.push(makeLine(rectPoints(-12.7, 12.7, -9.7, 9.7, 0.06), 0x163A67, false, 0.9));
    bp.sheetLines.push(makeLine(rectPoints(6.9, 12.7, 8.55, 9.7, 0.06), 0x163A67, false, 0.9));
    bp.sheetLines.push(makeLine([new THREE.Vector3(6.9, 0.06, 9.12), new THREE.Vector3(12.7, 0.06, 9.12)], 0x163A67, false, 0.7));
    bp.sheetLines.forEach(function (l) { bpGroup.add(l); });
    // plot outline + dims
    bp.plotOutline = makeLine(rectPoints(-12.3, 12.3, -9.3, 9.3, 0.07), 0x1B5FD0);
    bpGroup.add(bp.plotOutline);
    // wall poché — real wall thickness, drawn as flat dark strips
    const wallMat = new THREE.MeshBasicMaterial({ color: 0x163A66, transparent: true, opacity: 0.96, depthWrite: false });
    const WALLS2D = [
      [ -6, -4.5,  6, -4.5], [ 6, -4.5,  6,  4.5], [ -6,  4.5, -6, -4.5],   // outer (front pieces below)
      [ -6, 4.5, -5.5, 4.5], [ -0.8, 4.5, -0.35, 4.5], [ 1.5, 4.5, 1.95, 4.5], [ 5.5, 4.5, 6, 4.5],
      [ -9.3, 0.7, -6.4, 0.7], [ -9.3, 0.7, -9.3, 4.3], [ -6.4, 0.7, -6.4, 4.3], // garage
      [ -0.55, 0.43, -0.55, 4.37], [ 1.65, -1.1, 1.65, 2.4],
      [ -5.7, 0.15, -2.3, 0.15], [ -1.9, -1.15, 1.3, -1.15], [ 2.35, 0.28, 2.35, 4.42]
    ];
    WALLS2D.forEach(function (w) {
      const dx = w[2] - w[0], dz = w[3] - w[1];
      const len = Math.sqrt(dx * dx + dz * dz) + 0.16;
      const horiz = Math.abs(dz) < Math.abs(dx);
      const geo = new THREE.BoxGeometry(horiz ? len : 0.16, 0.045, horiz ? 0.16 : len);
      const msh = new THREE.Mesh(geo, wallMat);
      msh.position.set((w[0] + w[2]) / 2, 0.095, (w[1] + w[3]) / 2);
      msh.renderOrder = 1;
      bp.walls2d.push(msh); bpGroup.add(msh);
    });
    // front glazing strips (light blue) + door swing symbol
    const glassMat = new THREE.MeshBasicMaterial({ color: 0x7FB6F8, transparent: true, opacity: 0.9, depthWrite: false });
    [[-5.5, -0.8], [-0.35, 1.5], [1.95, 5.5]].forEach(function (s) {
      const msh = new THREE.Mesh(new THREE.BoxGeometry(s[1] - s[0], 0.04, 0.07), glassMat);
      msh.position.set((s[0] + s[1]) / 2, 0.1, 4.5);
      bp.glass2d.push(msh); bpGroup.add(msh);
    });
    const arcPts = [];
    for (let a = -Math.PI / 2; a <= 0.001; a += Math.PI / 10) {
      arcPts.push(new THREE.Vector3(0.075 + Math.cos(a) * 0.95, 0.1, 4.5 + Math.sin(a) * 0.95));
    }
    bp.doorArc = makeLine(arcPts.concat([new THREE.Vector3(0.075, 0.1, 3.55), new THREE.Vector3(0.075, 0.1, 4.5)]), 0x54687F, false, 0.8);
    bpGroup.add(bp.doorArc);
    // ground outer outline (over poché) & upper outline (dashed)
    bp.outerLine = makeLine(rectPoints(-6, 6, -4.5, 4.5, 0.11), 0x163A67);
    bpGroup.add(bp.outerLine);
    bp.upperOutline = makeLine(rectPoints(-5, 5, -4.5, 3.4, 0.11), 0x1B5FD0, true);
    bpGroup.add(bp.upperOutline);
    bp.garageOutline = makeLine(rectPoints(-9.3, -6.4, 0.7, 4.3, 0.11), 0x163A67);
    bpGroup.add(bp.garageOutline);
    // room outlines + tints (upper rooms dashed & lighter)
    ROOMS.forEach(function (r, i) {
      const upper = r.y > 0;
      const line = makeLine(rectPoints(r.x0, r.x1, r.z0, r.z1, 0.115), upper ? 0x1B5FD0 : 0x163A67, upper, upper ? 0.75 : 0.95);
      bp.rooms.push(line); bpGroup.add(line);
      const tg = new THREE.PlaneGeometry(r.w, r.d);
      tg.rotateX(-Math.PI / 2);
      const tm = new THREE.MeshBasicMaterial({ color: r.tint, transparent: true, opacity: 0, depthWrite: false });
      const tint = new THREE.Mesh(tg, tm);
      tint.position.set(r.cx, upper ? 0.058 : 0.052, r.cz);
      tint.renderOrder = 0;
      bp.tints.push(tint); bpGroup.add(tint);
      // highlight plane (explore stage)
      const hg = new THREE.PlaneGeometry(r.w - 0.1, r.d - 0.1);
      hg.rotateX(-Math.PI / 2);
      const hm = new THREE.MeshBasicMaterial({ color: 0x2176F0, transparent: true, opacity: 0.3, depthWrite: false });
      const hi = new THREE.Mesh(hg, hm);
      hi.position.set(r.cx, r.y + 0.09, r.cz);
      hi.visible = false;
      bp.highlights.push(hi); hiGroup.add(hi);
    });
    // dimension strings with end ticks
    function dimLine(x0, z0, x1, z1, tick) {
      const line = makeLine([new THREE.Vector3(x0, 0.1, z0), new THREE.Vector3(x1, 0.1, z1)], 0x1B5FD0, false, 0.8);
      bpGroup.add(line);
      bp.dim.push(line);
      const t1 = makeLine([
        new THREE.Vector3(x0 - tick[0], 0.1, z0 - tick[1]), new THREE.Vector3(x0 + tick[0], 0.1, z0 + tick[1])
      ], 0x1B5FD0, false, 0.8);
      const t2 = makeLine([
        new THREE.Vector3(x1 - tick[0], 0.1, z1 - tick[1]), new THREE.Vector3(x1 + tick[0], 0.1, z1 + tick[1])
      ], 0x1B5FD0, false, 0.8);
      bp.dim.push(t1); bp.dim.push(t2);
      bpGroup.add(t1); bpGroup.add(t2);
    }
    dimLine(-12.3, 8.6, 12.3, 8.6, [0.22, 0.22]);
    dimLine(-13.15, -9.3, -13.15, 9.3, [0.22, 0.22]);
    // dimension labels (HTML, projected)
    bp.dimWidth = PNP.addLabel('24.0 m plot width', 'dlabel', -8.0, 0.4, 7.6);
    bp.dimDepth = PNP.addLabel('18.0 m plot depth', 'dlabel', -13.6, 0.4, -5.8);
    bp.dimArea = PNP.addLabel('Covered ≈ 1,900 sqft · illustrative', 'dlabel', 8.6, 0.4, 6.4);
    bp.tbLabel = PNP.addLabel('<b>VILLA A-01</b> · GROUND + UPPER PLAN<small>Scale 1:100 · Demo drawing · assumptions apply</small>', 'tblabel', 9.8, 0.4, 9.15);
    bp.nLabel = PNP.addLabel('<b>N</b> <span style="font-size:13px;">↑</span>', 'nlabel', 11.4, 0.4, -8.2);
    scene.add(bpGroup);
  })();
  PNP.bp = bp;

  /* ---------------- blueprint room callouts — labels OUTSIDE the plan ---------------- */
  const callouts = { shown: false, items: [] };
  (function initCallouts() {
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('id', 'bpLeader');
    labelLayer.appendChild(svg);
    ROOMS.forEach(function (r) {
      const el = document.createElement('div');
      el.className = 'blabel';
      el.innerHTML = '<b>' + r.name + '</b><small>' + r.sqft.toLocaleString() + ' sqft · ' + r.dims + '</small>';
      labelLayer.appendChild(el);
      const ln = document.createElementNS(NS, 'line');
      ln.setAttribute('stroke', '#1B5FD0');
      ln.setAttribute('stroke-width', '1');
      svg.appendChild(ln);
      const dot = document.createElementNS(NS, 'circle');
      dot.setAttribute('r', '2.2');
      dot.setAttribute('fill', '#1B5FD0');
      svg.appendChild(dot);
      callouts.items.push({ r: r, el: el, ln: ln, dot: dot, sx: 0, sy: 0, reveal: 0, on: false });
    });
    PNP.setBpLabels = function (shown) {
      callouts.shown = shown;
      if (shown) {
        const t = performance.now();
        callouts.items.forEach(function (it, i) { it.reveal = t + 350 + i * 55; it.on = false; });
      } else {
        callouts.items.forEach(function (it) {
          it.on = false; it.el.classList.remove('on');
          it.ln.style.opacity = 0; it.dot.style.opacity = 0;
        });
      }
    };
    PNP.setBpLabels(false);
  })();

  /* ---------------- villa (phased build) ---------------- */
  const villaGroup = new THREE.Group();
  const phaseParts = [[], [], [], [], []]; // meshes per phase
  function part(phaseIdx, mesh) { mesh.userData.phase = phaseIdx; phaseParts[phaseIdx].push(mesh); villaGroup.add(mesh); return mesh; }
  PNP.villaGroup = villaGroup;

  const roofParts = []; // hidden during the Inside Tour
  (function buildVilla() {
    // ---- P0: foundation & ground structure ----
    part(0, box(12.7, 0.22, 9.7, M.concrete, 0, 0, 0, 'drop'));                       // foundation slab
    part(0, box(12, 0.18, 9, M.concrete, 0, 0.22, 0, 'drop'));                        // ground slab
    // front pillars (z = +4.5)
    [[-6, -5.5], [-0.8, -0.35], [1.5, 1.95], [5.5, 6]].forEach(function (s) {
      part(0, box(s[1] - s[0], 3.15, 0.3, M.plaster, (s[0] + s[1]) / 2, 0.4, 4.35));
    });
    part(0, box(12, 0.5, 0.3, M.accent, 0, 2.65, 4.35));                              // front header — charcoal band
    part(0, box(12, 3.15, 0.3, M.plaster, 0, 0.4, -4.35));                            // back wall
    part(0, box(0.3, 3.15, 9, M.plaster, -5.85, 0.4, 0));                             // left wall
    part(0, box(0.3, 3.15, 9, M.plaster, 5.85, 0.4, 0));                              // right wall
    // interior partitions (visible through glass)
    part(0, box(0.22, 3.15, 3.95, M.plasterIn, -0.55, 0.4, 2.4));
    part(0, box(0.22, 3.15, 3.5, M.plasterIn, 1.65, 0.4, 0.65));
    part(0, box(3.4, 3.15, 0.22, M.plasterIn, -4.0, 0.4, 0.15));
    part(0, box(3.2, 3.15, 0.22, M.plasterIn, -0.3, 0.4, -1.15));
    const gCeil = part(0, box(12, 0.25, 9, M.concrete, 0, 3.4, 0, 'drop'));           // ground ceiling slab
    roofParts.push(gCeil);
    // garage shell
    part(0, box(2.9, 3.0, 0.25, M.plaster, -7.85, 0.4, 0.7));                         // garage back
    part(0, box(0.25, 3.0, 3.6, M.plaster, -9.3, 0.4, 2.5));                          // garage left
    part(0, box(0.25, 3.0, 1.4, M.plaster, -6.4, 0.4, 1.35));                         // garage right (front open for door)
    const gRoof = part(0, box(2.8, 0.25, 3.7, M.concrete, -7.85, 3.15, 2.45, 'drop'));// garage roof
    roofParts.push(gRoof);
    part(0, box(0.22, 3.15, 4.15, M.plasterIn, 2.35, 0.4, 2.35));                     // stair partition
    // driveway + entry path (site works) with textured skins
    part(0, box(3.6, 0.06, 4.2, M.drive, -11.0, 0, 2.4, 'drop'));
    part(0, box(2.0, 0.06, 2.4, M.path, 0.7, 0, 5.8, 'drop'));
    const driveSkin = new THREE.Mesh(new THREE.PlaneGeometry(3.5, 4.1),
      new THREE.MeshStandardMaterial({ map: paverTex, roughness: 1 }));
    driveSkin.rotation.x = -Math.PI / 2; driveSkin.position.set(-11.0, 0.075, 2.4);
    driveSkin.receiveShadow = true; driveSkin.userData.growMode = 'drop';
    part(0, driveSkin);
    const pathSkin = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 2.3),
      new THREE.MeshStandardMaterial({ map: pathTex, roughness: 1 }));
    pathSkin.rotation.x = -Math.PI / 2; pathSkin.position.set(0.7, 0.075, 5.8);
    pathSkin.receiveShadow = true; pathSkin.userData.growMode = 'drop';
    part(0, pathSkin);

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
    const rSlab = part(1, box(10.5, 0.35, 9.5, M.slabTop, 0, 6.55, -0.5, 'drop'));     // roof slab — dark
    roofParts.push(rSlab);
    // parapet — charcoal frame
    const par1 = part(1, box(10.5, 0.45, 0.16, M.accent, 0, 6.9, -5.15));
    const par2 = part(1, box(10.5, 0.45, 0.16, M.accent, 0, 6.9, 4.15));
    const par3 = part(1, box(0.16, 0.45, 9.3, M.accent, -5.15, 6.9, -0.5));
    const par4 = part(1, box(0.16, 0.45, 9.3, M.accent, 5.15, 6.9, -0.5));
    roofParts.push(par1, par2, par3, par4);
    // pergola posts over terrace
    [[1.9, 3.6], [5.5, 3.6], [1.9, 4.2], [5.5, 4.2]].forEach(function (p) {
      part(1, cyl(0.06, 0.06, 2.3, M.woodDark, p[0], 3.65, p[1], 10));
    });
    part(1, box(3.9, 0.14, 0.14, M.woodDark, 3.7, 5.95, 3.6));
    part(1, box(3.9, 0.14, 0.14, M.woodDark, 3.7, 5.95, 4.2));

    // ---- P2: finishes & cladding ----
    part(2, box(2.1, 2.9, 0.16, M.wood, -3.45, 3.65, 3.42));                          // wood slat panel upper front-left
    part(2, box(0.16, 2.9, 3.6, M.wood, 5.02, 3.65, -2.6));                           // wood accent upper right
    part(2, box(4.2, 0.07, 0.9, M.deckWood, 3.7, 3.4, 3.95, 'drop'));                 // terrace decking
    part(2, box(0.5, 3.3, 0.5, M.wood, -6.15, 0.4, 3.9));                             // corner column — oak clad
    part(2, box(2.3, 0.14, 1.3, M.woodDark, 0.6, 2.95, 5.0, 'drop'));                 // entry canopy — timber
    part(2, cyl(0.035, 0.035, 0.55, M.frame, 0.05, 2.4, 5.35, 8));                    // canopy rod 1
    part(2, cyl(0.035, 0.035, 0.55, M.frame, 1.25, 2.4, 5.35, 8));                    // canopy rod 2
    const fp1 = part(2, box(12.3, 0.25, 0.16, M.accent, 0, 3.65, 4.42));              // ground roof front fascia
    const fp2 = part(2, box(0.16, 0.25, 9.3, M.accent, 6.07, 3.65, 0));               // ground roof right fascia
    roofParts.push(fp1, fp2);
    // interior room floors — colour through the glass  [cx, cz, w, d, yBase, color]
    const FLOORS = [
      [ -3.15,  2.3, 5.1, 3.8, 0,     0xD9C6A0 ], [ -4.0, -2.15, 3.4, 4.1, 0, 0xC7A26C ],  // lounge, dining
      [ -0.3,  -2.7, 3.2, 3.0, 0,     0xBFC9CF ], [  3.75, -2.05, 3.9, 4.3, 0, 0xC9A870 ], // kitchen, bedroom 2
      [  2.85,  1.25, 2.1, 1.5, 0,   0xA9C4D8 ], [  0.7,  3.45, 1.8, 1.7, 0,   0xD6CBB4 ], // bath, foyer
      [  4.0,   3.3, 3.4, 2.0, 0,    0xD6CBB4 ], [ -7.85, 2.5, 2.9, 3.6, 0,   0xB8BCC2 ],  // stair hall, garage
      [ -2.5,  -2.05, 4.4, 4.3, 3.4, 0xC9A870 ], [  2.45, -2.4, 4.5, 3.6, 3.4, 0xC9A870 ], // master, bedroom 1
      [  1.25,  0.65, 2.1, 1.7, 3.4, 0xA9C4D8 ], [ -3.6,  1.8, 2.2, 2.6, 3.4, 0xC7A26C ],  // bath up, study
      [  3.15,  1.45, 3.1, 3.3, 3.4, 0xA9825C ]                                            // terrace deck
    ];
    FLOORS.forEach(function (f) {
      const g = new THREE.PlaneGeometry(f[2], f[3]); g.rotateX(-Math.PI / 2);
      const msh = new THREE.Mesh(g, mat(f[5], { roughness: 0.9 }));
      msh.position.set(f[0], (f[4] > 0 ? 3.695 : 0.435) + 0.004, f[1]);
      msh.userData.growMode = 'drop';
      msh.receiveShadow = true;
      part(2, msh);
    });
    // timber decking skin on the terrace floor
    const deckSkin = new THREE.Mesh(new THREE.PlaneGeometry(3.1, 3.3),
      new THREE.MeshStandardMaterial({ map: deckTex, roughness: 1 }));
    deckSkin.rotation.x = -Math.PI / 2; deckSkin.position.set(3.15, 3.705, 1.45);
    deckSkin.receiveShadow = true; deckSkin.userData.growMode = 'drop';
    part(2, deckSkin);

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
    // garage door + grooves (hidden during Inside Tour = open car bay)
    const gDoor = part(3, box(2.5, 2.35, 0.1, M.garageDoor, -7.85, 0.42, 4.22));
    roofParts.push(gDoor);
    [0.8, 1.4, 2.0].forEach(function (y) {
      roofParts.push(part(3, box(2.4, 0.03, 0.05, M.frame, -7.85, y, 4.29)));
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
    const floorHintUp = new THREE.Mesh(new THREE.PlaneGeometry(9.4, 7.4), mat(0xD8CFC0));
    floorHintUp.rotation.x = -Math.PI / 2; floorHintUp.position.set(0, 3.67, -0.5);
    floorHintUp.receiveShadow = true; floorHintUp.userData.growMode = 'drop';
    part(3, floorHintUp);

    // ---- P4: landscaping & handover ----
    // layered low-poly trees: tapered trunk + clustered flat-shaded canopy
    function tree(x, z, s, leafA, leafB) {
      const g = new THREE.Group();
      g.add(cyl(0.055 * s, 0.12 * s, 1.15 * s, M.trunk, 0, 0, 0, 8));
      const c1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.78 * s, 0), leafA);
      c1.position.set(0, 1.58 * s, 0); c1.scale.set(1, 0.88, 1); c1.castShadow = true;
      const c2 = new THREE.Mesh(new THREE.IcosahedronGeometry(0.5 * s, 0), leafB);
      c2.position.set(0.36 * s, 2.0 * s, 0.2 * s); c2.castShadow = true;
      const c3 = new THREE.Mesh(new THREE.IcosahedronGeometry(0.4 * s, 0), leafB);
      c3.position.set(-0.32 * s, 1.82 * s, -0.18 * s); c3.castShadow = true;
      g.add(c1); g.add(c2); g.add(c3);
      g.rotation.y = (x * 13.7 + z * 7.3) % Math.PI;
      g.position.set(x, 0, z);
      g.userData.growMode = 'pop';
      return g;
    }
    part(4, tree(-11.3, -6.6, 1.2, M.leaf1, M.leafDark));
    part(4, tree(11.4, -6.9, 1.35, M.leaf2, M.leaf1));
    part(4, tree(8.9, 5.8, 0.95, M.leaf3, M.leaf1));
    part(4, tree(-11.6, 6.6, 0.85, M.leaf2, M.leafDark));
    part(4, tree(11.2, 6.4, 1.05, M.leafDark, M.leaf2));
    part(4, tree(-11.4, -2.2, 0.9, M.leaf1, M.leaf3));
    part(4, tree(11.3, 2.6, 0.95, M.leaf2, M.leaf3));
    part(4, tree(5.6, -7.3, 0.9, M.leaf3, M.leafDark));
    part(4, tree(-4.0, -7.4, 1.0, M.leaf2, M.leaf1));
    part(4, tree(0.4, -7.5, 0.85, M.leaf1, M.leaf2));
    function bush(x, z, s, leaf) {
      const b = new THREE.Mesh(new THREE.IcosahedronGeometry(s, 0), leaf);
      b.position.set(x, s * 0.8, z); b.castShadow = true; b.scale.y = 0.75;
      b.userData.growMode = 'pop';
      return b;
    }
    part(4, bush(-4.8, 5.5, 0.55, M.leaf1));
    part(4, bush(2.8, 5.6, 0.45, M.leaf3));
    part(4, bush(-2.4, 6.2, 0.4, M.leaf2));
    // front hedge — rounded clipped shrubs along the street edge
    for (let i = 0; i < 9; i++) {
      const s = 0.4 + ((i * 37) % 10) / 55;
      const b = new THREE.Mesh(new THREE.IcosahedronGeometry(s, 0), M.hedge);
      b.position.set(-11.6 + i * 2.9, 0.22, 8.9);
      b.scale.set(1.35, 0.72, 0.95); b.rotation.y = i * 0.7;
      b.castShadow = true; b.receiveShadow = true;
      b.userData.growMode = 'pop';
      part(4, b);
    }
    // flower bed along the house front
    part(4, box(11.4, 0.14, 0.7, M.soil, 0, 0, 4.95, 'drop'));
    [[-5.0, 4.95, M.leafDark], [-3.4, 4.95, M.leaf2], [2.2, 4.95, M.leafDark], [4.3, 4.95, M.leaf1]].forEach(function (b) {
      part(4, bush(b[0], b[1], 0.34, b[2]));
    });
    [[-4.3, 4.85, M.flowerO], [-2.9, 4.88, M.flowerW], [-1.6, 4.86, M.flowerR], [1.4, 4.87, M.flowerO], [3.1, 4.85, M.flowerW], [5.0, 4.86, M.flowerR]].forEach(function (f) {
      const fl = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 6), f[2]);
      fl.position.set(f[0], 0.22, f[1]); fl.userData.growMode = 'pop';
      part(4, fl);
    });
    // pool (right of house) — coping + two-tone water + ladder
    part(4, box(4.4, 0.14, 5.4, M.poolDeck, 9.2, 0, -0.8, 'drop'));                   // deck
    [[9.2, 1.35, 3.6, 0.18], [9.2, -2.95, 3.6, 0.18], [11.15, -0.8, 0.18, 3.6], [7.25, -0.8, 0.18, 3.6]].forEach(function (c) {
      part(4, box(c[2], 0.1, c[3], M.coping, c[0], 0.12, c[1], 'drop'));
    });
    part(4, box(3.4, 0.3, 4.4, M.frame, 9.2, 0.0, -0.8));                             // basin rim (dark)
    const water = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 4.2), M.water);
    water.rotation.x = -Math.PI / 2; water.position.set(9.2, 0.34, -0.8);
    water.userData.growMode = 'pop';
    part(4, water);
    const waterLit = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 2.8), M.waterLit);
    waterLit.rotation.x = -Math.PI / 2; waterLit.position.set(9.2, 0.345, -0.8);
    waterLit.userData.growMode = 'pop';
    part(4, waterLit);
    [[7.55, -2.4], [7.55, -1.9]].forEach(function (p) {
      part(4, cyl(0.025, 0.025, 0.6, M.frame, p[0], 0.12, p[1], 8));                  // pool ladder rails
    });
    // loungers
    [[7.7, 2.4, 0.3], [10.8, 2.4, -0.3]].forEach(function (p) {
      part(4, box(0.55, 0.1, 1.3, M.deckWood, p[0], 0.14, p[1]));
      part(4, box(0.55, 0.3, 0.1, M.deckWood, p[0], 0.14, p[1] - (p[2] > 0 ? 0.6 : -0.6)));
    });
    // path lights
    [[-0.5, 5.4], [1.9, 5.4], [-0.5, 7.0]].forEach(function (p) {
      part(4, cyl(0.03, 0.04, 0.42, M.pole, p[0], 0, p[1], 8));
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), M.lamp);
      tip.position.set(p[0], 0.48, p[1]); tip.userData.growMode = 'pop';
      part(4, tip);
    });
    scene.add(villaGroup);
    // soft contact shadows to ground the massing
    scene.add(contactShadow(14.5, 11, 0.3, -0.5, 0.035, -0.3));
    scene.add(contactShadow(5.0, 6.0, 0.16, 9.2, 0.045, -0.8));                       // pool deck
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
  PNP.roofParts = roofParts;
  PNP.setRoofVisible = function (v) { roofParts.forEach(function (m) { m.visible = v; }); };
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
      ? { pos: [0.4, 24.8, 7.4], tgt: [0, 0, 0.3] }
      : { pos: [0.4, 21.2, 5.0], tgt: [0, 0, 0.3] };
  };
  window.addEventListener('resize', PNP.resize);
  PNP.resize();

  /* ---------------- frame loop ---------------- */
  const onFrameHooks = [];
  PNP.onFrame = function (fn) { onFrameHooks.push(fn); };

  /* blueprint callout layout — runs every frame while stage 1 labels are shown */
  PNP.onFrame(function () {
    if (!callouts.shown) return;
    const w = canvas.clientWidth, h = canvas.clientHeight;
    const now = performance.now();
    const C = PNP.project(0, 0.1, 0.2);
    const k1 = PNP.project(-12.3, 0.1, -9.3), k2 = PNP.project(12.3, 0.1, -9.3),
          k3 = PNP.project(12.3, 0.1, 9.3), k4 = PNP.project(-12.3, 0.1, 9.3);
    const px0 = Math.min(k1.x, k2.x, k3.x, k4.x), px1 = Math.max(k1.x, k2.x, k3.x, k4.x);
    const py0 = Math.min(k1.y, k2.y, k3.y, k4.y), py1 = Math.max(k1.y, k2.y, k3.y, k4.y);
    let colL = Math.max(178, px0 - 16), colR = Math.min(w - 178, px1 + 16);
    if (colL > colR - 60) { colL = w / 2 - 40; colR = w / 2 + 40; }
    const rowT = Math.max(56, py0 - 14), rowB = Math.min(h - 106, py1 + 14);
    const cols = { L: [], R: [], T: [], B: [] };
    callouts.items.forEach(function (it) {
      const p = PNP.project(it.r.cx, 0.1, it.r.cz);
      it.sx = p.x; it.sy = p.y;
      const dx = p.x - C.x, dy = p.y - C.y;
      if (Math.abs(dx) * 1.15 >= Math.abs(dy)) cols[dx < 0 ? 'L' : 'R'].push(it);
      else cols[dy < 0 ? 'T' : 'B'].push(it);
    });
    function layoutSide(list, isCol, pos, dir, gap, lo, hi) {
      list.sort(function (a, b) { return isCol ? a.sy - b.sy : a.sx - b.sx; });
      const n = list.length, total = (n - 1) * gap;
      let mean = 0;
      list.forEach(function (it) { mean += isCol ? it.sy : it.sx; });
      mean /= Math.max(1, n);
      const s0 = mean - total / 2;
      for (let i = 0; i < n; i++) {
        const it = list[i];
        const slot = Math.max(lo, Math.min(hi, s0 + i * gap));
        const on = now >= it.reveal;
        if (on && !it.on) { it.on = true; it.el.classList.add('on'); }
        it.el.style.left = (isCol ? pos : slot) + 'px';
        it.el.style.top = (isCol ? slot : pos) + 'px';
        it.el.style.transform = isCol
          ? (dir < 0 ? 'translate(-100%,-50%)' : 'translate(0,-50%)')
          : (dir < 0 ? 'translate(-50%,-100%)' : 'translate(-50%,0)');
        it.ln.setAttribute('x1', it.sx); it.ln.setAttribute('y1', it.sy);
        it.ln.setAttribute('x2', isCol ? pos - dir * 8 : slot);
        it.ln.setAttribute('y2', isCol ? slot : pos - dir * 8);
        it.ln.style.opacity = on ? 0.5 : 0;
        it.dot.setAttribute('cx', it.sx); it.dot.setAttribute('cy', it.sy);
        it.dot.style.opacity = on ? 0.65 : 0;
      }
    }
    layoutSide(cols.L, true, colL, -1, 56, 168, h - 100);
    layoutSide(cols.R, true, colR, 1, 56, 64, h - 100);
    layoutSide(cols.T, false, rowT, -1, 104, 96, w - 96);
    layoutSide(cols.B, false, rowB, 1, 104, 96, w - 96);
  });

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
