/* ============================================================
 * characters.js — personajes "blocky": datos, poses por keyframes y modelo 3D.
 * Skins en formato estándar 64x64 (se pueden subir PNG propios).
 * ============================================================ */
(function (root) {
  const BC = (root.BC = root.BC || {});

  /** Velocidades por defecto (bloques/s). Cada personaje puede cambiarlas en ch.gait */
  BC.SPEED = { walk: 4.3, run: 8, jump: 3.5, wave: 0, idle: 0 };
  BC.ANIMS = ['walk', 'run', 'jump', 'idle', 'wave'];
  /** Parámetros de marcha personalizables (por personaje; cada keyframe puede sobreescribir amp/stride/lean/jumpH/ease) */
  BC.GAIT = { walkSpeed: 4.3, runSpeed: 8, jumpSpeed: 3.5, stride: 4.2, walkAmp: 0.75, runAmp: 1.1, armSwing: 0.87, lean: 0.18, bob: 0.06, jumpH: 1.0, turn: 0.2 };
  BC.BONES = ['head', 'body', 'armL', 'armR', 'legL', 'legR'];
  BC.EASES = ['linear', 'in', 'out', 'inout'];
  BC.INTERPS = ['linear', 'smooth', 'step'];
  const easeFn = { linear: (u) => u, in: (u) => u * u, out: (u) => 1 - (1 - u) * (1 - u), inout: (u) => u * u * (3 - 2 * u) };
  BC.gaitOf = (ch) => Object.assign({}, BC.GAIT, ch.gait || {});
  /** Velocidad (b/s) de un tipo de movimiento para un personaje */
  BC.speedOf = (ch, anim) => { const g = BC.gaitOf(ch); return anim === 'walk' ? g.walkSpeed : anim === 'run' ? g.runSpeed : anim === 'jump' ? g.jumpSpeed : 0; };
  /** Evalúa una pista de hueso [{t,rx,ry,rz,interp}] → [rx,ry,rz] en grados (o null si vacía) */
  BC.evalTrack = (tr, t) => {
    if (!tr || !tr.length) return null;
    if (t <= tr[0].t) return [tr[0].rx || 0, tr[0].ry || 0, tr[0].rz || 0];
    const L = tr[tr.length - 1]; if (t >= L.t) return [L.rx || 0, L.ry || 0, L.rz || 0];
    let i = 0; while (tr[i + 1].t <= t) i++;
    const a = tr[i], b = tr[i + 1]; let u = (t - a.t) / (b.t - a.t);
    if (a.interp === 'step') u = 0; else if (a.interp === 'smooth') u = u * u * (3 - 2 * u);
    return ['rx', 'ry', 'rz'].map((f) => (a[f] || 0) + ((b[f] || 0) - (a[f] || 0)) * u);
  };
  const lerpAng = (a, b, u) => { let d = ((b - a + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI; return a + d * u; };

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
      kfs: [{ t: 0, x, y, z, anim: 'idle' }], gait: {}, bones: {},
    };
  };

  /* ---------- Pose a partir de keyframes ----------
   * El keyframe i define cómo se llega a su posición desde el i-1 (anim del tramo).
   * kf.p = { amp, stride, lean, jumpH, ease } sobreescribe la marcha del personaje en ese tramo.
   * Devuelve { x,y,z,yaw, anim, phase, speed, use, jt, g (marcha efectiva), bones {hueso:[rx,ry,rz] rad} } */
  BC.charPose = (ch, ts, events) => {
    const k = ch.kfs, n = k.length, G = BC.gaitOf(ch);
    const out = { x: k[0].x, y: k[0].y, z: k[0].z, yaw: ch.yaw0 || 0, anim: 'idle', phase: 0, speed: 0, use: 0, jt: 0, g: G, bones: null };
    let yaw = out.yaw, dist = 0;
    for (let i = 1; i < n; i++) {
      const a = k[i - 1], b = k[i], P = b.p || {};
      const dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz);
      const prevYaw = yaw;
      let target = yaw;
      if (len > 0.01) target = Math.atan2(dx, dz); else if (b.face != null) target = b.face * Math.PI / 180;
      const eff = Object.assign({}, G); for (const f of ['stride', 'lean', 'jumpH']) if (P[f] != null) eff[f] = P[f];
      const ampKey = b.anim === 'run' ? 'runAmp' : 'walkAmp'; if (P.amp != null) eff[ampKey] = P.amp;
      const ease = easeFn[P.ease] || easeFn.linear;
      const walky = b.anim === 'walk' || b.anim === 'run';
      if (ts >= b.t) { if (walky) dist += len * eff.stride / G.stride; out.x = b.x; out.y = b.y; out.z = b.z; yaw = target; continue; }
      if (ts > a.t) {
        const u0 = (ts - a.t) / Math.max(1e-6, b.t - a.t), u = ease(u0);
        out.x = a.x + dx * u; out.z = a.z + dz * u; out.y = a.y + (b.y - a.y) * u; out.g = eff;
        yaw = lerpAng(prevYaw, target, easeFn.inout(BC.clamp((ts - a.t) / Math.max(0.01, G.turn), 0, 1)));
        if (len > 0.01) {
          if (b.anim === 'jump') { out.anim = 'jump'; out.y += Math.sin(u0 * Math.PI) * eff.jumpH; out.jt = u0; }
          else { out.anim = b.anim === 'run' ? 'run' : 'walk'; dist += len * u * eff.stride / G.stride; out.speed = len / Math.max(1e-6, b.t - a.t); }
        } else if (b.anim === 'wave') out.anim = 'wave';
        else if (b.anim === 'jump') { out.anim = 'jump'; out.y += Math.sin(u0 * Math.PI) * eff.jumpH; out.jt = u0; }
      } else { out.x = a.x; out.y = a.y; out.z = a.z; }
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
    if (ch.bones) for (const b of BC.BONES) {
      const v = BC.evalTrack(ch.bones[b], ts);
      if (v) (out.bones = out.bones || {})[b] = v.map((d) => d * Math.PI / 180);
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
      const mk = (parent, geo, x, y, z) => { const m = new THREE.Mesh(geo, this.mat); m.position.set(x, y, z); parent.add(m); return m; };
      this.pivot = new THREE.Group(); this.group.add(this.pivot);
      // Piernas cuelgan de la cadera (y=12px); el torso rota alrededor de la cadera y lleva cabeza y brazos
      this.legR = mk(this.pivot, limbGeo(4, 12, 4, 0, 16, true), -2 / 16, 12 / 16, 0);
      this.legL = mk(this.pivot, limbGeo(4, 12, 4, 16, 48, true), 2 / 16, 12 / 16, 0);
      this.torso = new THREE.Group(); this.torso.position.set(0, 12 / 16, 0); this.pivot.add(this.torso);
      this.body = mk(this.torso, limbGeo(8, 12, 4, 16, 16, false), 0, 6 / 16, 0);
      this.head = mk(this.torso, limbGeo(8, 8, 8, 0, 0, false), 0, 12 / 16, 0); this.head.geometry.translate(0, 4 / 16, 0);
      this.armR = mk(this.torso, limbGeo(4, 12, 4, 40, 16, true), -6 / 16, 12 / 16, 0); // brazo derecho del personaje (-x)
      this.armL = mk(this.torso, limbGeo(4, 12, 4, 32, 48, true), 6 / 16, 12 / 16, 0);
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
    /** Aplica una pose (de charPose): marcha procedural con los parámetros de ch.gait + huesos animados (aditivos) */
    update(p, time) {
      const g = this.group, G = p.g || BC.GAIT; g.position.set(p.x, p.y, p.z); g.rotation.y = p.yaw;
      let la = 0, aa = 0, lean = 0, bob = 0, spread = 0;
      const sw = Math.sin(p.phase * G.stride);
      if (p.anim === 'walk') { la = sw * G.walkAmp; aa = -la * G.armSwing; }
      else if (p.anim === 'run') { la = sw * G.runAmp; aa = -la * G.armSwing; lean = G.lean; bob = Math.abs(sw) * G.bob; }
      else if (p.anim === 'jump') { spread = 0.35; lean = -0.05; }
      else if (p.anim !== 'wave') aa = Math.sin(time * 1.6) * 0.04;
      this.pivot.position.y = bob; this.torso.rotation.set(lean, 0, 0);
      this.head.rotation.set(0, 0, 0);
      this.legR.rotation.set(la - spread, 0, -spread * 0.5); this.legL.rotation.set(-la + spread, 0, spread * 0.5);
      this.armR.rotation.set(aa, 0, 0); this.armL.rotation.set(-aa, 0, 0);
      if (p.anim === 'jump') { this.armR.rotation.set(-1.3, 0, 0.3); this.armL.rotation.set(-1.3, 0, -0.3); }
      if (p.anim === 'wave') this.armL.rotation.set(0, 0, -(2.5 + Math.sin(time * 10) * 0.35));
      if (p.use > 0) this.armR.rotation.x = -p.use * 1.6;
      if (p.bones) for (const b of BC.BONES) { const v = p.bones[b]; if (!v) continue; const o = b === 'body' ? this.torso : this[b]; o.rotation.x += v[0]; o.rotation.y += v[1]; o.rotation.z += v[2]; }
    }
    setSelected(v) { this.ring.visible = v; }
    dispose() { this.tex && this.tex.dispose(); this.mat.dispose(); }
  }
  BC.CharacterView = CharacterView;
})(typeof window !== 'undefined' ? window : globalThis);
