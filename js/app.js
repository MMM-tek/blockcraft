/* ============================================================
 * app.js — núcleo de la aplicación (estado, timeline, simulación, proyecto)
 *
 * Modelo de tiempo:
 *  - mode 'edit'     : t=0. El mundo es editable y (si "en vivo") el redstone corre en tiempo real.
 *  - mode 'timeline' : se tomó una instantánea del estado inicial (snap) y se simula tick a tick.
 *    Retroceder = restaurar la instantánea y re-simular. Los clics/ediciones grabados (REC)
 *    se guardan como eventos {t, k:'use'|'set'} y se reaplican siempre igual → determinista.
 * 1 tick = 1/20 s. Los personajes se evalúan como función pura del tiempo.
 * ============================================================ */
(function (root) {
  const BC = (root.BC = root.BC || {});
  const { key, unkey } = BC;

  const App = (BC.App = {
    tr: (k) => BC.i18n.t(k),
    get lang() { return BC.i18n.lang; },
    world: null, sim: null, view: null, timeline: null,
    chars: [], nextId: 1, selChar: null, selBone: 'armR', selEvent: null, poseRev: 0,
    events: [], probes: [], probeData: new Map(), activity: [],
    duration: 30, mode: 'edit', playing: false, tick: 0, snap: null, evApplied: -1,
    speed: 1, loop: false, rec: false, live: true, acc: 0, freeze: false,
    onPlaybackEnd: null,

    /** Compatibilidad: keyframe de movimiento seleccionado (la selección real vive en el timeline) */
    get selKf() { const t = this.timeline, o = t && t.single(), L = o && t.locate(o); return L && L.bone === 'move' ? { ch: L.ch.id, i: L.i } : null; },
    set selKf(v) { const t = this.timeline; if (!t) return; if (v) t.sel = new Set([this.char(v.ch).kfs[v.i]]); else t.sel.clear(); },
    /** Tras crear/mover/borrar keyframes */
    keysChanged() {
      this.poseRev++; const e = BC.chars_end(this.chars); this.ensureDuration(e);
      this.resim(); this.refreshKf(); this.tlDirty = true;
    },

    get durTicks() { return Math.round(this.duration * 20); },
    /** Tiempo mostrado/animado en segundos (con parte fraccionaria mientras se reproduce) */
    nowSec() { return (this.mode === 'timeline' ? this.tick + (this.playing ? this.acc : 0) : 0) / 20; },

    /* ---------- Entidades y eventos ---------- */
    /** Celdas donde hay personajes (para placas de presión) en un tick dado */
    entityKeys(tick) {
      const s = new Set();
      for (const ch of this.chars) {
        const p = BC.charPose(ch, tick / 20, this.events);
        s.add(key(Math.floor(p.x), Math.floor(p.y + 0.001), Math.floor(p.z)));
      }
      return s;
    },
    applyEvent(e) {
      const w = this.world;
      if (e.k === 'use') this.sim.use(e.x, e.y, e.z);
      else if (e.k === 'set') {
        w.remove(e.x, e.y, e.z);
        if (e.b) w.place(e.b, e.x, e.y, e.z, e.o || {});
        this.sim.settle();
      }
    },
    /** Aplica (una sola vez) los eventos que ocurren en el tick t */
    applyEventsAt(t) {
      if (this.evApplied === t) return;
      this.evApplied = t;
      for (const e of this.events) if (e.t === t) this.applyEvent(e);
    },
    addEvent(e) {
      e.t = this.tick; this.events.push(e); this.events.sort((a, b) => a.t - b.t);
      this.evApplied = this.tick; // ya aplicado en vivo
      this.tlDirty = true;
    },

    /* ---------- Registro de señales para el timeline ---------- */
    clearData() { this.activity = []; this.probeData.forEach((v, k) => this.probeData.set(k, [])); },
    record(t) {
      let n = 0;
      this.world.cells.forEach((c) => { if (this.sim.levelOf(c) > 0) n++; });
      this.activity[t] = n;
      for (const p of this.probes) {
        let a = this.probeData.get(p.k); if (!a) this.probeData.set(p.k, (a = []));
        a[t] = this.sim.levelOf(this.world.getK(p.k));
      }
      this.tlDirty = true;
    },

    /* ---------- Control de modo y reproducción ---------- */
    enterTimeline() {
      if (this.mode === 'timeline') return;
      this.snap = { cells: this.world.snapshot(), sim: this.sim.snapshot() };
      this.mode = 'timeline'; this.tick = 0; this.evApplied = -1; this.acc = 0;
      this.clearData(); this.applyEventsAt(0); this.record(0);
    },
    exitToEdit() {
      if (this.mode === 'edit') return;
      this.world.restore(this.snap.cells); this.sim.restore(this.snap.sim); this.sim.settle();
      this.mode = 'edit'; this.playing = false; this.tick = 0; this.acc = 0; this.evApplied = -1;
    },
    /** Un tick de timeline: eventos → simulación → registro */
    stepTimeline() {
      this.applyEventsAt(this.tick);
      this.sim.step(this.entityKeys(this.tick + 1));
      this.tick++; this.evApplied = -1;
      this.applyEventsAt(this.tick);
      this.record(this.tick);
    },
    seekTo(T) {
      T = BC.clamp(Math.round(T), 0, this.durTicks);
      if (T === 0) { this.playing = false; this.exitToEdit(); this.tlDirty = true; return; }
      if (this.mode === 'edit') this.enterTimeline();
      if (T < this.tick) {
        this.world.restore(this.snap.cells); this.sim.restore(this.snap.sim); this.sim.settle();
        this.tick = 0; this.evApplied = -1; this.applyEventsAt(0);
      }
      while (this.tick < T) this.stepTimeline();
      this.tlDirty = true;
    },
    seekSec(s) { this.seekTo(s * 20); },
    /** Tras cambiar eventos/keyframes/bloques base: re-simula hasta el tick actual */
    resim() {
      if (this.mode !== 'timeline') { this.tlDirty = true; return; }
      const T = this.tick, was = this.playing; this.playing = false;
      this.clearData();
      this.world.restore(this.snap.cells); this.sim.restore(this.snap.sim); this.sim.settle();
      this.tick = 0; this.evApplied = -1; this.applyEventsAt(0); this.record(0);
      while (this.tick < T) this.stepTimeline();
      this.playing = was; this.tlDirty = true;
    },
    play() {
      if (this.mode === 'timeline' && this.tick >= this.durTicks) { this.exitToEdit(); }
      if (this.mode === 'edit') this.enterTimeline();
      this.playing = true;
    },
    pause() { this.playing = false; },
    togglePlay() { this.playing ? this.pause() : this.play(); },
    stop() { this.playing = false; this.exitToEdit(); this.tlDirty = true; },
    stepForward(n = 1) {
      if (this.mode === 'edit') this.enterTimeline();
      this.playing = false;
      for (let i = 0; i < n && this.tick < this.durTicks; i++) this.stepTimeline();
    },
    stepBack() { if (this.mode === 'timeline') this.seekTo(this.tick - 1); },

    /** Avance por frame de render (llamado desde el bucle principal) */
    update(dt) {
      if (this.freeze) return;
      if (this.mode === 'timeline' && this.playing) {
        this.acc += dt * 20 * this.speed;
        let guard = 0;
        while (this.acc >= 1 && guard++ < 12) {
          if (this.tick >= this.durTicks) break;
          this.stepTimeline(); this.acc -= 1;
        }
        if (this.tick >= this.durTicks) {
          this.acc = 0;
          if (this.loop) { this.exitToEdit(); this.play(); }
          else { this.playing = false; if (this.onPlaybackEnd) this.onPlaybackEnd(); }
        }
      } else if (this.mode === 'edit' && this.live) {
        this.acc += dt * 20; let guard = 0;
        while (this.acc >= 1 && guard++ < 6) { this.sim.step(this.entityKeys(0)); this.acc -= 1; }
      } else this.acc = 0;
    },
    /** Tick fraccionario para animaciones suaves (pistones) */
    renderTick() { return this.sim.tick + ((this.playing || (this.mode === 'edit' && this.live)) ? this.acc : 0); },

    /* ---------- Personajes ---------- */
    char(id) { return this.chars.find((c) => c.id === id); },
    updateCharacters() {
      const ts = this.nowSec(), time = performance.now() / 1000;
      this.view.syncCharacters(this.chars, this.selChar);
      for (const ch of this.chars) { const v = this.view.charViews.get(ch.id); if (v) v.update(BC.charPose(ch, ts, this.events), time); }
    },
    /** Duración mínima sugerida según keyframes */
    ensureDuration(t) {
      if (t + 1 > this.duration) { this.duration = Math.ceil(t + 2); if (this.onDuration) this.onDuration(); }
    },

    /* ---------- Sondas ---------- */
    addProbe(x, y, z) {
      const c = this.world.get(x, y, z); if (!c) return false;
      if (c.type === 'door_top') y--;
      const k = key(x, y, z), cc = this.world.get(x, y, z);
      const d = BC.BLOCKS[cc.type];
      if (!d.comp && d.kind !== 'lamp' && cc.type !== 'rblock') return false;
      if (this.probes.some((p) => p.k === k)) return true;
      this.probes.push({ k, name: `${this.tr('b.' + cc.type)} ${x},${y},${z}` });
      this.probeData.set(k, []); this.resim(); return true;
    },
    removeProbe(p) { this.probes = this.probes.filter((q) => q !== p); this.probeData.delete(p.k); this.tlDirty = true; },

    /* ---------- Proyecto (JSON) ---------- */
    baseWorldJSON() {
      if (this.mode !== 'timeline') return this.world.toJSON();
      const w = this.world;
      return { w: w.w, h: w.h, d: w.d, cells: this.snap.cells.map(([k, c]) => { const [x, y, z] = unkey(k); return [x, y, z, c]; }) };
    },
    toProject() {
      const cam = this.view.camera.position, c = this.view.cam;
      return {
        format: 'blockcraft-studio', version: 1, lang: this.lang, duration: this.duration, nextId: this.nextId,
        simTick: this.mode === 'timeline' ? this.snap.sim.tick : this.sim.tick,
        world: this.baseWorldJSON(), chars: this.chars, events: this.events, probes: this.probes,
        camera: { x: cam.x, y: cam.y, z: cam.z, yaw: c.yaw, pitch: c.pitch },
      };
    },
    loadProject(o) {
      if (!o || o.format !== 'blockcraft-studio' || !o.world) throw new Error('bad');
      this.playing = false; this.mode = 'edit'; this.snap = null; this.tick = 0; this.evApplied = -1; this.acc = 0;
      this.world.fromJSON(o.world);
      this.sim.tick = o.simTick || 0; this.sim.settle();
      this.chars = (o.chars || []).map((c) => c); this.nextId = o.nextId || this.chars.length + 1;
      this.events = o.events || []; this.probes = o.probes || []; this.probeData = new Map(this.probes.map((p) => [p.k, []]));
      this.activity = []; this.duration = o.duration || 30; this.selChar = this.chars.length ? this.chars[0].id : null; this.selKf = null; this.selEvent = null;
      this.chars.forEach((c) => { c.gait = c.gait || {}; c.bones = c.bones || {}; c.kfs.forEach((k) => delete k.limbs); });
      if (o.camera) { this.view.camera.position.set(o.camera.x, o.camera.y, o.camera.z); this.view.cam.yaw = o.camera.yaw; this.view.cam.pitch = o.camera.pitch; }
      this.view.syncCharacters(this.chars, this.selChar);
      this.tlDirty = true;
    },
    /** Proyecto vacío */
    reset() {
      this.loadProject({ format: 'blockcraft-studio', world: (() => { const w = new BC.World(this.world.w, this.world.h, this.world.d); w.flatGround('grass'); return w.toJSON(); })(), chars: [], events: [], probes: [], duration: 30 });
    },

    /* ---------- Exportación ---------- */
    /** Prepara el canvas para exportar a un tamaño dado; devuelve la función de restauración */
    beginExport(w, h, freeze) {
      this.playing = false; this.freeze = !!freeze;
      const v = this.view; v.renderer.setSize(w, h, false); v.camera.aspect = w / h; v.camera.updateProjectionMatrix();
      return () => { this.freeze = false; v.resize(); };
    },
    /** Dibuja un fotograma concreto (para exportar frames) */
    renderAtTick(T) { this.seekTo(T); this.renderFrame(); },
    renderFrame() {
      this.updateCharacters(); this.view.syncWorld(); this.view.render(this.renderTick());
    },
  });
})(typeof window !== 'undefined' ? window : globalThis);
