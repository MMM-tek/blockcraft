/* ============================================================
 * textures.js — texturas 16x16 generadas por código (originales),
 * atlas para Three.js e iconos de la paleta.
 * ============================================================ */
(function (root) {
  const BC = (root.BC = root.BC || {});
  const TS = 16;
  // Expanded list so we can apply more real Minecraft textures
  const NAMES = [
    'grass_top', 'grass_side', 'dirt', 'stone', 'cobble', 'planks', 'log_top', 'log_side', 'sand',
    'bricks', 'glass', 'glowstone', 'obsidian', 'rblock', 'lamp_off', 'lamp_on', 'piston_side', 'piston_top',
    'piston_top_sticky', 'piston_bottom', 'door', 'trapdoor', 'white',
    'redstone_torch_on', 'redstone_torch_off', 'lever', 'repeater_off', 'repeater_on',
    'comparator_off', 'comparator_on', 'dust_cross', 'dust_line', 'door_lower', 'door_upper'
  ];
  BC.TILE_NAMES = NAMES;

  const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const col = (c, k = 0) => `rgb(${c.map((v) => Math.max(0, Math.min(255, v + k)) | 0).join(',')})`;

  function noise(g, base, amp, seed) {
    const r = BC.rng(seed), b = hex(base);
    for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) { g.fillStyle = col(b, (r() - 0.5) * amp); g.fillRect(x, y, 1, 1); }
  }
  const px = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };

  const PAINT = {
    grass_top: (g) => noise(g, '#5fa043', 34, 1),
    dirt: (g) => noise(g, '#7a5233', 30, 2),
    grass_side: (g) => { noise(g, '#7a5233', 30, 3); const r = BC.rng(9);
      for (let x = 0; x < TS; x++) { const h = 3 + ((r() * 3) | 0); px(g, x, 0, 1, h, col(hex('#5fa043'), (r() - 0.5) * 30)); } },
    stone: (g) => noise(g, '#8a8a8a', 26, 4),
    cobble: (g) => { noise(g, '#7d7d7d', 40, 5); g.strokeStyle = 'rgba(40,40,40,.55)';
      for (const [x, y, w, h] of [[0, 0, 8, 6], [8, 0, 8, 5], [0, 6, 5, 5], [5, 6, 7, 5], [12, 5, 4, 6], [0, 11, 9, 5], [9, 11, 7, 5]]) g.strokeRect(x + .5, y + .5, w - 1, h - 1); },
    planks: (g) => { noise(g, '#b8945a', 18, 6); for (const y of [0, 4, 8, 12]) px(g, 0, y + 3, 16, 1, 'rgba(70,45,15,.55)');
      for (const [x, y] of [[3, 0], [11, 4], [6, 8], [13, 12]]) px(g, x, y, 1, 3, 'rgba(70,45,15,.4)'); },
    log_side: (g) => { noise(g, '#5e4426', 22, 7); for (let x = 0; x < TS; x += 3) px(g, x, 0, 1, 16, 'rgba(30,18,6,.35)'); },
    log_top: (g) => { noise(g, '#b8945a', 14, 8); g.strokeStyle = 'rgba(90,60,25,.7)';
      for (const r of [3, 5.5]) { g.beginPath(); g.arc(8, 8, r, 0, 7); g.stroke(); } px(g, 0, 0, 16, 1, '#5e4426'); px(g, 0, 15, 16, 1, '#5e4426'); px(g, 0, 0, 1, 16, '#5e4426'); px(g, 15, 0, 1, 16, '#5e4426'); },
    sand: (g) => noise(g, '#dccf94', 20, 10),
    bricks: (g) => { noise(g, '#9c4a3a', 26, 11); for (let y = 0; y < 16; y += 4) { px(g, 0, y + 3, 16, 1, '#c9c2b4'); const o = (y / 4) % 2 ? 4 : 0; for (let x = o; x < 16; x += 8) px(g, x, y, 1, 3, '#c9c2b4'); } },
    glass: (g) => { g.clearRect(0, 0, 16, 16); g.fillStyle = 'rgba(190,230,245,.28)'; g.fillRect(0, 0, 16, 16); g.strokeStyle = 'rgba(220,245,255,.9)'; g.strokeRect(.5, .5, 15, 15); px(g, 3, 3, 3, 1, '#fff'); px(g, 3, 3, 1, 3, '#fff'); },
    glowstone: (g) => { noise(g, '#d9a441', 60, 12); const r = BC.rng(13); for (let i = 0; i < 18; i++) px(g, (r() * 16) | 0, (r() * 16) | 0, 1, 1, '#fff1a8'); },
    obsidian: (g) => { noise(g, '#1c1030', 22, 14); const r = BC.rng(15); for (let i = 0; i < 10; i++) px(g, (r() * 16) | 0, (r() * 16) | 0, 2, 1, '#3b2a63'); },
    rblock: (g) => { noise(g, '#b01616', 40, 16); const r = BC.rng(17); for (let i = 0; i < 16; i++) px(g, (r() * 16) | 0, (r() * 16) | 0, 1, 1, '#ff5a4a'); px(g, 0, 0, 16, 1, '#7a0c0c'); px(g, 0, 15, 16, 1, '#7a0c0c'); },
    lamp_off: (g) => { noise(g, '#6b5436', 20, 18); g.strokeStyle = '#3d2e1b'; g.strokeRect(1.5, 1.5, 13, 13); px(g, 5, 5, 6, 6, '#8a6d44'); },
    lamp_on: (g) => { noise(g, '#f6d98a', 20, 19); g.strokeStyle = '#c28b2c'; g.strokeRect(1.5, 1.5, 13, 13); px(g, 5, 5, 6, 6, '#fff6c8'); },
    piston_side: (g) => { noise(g, '#8a8a8a', 20, 20); px(g, 0, 0, 16, 4, '#b8945a'); px(g, 0, 3, 16, 1, '#5e4426'); },
    piston_top: (g) => { noise(g, '#b8945a', 18, 21); g.strokeStyle = '#5e4426'; g.strokeRect(.5, .5, 15, 15); px(g, 4, 4, 8, 8, '#8a8a8a'); },
    piston_top_sticky: (g) => { noise(g, '#b8945a', 18, 22); g.strokeStyle = '#5e4426'; g.strokeRect(.5, .5, 15, 15); px(g, 4, 4, 8, 8, '#6dbb54'); px(g, 5, 5, 6, 6, '#8fd870'); },
    piston_bottom: (g) => noise(g, '#6e6e6e', 16, 23),
    door: (g) => { noise(g, '#a9824a', 16, 24); px(g, 1, 1, 14, 14, 'rgba(0,0,0,.12)'); px(g, 2, 2, 12, 5, 'rgba(255,255,255,.1)'); px(g, 12, 8, 2, 2, '#4a3418'); },
    trapdoor: (g) => { noise(g, '#9a7640', 16, 25); g.strokeStyle = '#5e4426'; g.strokeRect(.5, .5, 15, 15); px(g, 2, 7, 12, 2, '#5e4426'); },
    white: (g) => px(g, 0, 0, 16, 16, '#fff'),
    redstone_torch_on: (g) => { noise(g, '#8a2a1a', 20, 30); px(g, 7, 2, 2, 10, '#ff3b2a'); px(g, 6, 0, 4, 3, '#ffb0a0'); },
    redstone_torch_off: (g) => { noise(g, '#3a2a24', 15, 31); px(g, 7, 2, 2, 10, '#4a1a1a'); },
    lever: (g) => { noise(g, '#7d7d7d', 20, 32); px(g, 6, 4, 4, 8, '#a9824a'); px(g, 5, 2, 6, 3, '#d02020'); },
    repeater_off: (g) => { noise(g, '#9a9a9a', 15, 33); px(g, 2, 6, 12, 4, '#5a1010'); },
    repeater_on: (g) => { noise(g, '#9a9a9a', 15, 34); px(g, 2, 6, 12, 4, '#c01818'); },
    comparator_off: (g) => { noise(g, '#9a9a9a', 15, 35); px(g, 3, 5, 2, 6, '#5a1010'); px(g, 11, 5, 2, 6, '#5a1010'); },
    comparator_on: (g) => { noise(g, '#9a9a9a', 15, 36); px(g, 3, 5, 2, 6, '#ff3b2a'); px(g, 11, 5, 2, 6, '#ff3b2a'); },
    dust_cross: (g) => { noise(g, '#4a0606', 30, 37); px(g, 6, 2, 4, 12, '#e02020'); px(g, 2, 6, 12, 4, '#e02020'); },
    dust_line: (g) => { noise(g, '#4a0606', 30, 38); px(g, 6, 0, 4, 16, '#e02020'); },
    door_upper: (g) => { noise(g, '#a9824a', 16, 40); px(g, 2, 2, 12, 5, 'rgba(0,0,0,.25)'); px(g, 2, 9, 12, 5, 'rgba(0,0,0,.25)'); },
    door_lower: (g) => { noise(g, '#a9824a', 16, 39); px(g, 1, 1, 14, 14, 'rgba(0,0,0,.12)'); },
  };

  /** Texturas que sustituyen a las procedurales (las rellena resourcepack.js) */
  BC.tileOverride = BC.tileOverride || {};
  BC.tileCanvas = (name) => {
    const c = document.createElement('canvas'); c.width = c.height = TS;
    const g = c.getContext('2d');
    if (BC.tileOverride[name]) g.drawImage(BC.tileOverride[name], 0, 0, TS, TS);
    else (PAINT[name] || PAINT.stone)(g);
    return c;
  };

  /** Caja con una región distinta del azulejo por cara. rects[f] = [x,y,w,h] en píxeles (16×16) o null = entero.
   *  Orden de caras de Three: +x, -x, +y, -y, +z, -z. */
  BC.rectBox = (atlas, tile, w, h, d, rects) => {
    const geo = new THREE.BoxGeometry(w, h, d), uv = geo.attributes.uv, [U0, V0, U1, V1] = atlas.uv(tile);
    for (let f = 0; f < 6; f++) {
      const [x, y, rw, rh] = rects[f] || [0, 0, 16, 16];
      const u0 = U0 + (U1 - U0) * (x / 16), u1 = U0 + (U1 - U0) * ((x + rw) / 16);
      const v0 = V1 - (V1 - V0) * (y / 16), v1 = V1 - (V1 - V0) * ((y + rh) / 16);
      uv.setXY(f * 4, u0, v0); uv.setXY(f * 4 + 1, u0, v1); uv.setXY(f * 4 + 2, u1, v0); uv.setXY(f * 4 + 3, u1, v1);
    }
    return geo;
  };
  /** Plano horizontal w×d (arriba = -Z) que usa la franja horizontal [f0,f1] (0..1) del azulejo */
  BC.flatPlane = (atlas, tile, w, d, f0 = 0, f1 = 1) => {
    const geo = new THREE.PlaneGeometry(w, d), uv = geo.attributes.uv, [U0, V0, U1, V1] = atlas.uv(tile);
    const u0 = U0 + (U1 - U0) * f0, u1 = U0 + (U1 - U0) * f1;
    uv.setXY(0, u0, V1); uv.setXY(1, u1, V1); uv.setXY(2, u0, V0); uv.setXY(3, u1, V0);
    geo.rotateX(-Math.PI / 2); return geo;
  };

  BC.makeAtlas = () => {
    const N = 8, c = document.createElement('canvas'); c.width = c.height = N * TS;
    const g = c.getContext('2d'), map = {};
    NAMES.forEach((n, i) => {
      const x = (i % N) * TS, y = ((i / N) | 0) * TS;
      g.save(); g.translate(x, y); g.beginPath(); g.rect(0, 0, TS, TS); g.clip(); (PAINT[n] || PAINT.stone)(g); g.restore();
      const e = 0.002;
      map[n] = [x / c.width + e, 1 - (y + TS) / c.height + e, (x + TS) / c.width - e, 1 - y / c.height - e];
    });
    const tex = new THREE.CanvasTexture(c);
    tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false;
    const atlas = { canvas: c, texture: tex, uv: (n) => map[n] || map.stone };
    BC.atlas = atlas;
    return atlas;
  };

  BC.tileBox = (atlas, tile, w, h, d, ox = 0, oy = 0, oz = 0) => {
    const geo = new THREE.BoxGeometry(w, h, d);
    const [u0, v0, u1, v1] = atlas.uv(tile), uv = geo.attributes.uv;
    const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    for (let f = 0; f < 6; f++) {
      const du = Math.min(1, dims[f][0]), dv = Math.min(1, dims[f][1]);
      for (let i = 0; i < 4; i++) {
        const a = uv.getX(f * 4 + i), b = uv.getY(f * 4 + i);
        uv.setXY(f * 4 + i, u0 + (u1 - u0) * a * du, v0 + (v1 - v0) * (1 - (1 - b) * dv));
      }
    }
    geo.translate(ox, oy, oz);
    return geo;
  };

  function isoCube(g, S, top, left, right) {
    const s = S / 2;
    const draw = (img, m, shade) => {
      g.save(); g.setTransform(...m); g.imageSmoothingEnabled = false; g.drawImage(img, 0, 0, TS, TS);
      g.fillStyle = `rgba(0,0,0,${shade})`; g.fillRect(0, 0, TS, TS); g.restore();
    };
    const k = s / TS;
    draw(top, [k, k / 2, -k, k / 2, s, 0], 0);
    draw(left, [k, k / 2, 0, k, 0, s / 2], 0.22);
    draw(right, [k, -k / 2, 0, k, s, s], 0.4);
  }
  const flat = (name, ctx, S) => { ctx.imageSmoothingEnabled = false; ctx.drawImage(BC.tileCanvas(name), 0, 0, S, S); };

  BC.iconCanvas = (id, S = 48) => {
    const d = BC.BLOCKS[id], c = document.createElement('canvas'); c.width = c.height = S;
    const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    const u = S / 16, r = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x * u, y * u, w * u, h * u); };
    switch (d.kind) {
      case 'cube': case 'lamp': {
        const t = (f) => BC.tileCanvas(BC.faceTile(d, f));
        if (id === 'lamp') { isoCube(g, S, t(2), t(4), t(4)); } else isoCube(g, S, t(2), t(4), t(0));
        break;
      }
      case 'piston': {
        const top = BC.tileCanvas(d.sticky ? 'piston_top_sticky' : 'piston_top'), side = BC.tileCanvas('piston_side');
        isoCube(g, S, top, side, side); break;
      }
      case 'dust': r(7, 7, 2, 2, '#e02020'); r(7, 2, 2, 12, '#b81414'); r(2, 7, 12, 2, '#b81414'); r(7, 7, 2, 2, '#ff4030'); break;
      case 'torch': r(7, 6, 2, 9, '#5e1010'); r(6, 2, 4, 5, '#ff3b2a'); r(7, 1, 2, 2, '#ffb0a0'); break;
      case 'lever': r(3, 11, 10, 4, '#7d7d7d'); r(7, 3, 2, 9, '#a9824a'); r(6, 2, 4, 3, '#d02020'); break;
      case 'button': r(4, 6, 8, 5, '#8a8a8a'); r(5, 7, 6, 3, '#a8a8a8'); break;
      case 'plate': r(2, 10, 12, 3, '#8a8a8a'); r(3, 9, 10, 2, '#a8a8a8'); break;
      case 'repeater': r(1, 8, 14, 6, '#9a9a9a'); r(3, 4, 2, 6, '#5e1010'); r(3, 3, 2, 2, '#ff3b2a'); r(11, 5, 2, 5, '#ff3b2a'); r(4, 11, 8, 1, '#c01818'); break;
      case 'comparator': r(1, 8, 14, 6, '#9a9a9a'); r(3, 5, 2, 5, '#5e1010'); r(11, 5, 2, 5, '#5e1010'); r(7, 3, 2, 6, '#ff3b2a'); r(4, 11, 8, 1, '#c01818'); break;
      case 'door': flat('door', g, S); r(0, 0, 16, 1, '#3a2812'); r(0, 15, 16, 1, '#3a2812'); r(0, 0, 1, 16, '#3a2812'); r(15, 0, 1, 16, '#3a2812'); break;
      case 'trapdoor': flat('trapdoor', g, S); break;
      default: flat('stone', g, S);
    }
    return c;
  };
})(typeof window !== 'undefined' ? window : globalThis);
