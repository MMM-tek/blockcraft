/* ============================================================
 * view.js — render 3D (Three.js), cámara libre, picking por rayo en la rejilla
 * ============================================================ */
(function (root) {
  const BC = (root.BC = root.BC || {});
  const { DV, key } = BC;
  const B = BC.BLOCKS;

  /* ---------- Picking: recorrido DDA de la rejilla + cajas AABB por bloque ---------- */
  function hitBox(o, d, cx, cy, cz, b) {
    let tmin = -Infinity, tmax = Infinity, axis = 0;
    const c = [cx, cy, cz];
    for (let a = 0; a < 3; a++) {
      const lo = c[a] + b[a], hi = c[a] + b[a + 3];
      if (Math.abs(d[a]) < 1e-9) { if (o[a] < lo || o[a] > hi) return null; continue; }
      let t1 = (lo - o[a]) / d[a], t2 = (hi - o[a]) / d[a];
      if (t1 > t2) { const s = t1; t1 = t2; t2 = s; }
      if (t1 > tmin) { tmin = t1; axis = a; }
      if (t2 < tmax) tmax = t2;
    }
    if (tmax < 0 || tmin > tmax || tmin < 0) return null;
    return { t: tmin, face: axis * 2 + (d[axis] > 0 ? 1 : 0) };
  }
  /** Rayo contra el mundo. Devuelve {x,y,z,face,t,cell} (face = índice de la normal) o null */
  BC.raycast = (world, o, d, maxDist = 80) => {
    let x = Math.floor(o[0]), y = Math.floor(o[1]), z = Math.floor(o[2]);
    const st = d.map((v) => (v > 0 ? 1 : -1));
    const td = d.map((v) => (Math.abs(v) < 1e-9 ? Infinity : Math.abs(1 / v)));
    const p = [x, y, z];
    const tm = [0, 1, 2].map((a) => (td[a] === Infinity ? Infinity : (st[a] > 0 ? p[a] + 1 - o[a] : o[a] - p[a]) * td[a]));
    for (let i = 0; i < 400; i++) {
      const c = world.get(x, y, z);
      if (c) {
        const src = c.type === 'door_top' ? world.get(x, y - 1, z) || c : c;
        const h = hitBox(o, d, x, y, z, BC.cellBox(src));
        if (h) return { x, y, z, face: h.face, t: h.t, cell: c };
      }
      const a = tm[0] < tm[1] ? (tm[0] < tm[2] ? 0 : 2) : (tm[1] < tm[2] ? 1 : 2);
      if (tm[a] > maxDist) break;
      p[a] += st[a]; tm[a] += td[a]; x = p[0]; y = p[1]; z = p[2];
    }
    return null;
  };

  /* ---------- Vista ---------- */
  class View {
    constructor(canvas, world, sim) {
      this.canvas = canvas; this.world = world; this.sim = sim;
      this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
      this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
      this.scene = new THREE.Scene();
      this.scene.background = new THREE.Color(0x8cc2ee);
      this.scene.fog = new THREE.Fog(0x8cc2ee, 60, 140);
      this.camera = new THREE.PerspectiveCamera(70, 1, 0.05, 300);
      this.scene.add(new THREE.HemisphereLight(0xffffff, 0x6d6a78, 0.85));
      const sun = new THREE.DirectionalLight(0xffffff, 0.55); sun.position.set(0.6, 1, 0.35); this.scene.add(sun);

      this.atlas = BC.makeAtlas();
      const map = this.atlas.texture;
      this.mat = {
        lambert: new THREE.MeshLambertMaterial({ map }),
        basic: new THREE.MeshBasicMaterial({ map }),
        glass: new THREE.MeshLambertMaterial({ map, transparent: true, alphaTest: 0.02, depthWrite: false }),
        cutout: new THREE.MeshLambertMaterial({ map, alphaTest: 0.5, side: THREE.DoubleSide }),
        cutoutBasic: new THREE.MeshBasicMaterial({ map, alphaTest: 0.5, side: THREE.DoubleSide }),
      };
      this.colMats = new Map(); this.geoCache = new Map();
      this.rootGroup = new THREE.Group(); this.scene.add(this.rootGroup);
      this.cubeMeshes = []; this.cubeKeys = new Set(); this.special = new Map(); this.heads = new Map();
      this.charViews = new Map(); this.showSignals = false; this.sprites = {};

      // Rejilla guía a la altura del suelo
      this.grid = new THREE.GridHelper(Math.max(world.w, world.d), Math.max(world.w, world.d), 0x000000, 0x000000);
      this.grid.material.opacity = 0.22; this.grid.material.transparent = true;
      this.grid.position.set(world.w / 2, 1.004, world.d / 2); this.scene.add(this.grid);

      // Resaltado y fantasma
      const edge = new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1));
      this.hover = new THREE.LineSegments(edge, new THREE.LineBasicMaterial({ color: 0xffffff })); this.hover.visible = false; this.scene.add(this.hover);
      this.ghost = new THREE.Mesh(new THREE.BoxGeometry(1.002, 1.002, 1.002), new THREE.MeshBasicMaterial({ color: 0x55ff77, transparent: true, opacity: 0.35, depthWrite: false }));
      this.ghost.visible = false; this.scene.add(this.ghost);
      this.marker = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.5, 8).rotateX(Math.PI), new THREE.MeshBasicMaterial({ color: 0xffd23f }));
      this.marker.visible = false; this.scene.add(this.marker);

      // Cámara libre
      this.cam = { yaw: 0.69, pitch: -0.55, speed: 8 };
      this.camera.position.set(30, 11, 32);
      this.keys = new Set();
      this.bindInput();
      this.resize();
    }

    /* ---------- Entrada de cámara: botón derecho + WASD ---------- */
    bindInput() {
      const cv = this.canvas; let drag = false;
      cv.addEventListener('contextmenu', (e) => e.preventDefault());
      cv.addEventListener('pointerdown', (e) => { if (e.button === 2 || e.button === 1) { drag = true; cv.setPointerCapture(e.pointerId); cv.classList.add('looking'); } });
      cv.addEventListener('pointerup', (e) => { if (drag) { drag = false; cv.classList.remove('looking'); } });
      cv.addEventListener('pointermove', (e) => {
        if (!drag) return;
        this.cam.yaw -= e.movementX * 0.0035;
        this.cam.pitch = BC.clamp(this.cam.pitch - e.movementY * 0.0035, -1.55, 1.55);
      });
      cv.addEventListener('wheel', (e) => {
        e.preventDefault();
        this.cam.speed = BC.clamp(this.cam.speed * (e.deltaY < 0 ? 1.15 : 1 / 1.15), 1, 60);
        if (this.onSpeed) this.onSpeed(this.cam.speed);
      }, { passive: false });
      const typing = (e) => /INPUT|SELECT|TEXTAREA/.test((e.target.tagName || ''));
      addEventListener('keydown', (e) => { if (!typing(e)) this.keys.add(e.code); });
      addEventListener('keyup', (e) => this.keys.delete(e.code));
      addEventListener('blur', () => this.keys.clear());
      new ResizeObserver(() => this.resize()).observe(cv.parentElement);
    }
    lookDir() {
      const { yaw, pitch } = this.cam, cp = Math.cos(pitch);
      return [-Math.sin(yaw) * cp, Math.sin(pitch), -Math.cos(yaw) * cp];
    }
    /** Mueve la cámara según las teclas pulsadas */
    frame(dt) {
      const k = this.keys, c = this.cam, f = this.lookDir();
      const r = [Math.cos(c.yaw), 0, -Math.sin(c.yaw)], mv = [0, 0, 0];
      const add = (v, s) => { for (let i = 0; i < 3; i++) mv[i] += v[i] * s; };
      if (k.has('KeyW')) add(f, 1); if (k.has('KeyS')) add(f, -1);
      if (k.has('KeyD')) add(r, 1); if (k.has('KeyA')) add(r, -1);
      if (k.has('KeyE')) mv[1] += 1; if (k.has('KeyQ') || k.has('ControlLeft')) mv[1] -= 1;
      const sp = c.speed * dt * (k.has('ShiftLeft') ? 2.5 : 1), p = this.camera.position;
      p.x += mv[0] * sp; p.y += mv[1] * sp; p.z += mv[2] * sp;
      this.camera.rotation.set(c.pitch, c.yaw, 0, 'YXZ');
    }
    resize() {
      const p = this.canvas.parentElement, w = Math.max(2, p.clientWidth), h = Math.max(2, p.clientHeight);
      this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    }
    /** Rayo de la cámara a través de un punto del canvas */
    rayFromMouse(e) {
      const r = this.canvas.getBoundingClientRect();
      const v = new THREE.Vector3(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1, 0.5);
      v.unproject(this.camera); const o = this.camera.position;
      v.sub(o).normalize();
      return { o: [o.x, o.y, o.z], d: [v.x, v.y, v.z] };
    }
    pick(e) { const r = this.rayFromMouse(e); return BC.raycast(this.world, r.o, r.d); }

    /* ---------- Materiales y geometrías compartidas ---------- */
    colMat(hex, basic = true) {
      const k = hex + (basic ? 'b' : 'l');
      if (!this.colMats.has(k)) this.colMats.set(k, basic ? new THREE.MeshBasicMaterial({ color: hex }) : new THREE.MeshLambertMaterial({ color: hex }));
      return this.colMats.get(k);
    }
    /** Polvo: textura blanca teñida según la señal (oscuro 0 → rojo vivo 15) */
    dustMat(l) {
      const k = 'dust' + l;
      if (!this.colMats.has(k)) {
        const c = new THREE.Color(0x4a0606).lerp(new THREE.Color(0xff2a14), Math.pow(l / 15, 0.8));
        this.colMats.set(k, new THREE.MeshBasicMaterial({ map: this.atlas.texture, color: c, alphaTest: 0.1, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
      }
      return this.colMats.get(k);
    }
    rectGeo(tile, w, h, d, rects) {
      const k = `r:${tile}:${w},${h},${d}:${rects.join(';')}`;
      if (!this.geoCache.has(k)) this.geoCache.set(k, BC.rectBox(this.atlas, tile, w, h, d, rects));
      return this.geoCache.get(k);
    }
    flatGeo(tile, w, d, f0, f1) {
      const k = `f:${tile}:${w},${d},${f0},${f1}`;
      if (!this.geoCache.has(k)) this.geoCache.set(k, BC.flatPlane(this.atlas, tile, w, d, f0, f1));
      return this.geoCache.get(k);
    }
    boxGeo(w, h, d, tile) {
      const k = `${w},${h},${d},${tile || ''}`;
      if (!this.geoCache.has(k)) this.geoCache.set(k, tile ? BC.tileBox(this.atlas, tile, w, h, d) : new THREE.BoxGeometry(w, h, d));
      return this.geoCache.get(k);
    }
    /** Cubo con un azulejo distinto por cara (índices 0..5) */
    cubeGeo(tiles) {
      const k = 'cube:' + tiles.join(',');
      if (!this.geoCache.has(k)) {
        const g = new THREE.BoxGeometry(1, 1, 1), uv = g.attributes.uv;
        tiles.forEach((t, f) => {
          const [u0, v0, u1, v1] = this.atlas.uv(t);
          uv.setXY(f * 4, u0, v1); uv.setXY(f * 4 + 1, u0, v0); uv.setXY(f * 4 + 2, u1, v1); uv.setXY(f * 4 + 3, u1, v0);
        });
        this.geoCache.set(k, g);
      }
      return this.geoCache.get(k);
    }
    /** Añade una caja a un grupo (centro en coordenadas locales) */
    add(g, w, h, d, mat, cx, cy, cz, tile) {
      const m = new THREE.Mesh(this.boxGeo(w, h, d, tile), mat); m.position.set(cx, cy, cz); g.add(m); return m;
    }

    /* ---------- Sincronización mundo → escena ---------- */
    syncWorld() {
      const w = this.world; let keys;
      if (w.allDirty) {
        this.special.forEach((g) => this.rootGroup.remove(g)); this.special.clear(); this.heads.clear();
        this.cubesDirty = true; this.cubeKeys.clear(); keys = Array.from(w.cells.keys()); w.allDirty = false;
      } else if (w.changed.size) keys = Array.from(w.changed); else keys = [];
      w.changed.clear();
      for (const k of keys) {
        const c = w.getK(k), kind = c && B[c.type].kind, isCube = kind === 'cube' || kind === 'lamp';
        if (isCube || this.cubeKeys.has(k)) this.cubesDirty = true;
        if (isCube) this.cubeKeys.add(k); else this.cubeKeys.delete(k);
        const old = this.special.get(k);
        if (old) { this.rootGroup.remove(old); this.special.delete(k); this.heads.delete(k); }
        if (c && !isCube && kind !== 'door_top') {
          const [x, y, z] = BC.unkey(k), g = this.buildSpecial(c, x, y, z, k);
          if (g) { this.rootGroup.add(g); this.special.set(k, g); }
        }
      }
      if (this.cubesDirty) { this.rebuildCubes(); this.cubesDirty = false; }
    }
    rebuildCubes() {
      for (const m of this.cubeMeshes) { this.rootGroup.remove(m); m.dispose(); }
      this.cubeMeshes = [];
      const groups = new Map();
      this.world.cells.forEach((c, k) => {
        const d = B[c.type];
        if (d.kind !== 'cube' && d.kind !== 'lamp') return;
        const rk = d.kind === 'lamp' ? (c.on ? 'lamp_on' : 'lamp_off') : c.type;
        if (!groups.has(rk)) groups.set(rk, []);
        groups.get(rk).push(k);
      });
      const m4 = new THREE.Matrix4();
      groups.forEach((list, rk) => {
        const d = B[rk];
        const tiles = d ? [0, 1, 2, 3, 4, 5].map((f) => BC.faceTile(d, f)) : Array(6).fill(rk);
        const mat = rk === 'lamp_on' || (d && d.fullbright) ? this.mat.basic : d && d.transparent ? this.mat.glass : this.mat.lambert;
        const mesh = new THREE.InstancedMesh(this.cubeGeo(tiles), mat, list.length);
        list.forEach((k, i) => { const [x, y, z] = BC.unkey(k); m4.makeTranslation(x + 0.5, y + 0.5, z + 0.5); mesh.setMatrixAt(i, m4); });
        mesh.frustumCulled = false; this.rootGroup.add(mesh); this.cubeMeshes.push(mesh);
      });
    }

    /* ---------- Modelos de bloques especiales ---------- */
    /** Antorcha: caja de 2 px con la zona del palo del PNG (filas 6-15); hpx = altura en px */
    torch(g, lit, x, y, z, hpx = 10) {
      const t = new THREE.Group(); t.position.set(x, y, z);
      const r = [7, 6, 2, 10], geo = this.rectGeo(lit ? 'redstone_torch_on' : 'redstone_torch_off', 2 / 16, hpx / 16, 2 / 16, [r, r, [7, 6, 2, 2], [7, 14, 2, 2], r, r]);
      const m = new THREE.Mesh(geo, lit ? this.mat.cutoutBasic : this.mat.cutout); m.position.y = hpx / 32; t.add(m);
      g.add(t); return t;
    }
    numSprite(n) {
      if (!this.sprites[n]) {
        const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d');
        g.font = 'bold 24px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.lineWidth = 5; g.strokeStyle = '#000'; g.strokeText(n, 16, 17); g.fillStyle = '#fff'; g.fillText(n, 16, 17);
        this.sprites[n] = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false, transparent: true });
      }
      return this.sprites[n];
    }
    orientFrame(att) {
      const h = new THREE.Group(), a = DV[att], up = new THREE.Vector3(0, 1, 0);
      h.quaternion.setFromUnitVectors(up, new THREE.Vector3(-a[0], -a[1], -a[2])); return h;
    }
    buildSpecial(c, x, y, z, k) {
      const d = B[c.type], g = new THREE.Group(); g.position.set(x, y, z);
      const stone = this.mat.lambert;
      switch (d.kind) {
        case 'dust': {
          const m = this.dustMat(c.lvl || 0), mask = c.m || 0, Y = 0.015;
          const dirs = BC.HORIZ.filter((h) => mask & (1 << h));
          const put = (geo, px, py, pz, ry) => { const q = new THREE.Mesh(geo, m); q.position.set(px, py, pz); q.rotation.y = ry || 0; g.add(q); return q; };
          if (!dirs.length) put(this.flatGeo('dust_cross', 1, 1, 0, 1), 0.5, Y, 0.5);
          else if (dirs.length === 1) put(this.flatGeo('dust_line', 1, 1, 0, 1), 0.5, Y, 0.5, dirs[0] > 3 || dirs[0] === 5 ? Math.PI / 2 : 0); // línea recta
          else {
            const ROT = { 0: 0, 1: Math.PI, 4: -Math.PI / 2, 5: Math.PI / 2 }; // medio tramo hacia cada lado conectado
            for (const h of dirs) {
              const arm = new THREE.Group(); arm.position.set(0.5, Y, 0.5); arm.rotation.y = ROT[h]; g.add(arm);
              const q = new THREE.Mesh(this.flatGeo('dust_line', 0.5, 1, 0.5, 1), m); q.position.x = 0.25; arm.add(q);
            }
          }
          for (const h of dirs) { // escalón hacia arriba: tramo vertical pegado al bloque vecino
            const v = DV[h], n = this.world.get(x + v[0], y + 1, z + v[2]);
            if (n && B[n.type].kind === 'dust' && this.world.isConductor(x + v[0], y, z + v[2])) {
              const geo = this.geoCache.get('vline') || this.geoCache.set('vline', (() => { const q = BC.flatPlane(this.atlas, 'dust_line', 1, 1, 0, 1); q.rotateX(Math.PI / 2); q.rotateZ(Math.PI / 2); return q; })()).get('vline');
              put(geo, 0.5 + v[0] * 0.495, 0.5, 0.5 + v[2] * 0.495, v[0] ? Math.PI / 2 : 0);
            }
          }
          if (this.showSignals) { const s = new THREE.Sprite(this.numSprite(c.lvl || 0)); s.scale.set(0.45, 0.45, 1); s.position.set(0.5, 0.5, 0.5); g.add(s); }
          break;
        }
        case 'torch': {
          const att = c.att == null ? 3 : c.att, a = DV[att];
          const holder = new THREE.Group();
          if (att === 3) holder.position.set(0.5, 0, 0.5);
          else {
            holder.position.set(0.5 - a[0] * 0.28, 0.14, 0.5 - a[2] * 0.28);
            holder.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(-a[0] * 0.45, 1, -a[2] * 0.45).normalize());
          }
          this.torch(holder, c.on, 0, 0, 0); g.add(holder); break;
        }
        case 'lever': {
          const f = this.orientFrame(c.att == null ? 3 : c.att); f.position.set(0.5, 0.5, 0.5);
          this.add(f, 0.5, 0.1875, 0.3125, this.mat.lambert, 0, -0.5 + 0.09375, 0, 'cobble'); // base de roca
          const piv = new THREE.Group(); piv.position.set(0, -0.36, 0); piv.rotation.z = c.on ? -0.7 : 0.7; f.add(piv);
          const r = [7, 6, 2, 10], hm = new THREE.Mesh(this.rectGeo('lever', 0.125, 0.625, 0.125, [r, r, [7, 6, 2, 2], r, r, r]), this.mat.cutout);
          hm.position.y = 0.3125; piv.add(hm); g.add(f); break;
        }
        case 'button': {
          const f = this.orientFrame(c.att == null ? 3 : c.att); f.position.set(0.5, 0.5, 0.5);
          const h = c.on ? 0.0625 : 0.125;
          this.add(f, 0.375, h, 0.25, stone, 0, -0.5 + h / 2, 0, 'stone'); g.add(f); break;
        }
        case 'plate': {
          const h = c.on ? 0.03 : 0.0625;
          this.add(g, 0.875, h, 0.875, stone, 0.5, h / 2, 0.5, 'stone'); break;
        }
        case 'repeater': case 'comparator': {
          const f = new THREE.Group(); f.position.set(0.5, 0, 0.5);
          const v = DV[c.face]; f.rotation.y = Math.atan2(-v[0], -v[2]);
          const tile = d.kind === 'repeater' ? (c.on ? 'repeater_on' : 'repeater_off') : (c.lvl > 0 ? 'comparator_on' : 'comparator_off');
          const edge = [0, 0, 16, 2], base = new THREE.Mesh(this.rectGeo(tile, 1, 0.125, 1, [edge, edge, null, null, edge, edge]), this.mat.lambert);
          base.position.y = 0.0625; f.add(base);
          if (d.kind === 'repeater') {
            this.torch(f, c.on, 0, 0.12, -0.3, 6);
            this.torch(f, true, 0, 0.12, -0.05 + c.delay * 0.12, 6);
          } else {
            this.torch(f, c.lvl > 0, 0, 0.12, -0.32, 6);
            this.torch(f, c.mode === 1, -0.22, 0.12, 0.18, 6); this.torch(f, c.mode === 1, 0.22, 0.12, 0.18, 6);
          }
          g.add(f); break;
        }
        case 'piston': {
          const sticky = !!d.sticky, side = 'piston_side';
          const geo = this.cubeGeo([side, side, c.ext ? 'piston_bottom' : (sticky ? 'piston_top_sticky' : 'piston_top'), 'piston_bottom', side, side]);
          const m = new THREE.Mesh(geo, this.mat.lambert);
          const h = new THREE.Group(); h.position.set(0.5, 0.5, 0.5);
          h.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...DV[c.face]));
          h.add(m); g.add(h); break;
        }
        case 'head': {
          const h = new THREE.Group();
          h.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...DV[c.face]));
          const geo = this.cubeGeo([ 'piston_side', 'piston_side', c.sticky ? 'piston_top_sticky' : 'piston_top', 'piston_bottom', 'piston_side', 'piston_side']);
          const plate = new THREE.Mesh(geo, this.mat.lambert); plate.scale.set(1, 0.25, 1); plate.position.set(0, 0.375, 0); h.add(plate);
          this.add(h, 0.25, 0.75, 0.25, this.mat.lambert, 0, -0.125, 0, 'planks');
          g.position.set(0, 0, 0); this.heads.set(k, { h, c, x, y, z }); g.add(h);
          h.position.set(x + 0.5, y + 0.5, z + 0.5); break;
        }
        case 'door': {
          const box = BC.cellBox(c), s = [box[3] - box[0], box[4] - box[1], box[5] - box[2]], ctr = [box[0] + s[0] / 2, box[1] + s[1] / 2, box[2] + s[2] / 2];
          for (let i = 0; i < 2; i++) this.add(g, s[0], s[1], s[2], this.mat.cutout, ctr[0], ctr[1] + i, ctr[2], i ? 'door_upper' : 'door');
          break;
        }
        case 'trapdoor': {
          const box = BC.cellBox(c), s = [box[3] - box[0], box[4] - box[1], box[5] - box[2]];
          this.add(g, s[0], s[1], s[2], this.mat.cutout, box[0] + s[0] / 2, box[1] + s[1] / 2, box[2] + s[2] / 2, 'trapdoor'); break;
        }
        default: return null;
      }
      return g;
    }

    /* ---------- Fantasma / resaltado ---------- */
    setHover(hit) {
      if (!hit) { this.hover.visible = false; return; }
      const src = hit.cell.type === 'door_top' ? this.world.get(hit.x, hit.y - 1, hit.z) || hit.cell : hit.cell;
      const b = BC.cellBox(src);
      this.hover.visible = true;
      this.hover.scale.set(b[3] - b[0] + 0.01, b[4] - b[1] + 0.01, b[5] - b[2] + 0.01);
      this.hover.position.set(hit.x + (b[0] + b[3]) / 2, hit.y + (b[1] + b[4]) / 2, hit.z + (b[2] + b[5]) / 2);
    }
    setGhost(x, y, z, ok) {
      if (x == null) { this.ghost.visible = false; return; }
      this.ghost.visible = true; this.ghost.position.set(x + 0.5, y + 0.5, z + 0.5);
      this.ghost.material.color.setHex(ok ? 0x55ff77 : 0xff5555);
    }
    setMarker(p) { if (!p) { this.marker.visible = false; return; } this.marker.visible = true; this.marker.position.set(p[0], p[1] + 0.35, p[2]); }

    /* ---------- Personajes ---------- */
    syncCharacters(chars, selectedId) {
      const ids = new Set(chars.map((c) => c.id));
      this.charViews.forEach((v, id) => { if (!ids.has(id)) { this.scene.remove(v.group); v.dispose(); this.charViews.delete(id); } });
      for (const ch of chars) {
        let v = this.charViews.get(ch.id);
        if (!v) { v = new BC.CharacterView(ch); this.scene.add(v.group); this.charViews.set(ch.id, v); }
        v.ch = ch; v.setSelected(ch.id === selectedId);
      }
    }
    refreshSkin(ch) { const v = this.charViews.get(ch.id); if (v) v.setSkin(ch.skin); }

    /** Dibuja un fotograma. `tick` es fraccionario (para animar pistones) */
    render(tick) {
      this.heads.forEach((o) => {
        const base = this.world.get(o.x - DV[o.c.face][0], o.y - DV[o.c.face][1], o.z - DV[o.c.face][2]);
        const p = base ? BC.clamp((tick - base.at) / 2, 0, 1) : 1, v = DV[o.c.face];
        o.h.position.set(o.x + 0.5 + v[0] * (p - 1), o.y + 0.5 + v[1] * (p - 1), o.z + 0.5 + v[2] * (p - 1));
      });
      this.grid.visible = this.showGrid !== false;
      this.renderer.render(this.scene, this.camera);
    }
  }
  BC.View = View;
})(typeof window !== 'undefined' ? window : globalThis);
