/* ============================================================
 * characters.js — personajes "blocky": datos, poses por keyframes y modelo 3D.
 * Skins en formato estándar 64x64 (se pueden subir PNG propios).
 * ============================================================ */
(function (root) {
  const BC = (root.BC = root.BC || {});

  /** Velocidades (bloques/s) para calcular el tiempo al añadir puntos */
  BC.SPEED = { walk: 4.3, run: 8, jump: 3.5, wave: 0, idle: 0 };
  BC.ANIMS = ['walk', 'run', 'jump', 'idle', 'wave'];

  /* ---------- Datos ---------- */
  BC.SKIN_PRESETS = [
    { name: 'Explorer', skin: '#e0ac86', hair: '#4a3020', shirt: '#2f8fbf', pants: '#3b3f8f' },
    { name: 'Miner', skin: '#c68a62', hair: '#1e1e1e', shirt: '#7a8a3a', pants: '#5a4630' },
    { name: 'Alchemist', skin: '#f0cfb0', hair: '#c0462f', shirt: '#8a3fb0', pants: '#2b2b3a' },
    { name: 'Robot', skin: '#b0b8c0', hair: '#7a828a', shirt: '#d09030', pants: '#555c64' },
    { name: 'Steve', skin: '#c59b7c', hair: '#3b2a1a', shirt: '#3b6ea5', pants: '#2b3b8f' },
  ];

  BC.newCharacter = (id, preset = 0, x = 20.5, y = 1, z = 20.5) => {
    const p = BC.SKIN_PRESETS[preset % BC.SKIN_PRESETS.length];
    return {
      id, name: `${p.name} ${id}`, skin: { type: 'preset', skin: p.skin, hair: p.hair, shirt: p.shirt, pants: p.pants },
      kfs: [{ t: 0, x, y, z, anim: 'idle' }],
    };
  };

  /* ---------- Pose a partir de keyframes ----------
   * El keyframe i define cómo se llega a su posición desde el i-1 (anim del tramo).
   * Devuelve { x,y,z,yaw, anim, phase, speed, use, limbs } */
  BC.charPose = (ch, ts, events) => {
    const k = ch.kfs, n = k.length;
    const out = { x: k[0].x, y: k[0].y, z: k[0].z, yaw: ch.yaw0 || 0, anim: 'idle', phase: 0, speed: 0, use: 0, jt: 0, limbs: null };
    let yaw = out.yaw, dist = 0;
    for (let i = 1; i < n; i++) {
      const a = k[i - 1], b = k[i];
      const dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz);
      if (len > 0.01) yaw = Math.atan2(dx, dz);
      if (ts >= b.t) { if (b.anim === 'walk' || b.anim === 'run') dist += len; out.x = b.x; out.y = b.y; out.z = b.z; if (b.limbs) out.limbs = b.limbs; continue; }
      if (ts > a.t) {
        const u = (ts - a.t) / Math.max(1e-6, b.t - a.t);
        out.x = a.x + dx * u; out.z = a.z + dz * u; out.y = a.y + (b.y - a.y) * u;
        if (b.limbs) out.limbs = b.limbs;
        if (len > 0.01) {
          if (b.anim === 'jump') { out.anim = 'jump'; out.y += Math.sin(u * Math.PI) * 1.0; out.jt = u; }
          else { out.anim = b.anim === 'run' ? 'run' : 'walk'; dist += len * u; out.speed = len / Math.max(1e-6, b.t - a.t); }
        } else if (b.anim === 'wave') out.anim = 'wave';
        else if (b.anim === 'jump') { out.anim = 'jump'; out.y += Math.sin(u * Math.PI) * 1.0; out.jt = u; }
      } else { out.x = a.x; out.y = a.y; out.z = a.z; if (a.limbs) out.limbs = a.limbs; }
      break;
    }
    if (out.anim === 'idle' && n > 1) {
      const last = k[n - 1];
      if (last.anim === 'wave' && ts >= last.t - 1e-6 && ts < last.t + (last.dur || 2)) out.anim = 'wave';
    }
    out.yaw = yaw; out.phase = dist;
    if (events) for (const e of events) if (e.c === ch.id && e.k === 'use') {
      const dt = ts - e.t / 20;
      if (dt >= 0 && dt < 0.4) out.use = Math.sin((dt / 0.4) * Math.PI);
    }
    return out;
  };

  /** Duración total cubierta por keyframes y eventos (para sugerir longitud del timeline) */
  BC.chars_end = (chars) => chars.reduce((m, c) => Math.max(m, c.kfs[c.kfs.length - 1].t), 0);

  /* ---------- Skin 64x64 ---------- */
  function paintBox(g, u, v, w, h, d, c) {
    const f = (x, y, ww, hh, col) => { g.fillStyle = col; g.fillRect(x, y, ww, hh); };
    const side = (c.side || c.front);
    f(u + d, v, w, d, c.top); f(u + d + w, v, w, d, c.bottom);
    f(u, v + d, d, h, side); f(u + d, v + d, w, h, c.front); f(u + d + w, v + d, d, h, side); f(u + d * 2 + w, v + d, w, h, c.back || side);
  }
  BC.makeSkinCanvas = (s) => {
    const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d');
    const shade = (hx, k) => { const c = [1, 3, 5].map((i) => Math.max(0, Math.min(255, parseInt(hx.slice(i, i + 2), 16) + k))); return `rgb(${c})`; };
    // Cabeza
    paintBox(g, 0, 0, 8, 8, 8, { top: s.hair, bottom: shade(s.skin, -20), front: s.skin, side: s.skin, back: s.hair });
    g.fillStyle = s.hair; g.fillRect(8, 8, 8, 2); g.fillRect(0, 8, 8, 2); g.fillRect(16, 8, 8, 2); // flequillo y laterales
    g.fillStyle = '#fff'; g.fillRect(9, 12, 2, 1); g.fillRect(13, 12, 2, 1);
    g.fillStyle = '#2a3a8a'; g.fillRect(10, 12, 1, 1); g.fillRect(13, 12, 1, 1);
    g.fillStyle = shade(s.skin, -50); g.fillRect(11, 15, 2, 1);
    // Torso, brazos, piernas
    paintBox(g, 16, 16, 8, 12, 4, { top: s.shirt, bottom: s.pants, front: s.shirt, side: shade(s.shirt, -15), back: shade(s.shirt, -10) });
    for (const [u, v] of [[40, 16], [32, 48]]) {
      paintBox(g, u, v, 4, 12, 4, { top: s.shirt, bottom: s.skin, front: s.shirt, side: shade(s.shirt, -15) });
      g.fillStyle = s.skin; for (const dx of [4, 8, 12, 16]) g.fillRect(u + dx - (dx === 4 ? 0 : 0), v + 4 + 9, 4, 3);
    }
    for (const [u, v] of [[0, 16], [16, 48]]) {
      paintBox(g, u, v, 4, 12, 4, { top: s.pants, bottom: '#333', front: s.pants, side: shade(s.pants, -15) });
      g.fillStyle = '#3a3a3a'; for (const dx of [4, 8, 12, 16]) g.fillRect(u + dx, v + 4 + 9, 4, 3);
    }
    return cv;
  };

  /* ---------- Modelo 3D ---------- */
  function limbGeo(w, h, d, u, v, pivotTop) {
    const geo = new THREE.BoxGeometry(w / 16, h / 16, d / 16), uv = geo.attributes.uv;
    // caras Three: +x,-x,+y,-y,+z,-z → regiones de la skin
    const R = [[u + d + w, v + d, d, h], [u, v + d, d, h], [u + d, v, w, d], [u + d + w, v, w, d], [u + d, v + d, w, h], [u + 2 * d + w, v + d, w, h]];
    R.forEach(([x, y, ww, hh], f) => {
      const u0 = x / 64, u1 = (x + ww) / 64, v0 = 1 - y / 64, v1 = 1 - (y + hh) / 64;
      uv.setXY(f * 4, u0, v0); uv.setXY(f * 4 + 1, u0, v1); uv.setXY(f * 4 + 2, u1, v0); uv.setXY(f * 4 + 3, u1, v1);
    });
    if (pivotTop) geo.translate(0, -h / 32, 0);
    return geo;
  }

  class CharacterView {
    constructor(ch) {
      this.ch = ch; this.group = new THREE.Group();
      this.mat = new THREE.MeshLambertMaterial({ map: null, side: THREE.FrontSide });
      this.setSkin(ch.skin);
      const mk = (geo, x, y, z) => { const m = new THREE.Mesh(geo, this.mat); m.position.set(x, y, z); this.group.add(m); return m; };
      this.head = mk(limbGeo(8, 8, 8, 0, 0, false), 0, 28 / 16, 0); this.head.geometry.translate(0, 4 / 16, 0); this.head.position.y = 24 / 16;
      this.body = mk(limbGeo(8, 12, 4, 16, 16, false), 0, 18 / 16, 0);
      this.armR = mk(limbGeo(4, 12, 4, 40, 16, true), -6 / 16, 24 / 16, 0); // brazo derecho del personaje (-x)
      this.armL = mk(limbGeo(4, 12, 4, 32, 48, true), 6 / 16, 24 / 16, 0);
      this.legR = mk(limbGeo(4, 12, 4, 0, 16, true), -2 / 16, 12 / 16, 0);
      this.legL = mk(limbGeo(4, 12, 4, 16, 48, true), 2 / 16, 12 / 16, 0);
      this.pivot = new THREE.Group(); this.pivot.add(...this.group.children); this.group.add(this.pivot);
      // marcador de selección
      this.ring = new THREE.Mesh(new THREE.RingGeometry(0.45, 0.55, 24).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.9, depthTest: false }));
      this.ring.position.y = 0.02; this.ring.visible = false; this.group.add(this.ring);
    }
    setSkin(s) {
      let cv;
      if (s.type === 'custom' && s.data) {
        cv = document.createElement('canvas'); cv.width = cv.height = 64;
        const img = new Image(); const tex = new THREE.CanvasTexture(cv);
        img.onload = () => { cv.getContext('2d').drawImage(img, 0, 0, 64, 64); tex.needsUpdate = true; };
        img.src = s.data; this.tex = tex;
      } else this.tex = new THREE.CanvasTexture(BC.makeSkinCanvas(s));
      this.tex.magFilter = THREE.NearestFilter; this.tex.minFilter = THREE.NearestFilter;
      this.mat.map = this.tex; this.mat.transparent = false; this.mat.needsUpdate = true;
    }
    /** Aplica una pose (de charPose) */
    update(p, time) {
      const g = this.group; g.position.set(p.x, p.y, p.z); g.rotation.y = p.yaw;
      // Custom limb overrides take priority over preset anims
      if (p.limbs) {
        const L = p.limbs;
        this.head.rotation.set(L.headX || 0, L.headY || 0, L.headZ || 0);
        this.armL.rotation.set(L.armLX || 0, L.armLY || 0, L.armLZ || 0);
        this.armR.rotation.set(L.armRX || 0, L.armRY || 0, L.armRZ || 0);
        this.legL.rotation.set(L.legLX || 0, L.legLY || 0, L.legLZ || 0);
        this.legR.rotation.set(L.legRX || 0, L.legRY || 0, L.legRZ || 0);
        this.pivot.position.y = 0; this.pivot.rotation.x = 0;
        return;
      }
      let la = 0, aa = 0, lean = 0, armUp = 0, legSpread = 0, bob = 0;
      const sw = Math.sin(p.phase * 4.2);
      if (p.anim === 'walk') { la = sw * 0.75; aa = -sw * 0.65; }
      else if (p.anim === 'run') { la = sw * 1.1; aa = -sw * 1.0; lean = 0.18; bob = Math.abs(sw) * 0.06; }
      else if (p.anim === 'jump') { armUp = 2.6; legSpread = 0.35; lean = -0.05; }
      else if (p.anim === 'wave') armUp = 0;
      else { aa = Math.sin(time * 1.6) * 0.04; }
      this.pivot.position.y = bob; this.pivot.rotation.x = lean;
      this.legR.rotation.x = la + legSpread * -1; this.legL.rotation.x = -la + legSpread;
      this.legR.rotation.z = -legSpread * 0.5; this.legL.rotation.z = legSpread * 0.5;
      this.armR.rotation.x = aa; this.armL.rotation.x = -aa;
      this.armR.rotation.z = 0; this.armL.rotation.z = 0;
      if (p.anim === 'jump') { this.armR.rotation.x = -armUp * 0.5; this.armL.rotation.x = -armUp * 0.5; this.armR.rotation.z = 0.3; this.armL.rotation.z = -0.3; }
      if (p.anim === 'wave') { this.armL.rotation.x = 0; this.armL.rotation.z = -(2.5 + Math.sin(time * 10) * 0.35); }
      if (p.use > 0) this.armR.rotation.x = -p.use * 1.6;
    }
    setSelected(v) { this.ring.visible = v; }
    dispose() { this.tex && this.tex.dispose(); this.mat.dispose(); }
  }
  BC.CharacterView = CharacterView;
})(typeof window !== 'undefined' ? window : globalThis);
