/* ============================================================
   PLOT & PLAN — Live 3D/5D Prototype · furniture.js  (v2.3)
   Procedural furniture builders + per-room furnished layouts.
   Realistic warm-neutral material palette, wood-grain and
   rug canvas textures, wall art, bath fittings.
   - Builds 3D furniture groups inside the villa (visible
     through the glass, appear with the "fittings" phase)
   - Draws matching 2D plan symbols on the blueprint
   - PNP.setFurnishings(p) pops room-by-room (build 4D/5D)
   ============================================================ */
(function () {
  'use strict';
  const PNP = window.PNP;
  const M = PNP.MATS;
  if (!M || !PNP.ROOMS || !PNP.villaGroup || !PNP.addBlueprintSymbol) return;

  /* ---------------- furniture material kit — warm realistic neutrals ---------------- */
  function mat(color, opt) {
    return new THREE.MeshStandardMaterial(Object.assign({ color: color, roughness: 0.9, metalness: 0.02 }, opt || {}));
  }
  // oak wood-grain canvas texture for table tops & frames
  const woodMap = (function () {
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 256;
    const c = cv.getContext('2d');
    c.fillStyle = '#B08A5C'; c.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 46; i++) {
      c.strokeStyle = 'rgba(88,58,28,' + (0.10 + Math.random() * 0.14).toFixed(2) + ')';
      c.lineWidth = 0.8 + Math.random() * 1.8;
      const y = Math.random() * 256, amp = 2 + Math.random() * 5;
      c.beginPath(); c.moveTo(-4, y);
      c.bezierCurveTo(64, y + amp * (Math.random() - 0.5), 192, y + amp * (Math.random() - 0.5), 260, y + amp * (Math.random() - 0.5));
      c.stroke();
    }
    for (let i = 0; i < 160; i++) { c.fillStyle = 'rgba(255,225,190,.05)'; c.fillRect(Math.random() * 256, Math.random() * 256, 2.2, 1.1); }
    const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
    return t;
  })();
  // patterned rug canvas textures
  function rugTex(base, border) {
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 256;
    const c = cv.getContext('2d');
    c.fillStyle = base; c.fillRect(0, 0, 256, 256);
    c.globalAlpha = 0.06; c.strokeStyle = '#3B3123'; c.lineWidth = 1;
    for (let i = 0; i <= 256; i += 18) {
      c.beginPath(); c.moveTo(i, 0); c.lineTo(i, 256); c.stroke();
      c.beginPath(); c.moveTo(0, i); c.lineTo(256, i); c.stroke();
    }
    c.globalAlpha = 1;
    c.strokeStyle = border; c.lineWidth = 10; c.strokeRect(14, 14, 228, 228);
    c.lineWidth = 3; c.strokeRect(30, 30, 196, 196);
    const t = new THREE.CanvasTexture(cv); t.anisotropy = 4;
    return t;
  }
  const RUGS = {
    mist:  new THREE.MeshStandardMaterial({ map: rugTex('#C9BFAE', '#8A7B62'), roughness: 1 }),
    sand:  new THREE.MeshStandardMaterial({ map: rugTex('#D8C9AA', '#A8956F'), roughness: 1 }),
    cream: new THREE.MeshStandardMaterial({ map: rugTex('#E6DDC9', '#B3A488'), roughness: 1 })
  };
  const F = {
    woodMid:   mat(0xA9835C, { roughness: 0.7 }),               // warm oak
    woodLight: mat(0xC7A97E, { roughness: 0.76 }),
    woodDark:  mat(0x7A5C3E, { roughness: 0.72 }),              // walnut
    woodTop:   mat(0xffffff, { map: woodMap, roughness: 0.55 }),// textured oak top
    fabricBlue:mat(0xB2A794, { roughness: 0.96 }),              // greige boucle sofa
    fabricNavy:mat(0x8F8474, { roughness: 0.96 }),              // deeper greige arms/back
    fabricGrey:mat(0x9AA0A8, { roughness: 0.96 }),
    cushion:   mat(0xEFE9DD, { roughness: 0.96 }),
    throwO:    mat(0xB4683C, { roughness: 0.96 }),              // muted terracotta
    throwT:    mat(0x6E8B74, { roughness: 0.96 }),              // sage
    linenW:    mat(0xF1EEE6, { roughness: 0.96 }),
    blanket:   mat(0x7E93A6, { roughness: 0.96 }),              // dusty blue
    blanketT:  mat(0x8FA08B, { roughness: 0.96 }),              // sage grey
    porcelain: mat(0xF4F6F8, { roughness: 0.28, metalness: 0.04 }),
    chrome:    mat(0xB9C1CC, { roughness: 0.3, metalness: 0.75 }),
    black:     mat(0x2A2F36, { roughness: 0.6 }),
    screen:    mat(0x10151C, { roughness: 0.25, metalness: 0.3 }),
    counter:   mat(0xEBE7DE, { roughness: 0.55 }),
    counterTop:mat(0x3C4654, { roughness: 0.42 }),
    tile:      mat(0xB9C7D0, { roughness: 0.4 }),
    mirror:    mat(0xCFE4F2, { roughness: 0.08, metalness: 0.6 }),
    rugBlue:   mat(0xC6BBA6, { roughness: 1 }),                 // legacy sand tone
    rugSand:   mat(0xD8C9AA, { roughness: 1 }),
    rugCream:  mat(0xE6DDC9, { roughness: 1 }),
    pot:       mat(0x9C6B4A, { roughness: 0.9 }),
    potW:      mat(0xE8E2D5, { roughness: 0.9 }),
    leaf:      M.leaf2, leafBig: M.leaf1, leafDark: M.leafDark,
    carBody:   mat(0x3A4450, { roughness: 0.4, metalness: 0.55 }),
    carGlass:  mat(0x20262E, { roughness: 0.15, metalness: 0.6 }),
    book1:     mat(0x8C5A3C, { roughness: 0.8 }),
    book2:     mat(0x4A6B8A, { roughness: 0.8 }),
    book3:     mat(0x5C7355, { roughness: 0.8 }),
    book4:     mat(0xD9D2C2, { roughness: 0.8 }),
    lampShade: mat(0xFFF2C8, { emissive: 0xFFD98A, emissiveIntensity: 0.55, roughness: 0.9 }),
    steel:     mat(0x9AA2AC, { roughness: 0.42, metalness: 0.6 })
  };

  /* ---------------- tiny builders (origin at floor centre) ---------------- */
  function bx(g, w, h, d, m, x, y, z, ry) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    mesh.position.set(x, y + h / 2, z);
    if (ry) mesh.rotation.y = ry;
    mesh.castShadow = true; mesh.receiveShadow = true;
    g.add(mesh); return mesh;
  }
  function cy(g, r, h, m, x, y, z, seg) {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg || 12), m);
    mesh.position.set(x, y + h / 2, z);
    mesh.castShadow = true; mesh.receiveShadow = true;
    g.add(mesh); return mesh;
  }
  function sp(g, r, m, x, y, z, sy) {
    const mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 0), m);
    mesh.position.set(x, y, z);
    if (sy) mesh.scale.y = sy;
    mesh.castShadow = true;
    g.add(mesh); return mesh;
  }

  const BUILD = {
    rug: function (g, o) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(o[0], o[1]), RUGS[o[2]] || RUGS.mist);
      m.rotation.x = -Math.PI / 2; m.position.y = 0.022;
      m.receiveShadow = true; g.add(m);
    },
    sofa: function (g, len) {
      const L = len || 2.3;
      bx(g, L, 0.42, 0.92, F.fabricBlue, 0, 0.1, 0);            // base
      bx(g, L, 0.55, 0.24, F.fabricNavy, 0, 0.1, -0.34);        // back
      bx(g, 0.24, 0.62, 0.92, F.fabricNavy, -L / 2 + 0.12, 0.1, 0);  // arm L
      bx(g, 0.24, 0.62, 0.92, F.fabricNavy, L / 2 - 0.12, 0.1, 0);   // arm R
      const n = Math.max(2, Math.round(L / 0.8));
      for (let i = 0; i < n; i++) {
        bx(g, L / n - 0.06, 0.16, 0.62, F.fabricBlue, -L / 2 + L / n * (i + 0.5), 0.52, 0.06);
      }
      bx(g, 0.42, 0.3, 0.3, F.throwO, -L / 2 + 0.45, 0.62, -0.18, 0.3);
      bx(g, 0.42, 0.3, 0.3, F.cushion, L / 2 - 0.5, 0.62, -0.16, -0.2);
    },
    armchair: function (g) {
      bx(g, 0.92, 0.4, 0.88, F.fabricGrey, 0, 0.1, 0);
      bx(g, 0.92, 0.5, 0.22, F.fabricGrey, 0, 0.5, -0.33);
      bx(g, 0.2, 0.52, 0.88, F.fabricGrey, -0.36, 0.1, 0);
      bx(g, 0.2, 0.52, 0.88, F.fabricGrey, 0.36, 0.1, 0);
      bx(g, 0.4, 0.14, 0.6, F.fabricBlue, 0, 0.5, 0.04);
      bx(g, 0.36, 0.28, 0.28, F.throwT, 0.1, 0.62, -0.16, 0.4);
    },
    coffeeTable: function (g) {
      bx(g, 1.15, 0.06, 0.62, F.woodTop, 0, 0.34, 0);
      [[-0.5, -0.24], [0.5, -0.24], [-0.5, 0.24], [0.5, 0.24]].forEach(function (p) {
        bx(g, 0.07, 0.34, 0.07, F.woodDark, p[0], 0, p[1]);
      });
      bx(g, 0.3, 0.04, 0.3, F.book2, -0.25, 0.4, 0.02, 0.2);
      sp(g, 0.09, F.potW, 0.28, 0.48, 0.05);
    },
    tv: function (g) {
      bx(g, 1.7, 0.45, 0.4, F.woodDark, 0, 0, 0.12);           // unit
      bx(g, 1.5, 0.02, 0.36, F.counterTop, 0, 0.45, 0.12);
      bx(g, 1.62, 0.92, 0.06, F.black, 0, 0.62, -0.05);        // panel
      bx(g, 1.5, 0.8, 0.02, F.screen, 0, 0.68, -0.075);
      bx(g, 0.16, 0.05, 0.16, F.chrome, -0.5, 0.47, 0.1);
    },
    floorLamp: function (g) {
      cy(g, 0.16, 0.03, F.black, 0, 0, 0);
      cy(g, 0.022, 1.5, F.black, 0, 0.03, 0);
      cy(g, 0.14, 0.24, F.lampShade, 0, 1.5, 0);
    },
    plant: function (g, s) {
      s = s || 1;
      cy(g, 0.16 * s, 0.26 * s, F.pot, 0, 0, 0, 10);
      cy(g, 0.14 * s, 0.05, M.soil, 0, 0.26 * s, 0, 10);
      sp(g, 0.3 * s, F.leafBig, 0, 0.62 * s, 0, 1.2);
      sp(g, 0.22 * s, F.leaf, 0.14 * s, 0.85 * s, 0.05 * s, 1.1);
      sp(g, 0.18 * s, F.leafDark, -0.12 * s, 0.75 * s, -0.06 * s, 1.15);
    },
    diningTable: function (g) {
      bx(g, 1.9, 0.07, 1.05, F.woodTop, 0, 0.68, 0);
      [[-0.82, -0.4], [0.82, -0.4], [-0.82, 0.4], [0.82, 0.4]].forEach(function (p) {
        bx(g, 0.09, 0.68, 0.09, F.woodDark, p[0], 0, p[1]);
      });
      bx(g, 1.3, 0.02, 0.32, F.linenW, 0, 0.755, 0);
      cy(g, 0.1, 0.05, F.porcelain, -0.4, 0.77, 0, 10);
      cy(g, 0.1, 0.05, F.porcelain, 0.05, 0.77, 0, 10);
      cy(g, 0.1, 0.05, F.porcelain, 0.5, 0.77, 0, 10);
    },
    chair: function (g) {
      bx(g, 0.44, 0.05, 0.44, F.woodMid, 0, 0.42, 0);
      bx(g, 0.44, 0.5, 0.05, F.woodMid, 0, 0.47, -0.2);
      [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]].forEach(function (p) {
        bx(g, 0.045, 0.42, 0.045, F.woodDark, p[0], 0, p[1]);
      });
    },
    sideboard: function (g) {
      bx(g, 1.8, 0.72, 0.45, F.woodTop, 0, 0.08, 0);
      bx(g, 0.02, 0.5, 0.02, F.chrome, -0.4, 0.44, -0.24);
      bx(g, 0.02, 0.5, 0.02, F.chrome, 0.4, 0.44, -0.24);
      cy(g, 0.11, 0.28, F.potW, -0.55, 0.8, 0, 10);
      sp(g, 0.16, F.leafBig, -0.55, 1.2, 0, 1.15);
      bx(g, 0.5, 0.28, 0.16, F.book1, 0.3, 0.8, -0.05, 0.1);
    },
    pendant: function (g) {
      cy(g, 0.015, 0.7, F.black, 0, 2.45, 0);
      cy(g, 0.22, 0.16, F.lampShade, 0, 1.78, 0, 14);
    },
    counter: function (g, len) {
      const L = len || 3.0;
      bx(g, L, 0.82, 0.62, F.counter, 0, 0.1, 0);
      bx(g, L, 0.06, 0.66, F.counterTop, 0, 0.92, 0);
      bx(g, L - 0.1, 0.1, 0.52, F.black, 0, 0, 0.02);         // kick
      bx(g, 0.56, 0.04, 0.4, F.chrome, -L / 2 + 0.55, 0.96, 0);
      cy(g, 0.025, 0.3, F.chrome, -L / 2 + 0.55, 0.98, -0.22, 8);
      bx(g, 0.62, 0.03, 0.5, F.black, L / 2 - 0.55, 0.955, 0);
      [[-0.16, -0.12], [0.16, -0.12], [-0.16, 0.12], [0.16, 0.12]].forEach(function (p) {
        cy(g, 0.09, 0.015, F.steel, L / 2 - 0.55 + p[0], 0.985, p[1], 12);
      });
    },
    upperCabinets: function (g, len) {
      const L = len || 2.6;
      bx(g, L, 0.7, 0.36, F.counter, 0, 1.55, 0);
      bx(g, 0.02, 0.5, 0.02, F.chrome, -0.5, 1.68, 0.19);
      bx(g, 0.02, 0.5, 0.02, F.chrome, 0.3, 1.68, 0.19);
    },
    fridge: function (g) {
      bx(g, 0.72, 1.78, 0.66, F.steel, 0, 0, 0);
      bx(g, 0.68, 0.03, 0.03, F.chrome, 0.24, 0.85, 0.34);
      bx(g, 0.68, 0.02, 0.02, F.black, 0, 1.15, 0.335);
    },
    bed: function (g, o) {
      const W = (o && o[0]) || 1.6, L = (o && o[1]) || 2.1;
      const blanket = (o && o[2]) || F.blanket;
      bx(g, W, 0.28, L, F.woodTop, 0, 0.06, 0);                 // frame
      bx(g, W + 0.12, 0.9, 0.09, F.woodDark, 0, 0, -L / 2);     // headboard
      bx(g, W - 0.1, 0.22, L - 0.14, F.linenW, 0, 0.34, 0);     // mattress
      bx(g, W - 0.06, 0.16, L * 0.55, blanket, 0, 0.5, L * 0.2);
      bx(g, W * 0.38, 0.12, 0.4, F.cushion, -W * 0.22, 0.56, -L / 2 + 0.32, 0.08);
      bx(g, W * 0.38, 0.12, 0.4, F.cushion, W * 0.22, 0.56, -L / 2 + 0.32, -0.08);
      bx(g, 0.4, 0.1, 0.24, F.throwO, 0, 0.66, -0.1, 0.25);
    },
    sideTable: function (g) {
      bx(g, 0.48, 0.42, 0.42, F.woodTop, 0, 0.06, 0);
      cy(g, 0.07, 0.16, F.lampShade, 0, 0.48, 0, 10);
    },
    wardrobe: function (g, w) {
      const W = w || 2.0;
      bx(g, W, 2.2, 0.6, F.woodLight, 0, 0.04, 0);
      bx(g, 0.02, 1.9, 0.02, F.chrome, 0, 0.35, 0.31);
      bx(g, W - 0.08, 0.03, 0.62, F.woodDark, 0, 2.24, 0);
      bx(g, 0.06, 1.9, 0.03, F.woodDark, 0, 0.2, 0.3);
    },
    desk: function (g) {
      bx(g, 1.35, 0.06, 0.6, F.woodTop, 0, 0.68, 0);
      [[-0.6, -0.24], [0.6, -0.24]].forEach(function (p) {
        bx(g, 0.05, 0.68, 0.5, F.woodDark, p[0], 0, p[1]);
      });
      bx(g, 0.52, 0.34, 0.04, F.black, 0, 0.74, -0.14);
      bx(g, 0.46, 0.28, 0.02, F.screen, 0, 0.77, -0.12);
      bx(g, 0.34, 0.02, 0.14, F.black, 0, 0.72, 0.14);
      bx(g, 0.42, 0.24, 0.3, F.book3, -0.5, 0.74, -0.1, 0.15);
    },
    toilet: function (g) {
      bx(g, 0.4, 0.72, 0.2, F.porcelain, 0, 0.04, -0.18);
      bx(g, 0.38, 0.4, 0.5, F.porcelain, 0, 0.04, 0.08);
      bx(g, 0.36, 0.05, 0.48, F.porcelain, 0, 0.44, 0.08);
      cy(g, 0.018, 0.32, F.chrome, 0.17, 0.74, -0.2, 8);
    },
    sinkUnit: function (g) {
      bx(g, 0.85, 0.78, 0.48, F.woodLight, 0, 0.06, 0);
      bx(g, 0.85, 0.05, 0.5, F.counterTop, 0, 0.84, 0);
      bx(g, 0.45, 0.1, 0.32, F.porcelain, 0, 0.86, 0.02);
      cy(g, 0.02, 0.24, F.chrome, 0, 0.88, -0.16, 8);
      bx(g, 0.62, 0.8, 0.03, F.mirror, 0, 1.1, -0.2);
      bx(g, 0.66, 0.84, 0.02, F.woodDark, 0, 1.08, -0.215);
    },
    shower: function (g) {
      bx(g, 0.95, 0.06, 0.95, F.tile, 0, 0.02, 0);
      const glass = new THREE.MeshStandardMaterial({ color: 0xBCE0F8, transparent: true, opacity: 0.28, roughness: 0.1, metalness: 0.1 });
      const p1 = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.95, 0.03), glass);
      p1.position.set(0, 1.03, -0.46); g.add(p1);
      const p2 = new THREE.Mesh(new THREE.BoxGeometry(0.03, 1.95, 0.95), glass);
      p2.position.set(-0.46, 1.03, 0); g.add(p2);
      bx(g, 0.03, 1.95, 0.03, F.chrome, 0.46, 0.06, -0.46);
      cy(g, 0.09, 0.04, F.chrome, 0, 2.0, -0.3, 10);
      bx(g, 0.02, 0.4, 0.02, F.chrome, 0, 1.64, -0.42);
    },
    stairs: function (g) {
      const steps = 8, rise = 0.4, run = 0.42;
      for (let i = 0; i < steps; i++) {
        bx(g, 0.92, rise * (i + 1), run, F.woodTop, 0, 0, 3.68 - i * run);
      }
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 3.5), F.woodDark);
      rail.position.set(0.42, 2.5, 2.32);
      rail.rotation.x = Math.atan(rise / run);
      rail.castShadow = true; g.add(rail);
      for (let i = 0; i < steps; i += 2) {
        cy(g, 0.02, 0.9, F.woodDark, 0.42, rise * (i + 1), 3.68 - i * run - 0.1, 8);
      }
    },
    car: function (g) {
      bx(g, 1.7, 0.52, 4.1, F.carBody, 0, 0.32, 0);
      bx(g, 1.55, 0.45, 2.0, F.carGlass, 0, 0.84, -0.25);
      bx(g, 1.72, 0.08, 0.3, F.carBody, 0, 0.78, 1.72);
      [[-0.78, 1.3], [0.78, 1.3], [-0.78, -1.3], [0.78, -1.3]].forEach(function (p) {
        const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.22, 14), F.black);
        wheel.rotation.z = Math.PI / 2;
        wheel.position.set(p[0], 0.32, p[1]);
        wheel.castShadow = true; g.add(wheel);
      });
      bx(g, 0.36, 0.1, 0.06, F.lampShade, -0.55, 0.5, 2.06);
      bx(g, 0.36, 0.1, 0.06, F.lampShade, 0.55, 0.5, 2.06);
      bx(g, 0.4, 0.08, 0.05, F.carGlass, -0.5, 0.55, -2.06);
      bx(g, 0.4, 0.08, 0.05, F.carGlass, 0.5, 0.55, -2.06);
    },
    shelf: function (g) {
      bx(g, 1.4, 1.2, 0.36, F.woodLight, 0, 0.05, 0);
      bx(g, 1.32, 0.03, 0.3, F.woodDark, 0, 0.44, 0.02);
      bx(g, 1.32, 0.03, 0.3, F.woodDark, 0, 0.84, 0.02);
      bx(g, 0.28, 0.3, 0.22, F.book1, -0.45, 0.47, 0.02);
      bx(g, 0.24, 0.26, 0.2, F.book4, -0.15, 0.49, 0.02, 0.1);
      bx(g, 0.26, 0.24, 0.2, F.book3, 0.12, 0.5, 0.02, -0.08);
      bx(g, 0.3, 0.28, 0.22, F.book2, 0.42, 0.88, 0.02);
      cy(g, 0.1, 0.2, F.potW, -0.4, 0.87, 0.02, 10);
    },
    bookshelf: function (g, w) {
      const W = w || 1.6;
      bx(g, W, 1.9, 0.34, F.woodLight, 0, 0.04, 0);
      [0.55, 1.0, 1.45].forEach(function (y, r) {
        bx(g, W - 0.1, 0.03, 0.28, F.woodDark, 0, y, 0.02);
        const cols = Math.floor(W / 0.3);
        for (let i = 0; i < cols; i++) {
          const bm = [F.book1, F.book2, F.book3, F.book4][(i + r) % 4];
          if ((i * 7 + r * 3) % 5 === 0) continue;
          bx(g, 0.16, 0.3 - ((i + r) % 3) * 0.04, 0.2, bm, -W / 2 + 0.22 + i * 0.3, y + 0.03, 0.03);
        }
      });
    },
    console: function (g) {
      bx(g, 1.0, 0.05, 0.32, F.woodTop, 0, 0.72, 0);
      [[-0.42, -0.1], [0.42, -0.1]].forEach(function (p) {
        bx(g, 0.06, 0.72, 0.28, F.black, p[0], 0, p[1]);
      });
      cy(g, 0.09, 0.22, F.potW, -0.25, 0.77, 0, 10);
      sp(g, 0.14, F.leaf, -0.25, 1.1, 0, 1.2);
      bx(g, 0.3, 0.36, 0.06, F.book1, 0.28, 0.77, 0, 0.18);
    },
    doormat: function (g) { bx(g, 0.85, 0.02, 0.5, F.rugSand, 0, 0.01, 0); },
    outdoorChair: function (g) {
      bx(g, 0.62, 0.08, 0.68, F.deckWood, 0, 0.3, 0);
      bx(g, 0.62, 0.5, 0.07, F.deckWood, 0, 0.38, -0.3, 0.12);
      [[-0.26, -0.26], [0.26, -0.26], [-0.26, 0.26], [0.26, 0.26]].forEach(function (p) {
        bx(g, 0.05, 0.3, 0.05, F.woodDark, p[0], 0, p[1]);
      });
      bx(g, 0.4, 0.1, 0.36, F.throwT, 0, 0.38, 0.02);
    },
    roundTable: function (g) {
      cy(g, 0.42, 0.05, F.woodMid, 0, 0.56, 0, 18);
      cy(g, 0.05, 0.56, F.black, 0, 0, 0, 10);
      cy(g, 0.24, 0.02, F.black, 0, 0, 0, 12);
      cy(g, 0.09, 0.12, F.porcelain, 0, 0.61, 0, 10);
    },
    planter: function (g, len) {
      const L = len || 1.6;
      bx(g, L, 0.4, 0.4, F.deckWood, 0, 0.03, 0);
      bx(g, L - 0.1, 0.06, 0.32, M.soil, 0, 0.36, 0);
      for (let i = 0; i < Math.round(L / 0.4); i++) {
        const x = -L / 2 + 0.25 + i * 0.4;
        sp(g, 0.13, [F.leaf, F.leafBig, F.leafDark][i % 3], x, 0.52, 0, 1.15);
        sp(g, 0.055, [F.flowerO, F.flowerW, F.flowerR][i % 3], x + 0.06, 0.62, 0.04);
      }
    },
    art: function (g, o) {
      const W = (o && o[0]) || 0.95, H = (o && o[1]) || 0.65;
      bx(g, W + 0.09, H + 0.09, 0.05, F.woodDark, 0, 1.1, 0);   // frame
      bx(g, W, H, 0.02, F.book4, 0, 1.1, 0.026);                // canvas
      bx(g, W * 0.44, H * 0.34, 0.012, F.book2, -W * 0.18, 1.1 + H * 0.14, 0.042);
      bx(g, W * 0.3, H * 0.46, 0.012, F.throwT, W * 0.2, 1.1 - H * 0.1, 0.042);
      bx(g, W * 0.2, H * 0.2, 0.012, F.throwO, -W * 0.28, 1.1 - H * 0.26, 0.042);
    },
    towel: function (g) {
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.5, 8), F.chrome);
      bar.rotation.z = Math.PI / 2; bar.position.set(0, 1.12, 0); bar.castShadow = true; g.add(bar);
      bx(g, 0.34, 0.42, 0.05, F.linenW, -0.05, 0.68, 0.01);
      bx(g, 0.3, 0.34, 0.04, F.cushion, 0.12, 0.72, 0.02);
    },
    counterProps: function (g) {
      bx(g, 0.34, 0.03, 0.24, F.woodDark, 0, 0.98, 0, 0.3);     // cutting board
      cy(g, 0.09, 0.12, F.porcelain, -0.35, 0.98, 0.05, 12);    // bowl
      bx(g, 0.16, 0.22, 0.12, F.steel, 0.4, 0.98, -0.05);       // kettle
      cy(g, 0.05, 0.03, F.black, 0.4, 1.2, -0.05, 10);          // kettle lid
    }
  };

  /* footprints for 2D plan symbols — [x-extent, z-extent] in LOCAL space */
  const FOOTPRINTS = {
    sofa: [2.3, 0.95], armchair: [0.92, 0.88], coffeeTable: [1.15, 0.62],
    tv: [1.7, 0.45], floorLamp: [0.3, 0.3], plant: [0.4, 0.4],
    diningTable: [1.9, 1.05], chair: [0.44, 0.44], sideboard: [1.8, 0.45],
    counter: [3.0, 0.66], fridge: [0.72, 0.66],
    bed: [1.6, 2.1], sideTable: [0.48, 0.42], wardrobe: [2.0, 0.6],
    desk: [1.35, 0.6], toilet: [0.42, 0.64], sinkUnit: [0.85, 0.5],
    shower: [0.95, 0.95], car: [1.4, 3.4], shelf: [1.4, 0.36],
    bookshelf: [1.7, 0.34], console: [1.0, 0.32],
    outdoorChair: [0.62, 0.68], roundTable: [0.84, 0.84], planter: [1.6, 0.4]
  };

  /* ---------------- per-room furnished layouts ----------------
     item: [type, x, z, rotDeg, param, param2]                */
  const LAYOUT = [
    // 0 Lounge
    { items: [
      ['rug', -3.6, 1.7, 0, [3.4, 2.7, 'mist']],
      ['sofa', -5.05, 1.7, 90, 2.4], ['armchair', -2.6, 1.7, -105],
      ['coffeeTable', -3.7, 1.7, 0], ['tv', -0.92, 1.7, -90],
      ['floorLamp', -5.25, 0.8, 0], ['plant', -1.05, 3.9, 0, 1.1],
      ['art', -5.66, 2.9, 90, [0.95, 0.65]]
    ] },
    // 1 Dining
    { items: [
      ['diningTable', -4.0, -2.15, 0],
      ['chair', -4.45, -2.85, 180], ['chair', -3.55, -2.85, 180],
      ['chair', -4.45, -1.45, 0], ['chair', -3.55, -1.45, 0],
      ['chair', -4.95, -2.15, 90], ['chair', -3.05, -2.15, -90],
      ['sideboard', -4.7, -3.92, 0], ['plant', -2.62, -0.5, 0, 0.95], ['pendant', -4.0, -2.15, 0],
      ['art', -4.0, -4.12, 0, [1.05, 0.7]]
    ] },
    // 2 Kitchen
    { items: [
      ['counter', -0.3, -3.88, 0, 3.0],
      ['counter', 0.98, -2.35, 90, 2.1],
      ['upperCabinets', -0.5, -3.98, 0, 2.6],
      ['fridge', -1.52, -3.72, 0], ['pendant', -0.3, -2.35, 0],
      ['counterProps', -0.5, -3.8, 0]
    ] },
    // 3 Bedroom 2
    { items: [
      ['rug', 3.5, -1.9, 0, [2.6, 2.0, 'sand']],
      ['bed', 4.5, -2.0, -90, [1.5, 2.05, F.blanketT]],
      ['sideTable', 4.5, -0.82, -90], ['sideTable', 4.5, -3.2, -90],
      ['wardrobe', 3.0, -3.95, 180, 2.2], ['desk', 2.12, -0.75, 90],
      ['plant', 2.05, -3.75, 0, 0.95], ['art', 1.75, -4.12, 0, [0.85, 0.6]]
    ] },
    // 4 Bath (ground)
    { items: [
      ['toilet', 3.6, 1.68, -90], ['sinkUnit', 2.85, 1.72, 180],
      ['shower', 3.35, 0.98, 0], ['towel', 1.95, 0.75, 180],
      ['rug', 2.6, 1.35, 0, [0.75, 0.5, 'cream']]
    ] },
    // 5 Foyer
    { items: [
      ['console', 1.32, 3.35, -90], ['doormat', 0.55, 4.0, 0],
      ['plant', -0.02, 2.9, 0, 0.85], ['art', 1.5, 3.35, -90, [0.7, 0.55]]
    ] },
    // 6 Stair Hall
    { items: [
      ['stairs', 5.22, 0, 0],
      ['plant', 2.55, 4.0, 0, 0.9]
    ] },
    // 7 Garage
    { items: [
      ['car', -7.85, 2.55, 0, null, 0.82],
      ['shelf', -8.95, 1.15, 90]
    ] },
    // 8 Master Suite
    { items: [
      ['rug', -2.4, -2.0, 0, [3.0, 2.4, 'cream']],
      ['bed', -3.65, -2.0, 90, [1.8, 2.15, F.blanket]],
      ['sideTable', -3.65, -0.8, 90], ['sideTable', -3.65, -3.25, 90],
      ['wardrobe', -1.35, -3.95, 180, 2.3],
      ['armchair', -0.85, -3.45, -125], ['floorLamp', -4.35, -3.7, 0],
      ['plant', -0.72, -0.5, 0, 1.0], ['art', -3.65, -4.12, 0, [1.1, 0.7]]
    ] },
    // 9 Bedroom 1
    { items: [
      ['rug', 2.5, -2.2, 0, [2.7, 2.0, 'mist']],
      ['bed', 2.5, -3.3, 0, [1.6, 2.1, F.blanketT]],
      ['sideTable', 1.55, -3.85, 0], ['sideTable', 3.45, -3.85, 0],
      ['wardrobe', 4.5, -1.7, 90, 2.0], ['desk', 0.62, -1.05, 90],
      ['plant', 0.6, -3.75, 0, 0.9]
    ] },
    // 10 Bath (upper)
    { items: [
      ['toilet', 2.0, 1.05, -90], ['sinkUnit', 0.8, 1.24, 180],
      ['shower', 1.85, 0.2, 0], ['towel', 2.22, 0.55, -90]
    ] },
    // 11 Study / Dress
    { items: [
      ['desk', -3.6, 2.72, 180], ['chair', -3.6, 2.05, 180],
      ['bookshelf', -2.78, 1.5, -90, 1.7], ['wardrobe', -4.42, 1.3, 90, 1.9],
      ['plant', -4.4, 2.75, 0, 0.9], ['art', -3.6, 3.04, 180, [0.9, 0.6]]
    ] },
    // 12 Terrace / Balcony (outdoor)
    { items: [
      ['rug', 2.95, 1.95, 0, [2.3, 1.7, 'sand']],
      ['outdoorChair', 2.4, 1.45, 180], ['outdoorChair', 3.5, 1.45, 180],
      ['roundTable', 2.95, 2.2, 0],
      ['planter', 4.42, 0.7, 90, 2.0], ['planter', 4.42, 2.9, 90, 1.4]
    ] }
  ];
  PNP.FURN_LAYOUT = LAYOUT;

  /* ---------------- build everything ---------------- */
  const furnGroups = [];
  const GROUND_Y = 0.42, UPPER_Y = 3.68;

  LAYOUT.forEach(function (roomDef, ri) {
    const r = PNP.ROOMS[ri];
    const baseY = r.y > 0 ? UPPER_Y : GROUND_Y;
    const g = new THREE.Group();
    g.visible = false;
    roomDef.items.forEach(function (it) {
      const type = it[0], x = it[1], z = it[2], rot = (it[3] || 0) * Math.PI / 180;
      const sub = new THREE.Group();
      sub.position.set(x, baseY, z);
      sub.rotation.y = rot;
      if (it[5]) sub.scale.setScalar(it[5]);
      const fn = BUILD[type];
      if (fn) fn(sub, it[4], it[5]);
      g.add(sub);
      // matching 2D plan symbol on the blueprint
      const fp = FOOTPRINTS[type];
      if (fp && fp[0] > 0.12 && fp[1] > 0.12) PNP.addBlueprintSymbol(x, z, fp[0], fp[1], rot);
    });
    PNP.villaGroup.add(g);
    furnGroups.push(g);
  });
  // stair treads as plan symbols
  for (let i = 0; i < 8; i++) {
    PNP.addBlueprintSymbol(5.22, 3.68 - i * 0.42, 0.92, 0.36, 0);
  }

  /* ---------------- furnishings progress API ---------------- */
  const n = furnGroups.length;
  PNP.setFurnishings = function (p) {
    p = Math.max(0, Math.min(1, p));
    for (let i = 0; i < n; i++) {
      const local = Math.max(0, Math.min(1, p * (n + 2) - i * 0.9));
      const g = furnGroups[i];
      if (local <= 0.004) { g.visible = false; g.scale.setScalar(0.001); continue; }
      g.visible = true;
      const s = PNP.EASE.oBack(local);
      g.scale.set(Math.max(0.001, s), Math.max(0.001, s), Math.max(0.001, s));
    }
  };
  PNP.setFurnishings(0);
})();
