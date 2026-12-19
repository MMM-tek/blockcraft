/* ============================================================
 * ui.js — interfaz: paleta, herramientas, ratón/teclado, paneles y bucle principal
 * ============================================================ */
(function (root) {
  const BC = root.BC, App = BC.App, B = BC.BLOCKS, DV = BC.DV;
  const $ = (id) => document.getElementById(id);
  const typing = (e) => /INPUT|SELECT|TEXTAREA/.test(e.target.tagName || '');

  Object.assign(App, {
    tool: 'build', block: 'stone', rotManual: null, wpAnim: 'walk', hit: null, lastEv: null, tlDirty: true, last: performance.now(),

    /* ============ Arranque ============ */
    init() {
      BC.i18n.detect(); $('selLang').value = BC.i18n.lang;
      this.world = new BC.World(40, 24, 40); this.world.flatGround('grass');
      this.sim = new BC.Redstone(this.world);
      this.view = new BC.View($('cv'), this.world, this.sim);
      this.timeline = new BC.Timeline($('tlWrap'), $('tlLabels'), $('tlCanvas'), this);
      this.onDuration = () => { $('numDur').value = this.duration; };
      this.buildPalette(); this.bindUI();
      BC.buildDemo(this); this.sim.settle();
      this.fillSelects(); BC.i18n.apply(); this.refreshChars(); this.setTool('build'); this.setBlock('stone');
      $('numDur').value = this.duration;
      new ResizeObserver(() => { this.tlDirty = true; }).observe($('tlWrap'));
      requestAnimationFrame((t) => this.mainLoop(t));
      // Carga automática de texturas vanilla al arrancar
      setTimeout(() => this.loadVanillaAuto(), 50);
    },

    mainLoop(now) {
      const dt = Math.min(0.1, (now - this.last) / 1000); this.last = now;
      try {
        this.update(dt); this.view.frame(dt); this.updateHover(); this.renderFrame();
        if (this.playing || this.tlDirty) { this.timeline.draw(); this.tlDirty = false; }
        this.updateUi();
      } catch (err) { console.error(err); }
      requestAnimationFrame((t) => this.mainLoop(t));
    },

    /* ============ Paleta y herramientas ============ */
    buildPalette() {
      const el = $('palette'); el.innerHTML = '';
      for (const cat of ['build', 'red']) {
        const h = document.createElement('div'); h.className = 'pal-title'; h.dataset.i18n = 'cat.' + cat; el.appendChild(h);
        const grid = document.createElement('div'); grid.className = 'pal-grid'; el.appendChild(grid);
        BC.PALETTE.filter((id) => B[id].cat === cat).forEach((id) => {
          const b = document.createElement('button'); b.className = 'pal-item'; b.dataset.block = id;
          b.appendChild(BC.iconCanvas(id, 48));
          const s = document.createElement('span'); s.dataset.i18n = 'b.' + id; b.appendChild(s);
          b.onclick = () => { this.setBlock(id); this.setTool('build'); };
          grid.appendChild(b);
        });
      }
    },
    setBlock(id) {
      this.block = id;
      document.querySelectorAll('.pal-item').forEach((b) => b.classList.toggle('active', b.dataset.block === id));
      this.updateRotLabel();
    },
    setTool(t) {
      this.tool = t;
      document.querySelectorAll('#toolbar button').forEach((b) => b.classList.toggle('active', b.dataset.tool === t));
      this.view.setGhost(null); this.view.setMarker(null); $('blockHint').textContent = this.tr('tool.' + t + '.tip');
    },
    /** Carga automática de texturas vanilla con feedback visual */
    async loadVanillaAuto() {
      const btn = $('btnVanilla');
      const orig = btn ? btn.textContent : '';
      if (btn) btn.disabled = true;
      this.toast('t.vanilla');
      try {
        const ok = await BC.loadVanillaTextures((done, total) => {
          const pct = Math.round((done / total) * 100);
          if (btn) btn.textContent = this.tr('vanilla') + ' ' + pct + '%';
        });
        this.toast(ok ? 't.vanillaDone' : 't.vanillaFail');
        if (ok) {
          this.buildPalette();
          BC.i18n.apply(); // restaurar textos traducidos
          if (this.view) this.view.syncWorld();
          if (this.world) this.world.allDirty = true;
        }
      } catch (err) {
        console.error(err);
        this.toast('t.vanillaFail');
      } finally {
        if (btn) {
          btn.disabled = false;
          btn.textContent = this.tr('vanilla');
        }
      }
    },

    /** Orientación para un bloque: manual (tecla R) o la de la cámara */
    facingFor(type) {
      const d = B[type], f = this.rotManual;
      if (f != null && (f < 2 || f > 3 || d.kind === 'piston') && (f !== 2 && f !== 3 || d.kind === 'piston')) return f;
      const h = BC.dirFromYaw(this.view.cam.yaw);
      return d.kind === 'piston' ? h ^ 1 : h; // los pistones miran hacia el jugador
    },
    rotate() {
      const d = B[this.block], seq = d.kind === 'piston' ? [5, 0, 4, 1, 2, 3] : BC.HORIZ;
      const cur = this.facingFor(this.block), i = seq.indexOf(cur);
      this.rotManual = seq[(i + 1) % seq.length]; this.updateRotLabel();
    },
    updateRotLabel() {
      $('rotLabel').textContent = B[this.block].directional ? this.tr('rot.label') + ': ' + BC.DIR_NAMES[this.facingFor(this.block)] : '';
    },

    /* ============ Acciones sobre el mundo ============ */
    toast(key) {
      const t = $('toast'); t.textContent = this.tr(key); t.classList.add('show');
      clearTimeout(this._tt); this._tt = setTimeout(() => t.classList.remove('show'), 2200);
    },
    /** Las ediciones en timeline=0 cuentan como estado inicial */
    beginEdit() { if (this.mode === 'timeline' && this.tick === 0 && !this.playing) this.exitToEdit(); },
    placeAt(hit) {
      const n = DV[hit.face], x = hit.x + n[0], y = hit.y + n[1], z = hit.z + n[2], type = this.block, d = B[type];
      this.beginEdit();
      const opts = {};
      if (d.directional) opts.face = this.facingFor(type);
      if (d.needs === 'side' || d.needs === 'any') opts.att = hit.face ^ 1;
      if (!this.world.place(type, x, y, z, opts)) { this.toast('t.noPlace'); return; }
      this.sim.settle();
      if (this.mode === 'timeline' && this.rec) this.addEvent({ k: 'set', x, y, z, b: type, o: opts });
    },
    removeAt(hit) {
      this.beginEdit();
      if (this.world.remove(hit.x, hit.y, hit.z)) {
        this.sim.settle();
        if (this.mode === 'timeline' && this.rec) this.addEvent({ k: 'set', x: hit.x, y: hit.y, z: hit.z, b: null });
      }
    },
    resolveLower(hit) { return hit.cell.type === 'door_top' ? hit.y - 1 : hit.y; },
    useAt(hit) {
      const y = this.resolveLower(hit);
      if (this.sim.use(hit.x, y, hit.z) && this.mode === 'timeline' && this.rec) this.addEvent({ k: 'use', c: 0, x: hit.x, y, z: hit.z });
    },
    footPos(hit) {
      if (!hit || hit.face === 3) return null;
      let cx = hit.x, cz = hit.z;
      if (hit.face !== 2) { const n = DV[hit.face]; cx += n[0]; cz += n[2]; }
      if (!this.world.inBounds(cx, 0, cz)) return null;
      return [cx + 0.5, this.world.groundY(cx, cz, hit.y), cz + 0.5];
    },
    waypointAt(hit) {
      const ch = this.char(this.selChar); if (!ch) { this.toast('t.pickChar'); return; }
      const last = ch.kfs[ch.kfs.length - 1], anim = this.wpAnim;
      let pos = this.footPos(hit);
      if (anim === 'idle' || anim === 'wave') pos = [last.x, last.y, last.z]; // se queda donde está
      if (!pos) return;
      const dist = Math.hypot(pos[0] - last.x, pos[2] - last.z);
      let dur = anim === 'idle' ? 1 : anim === 'wave' ? 2 : anim === 'jump' ? Math.max(0.6, dist / BC.speedOf(ch, 'jump')) : Math.max(0.3, dist / BC.speedOf(ch, anim));
      const t = Math.round((last.t + dur) * 20) / 20;
      ch.kfs.push({ t, x: pos[0], y: pos[1], z: pos[2], anim });
      this.selKf = { ch: ch.id, i: ch.kfs.length - 1 }; this.ensureDuration(t);
      this.resim(); this.refreshKf(); this.timeline.sig = ''; this.toast('t.wpAdded');
    },
    actionAt(hit) {
      const ch = this.char(this.selChar); if (!ch) { this.toast('t.pickChar'); return; }
      const y = this.resolveLower(hit), c = this.world.get(hit.x, y, hit.z);
      if (!c || !B[c.type].usable) { this.toast('t.actBad'); return; }
      this.events.push({ t: this.tick, k: 'use', c: ch.id, x: hit.x, y, z: hit.z });
      this.events.sort((a, b) => a.t - b.t); this.resim(); this.toast('t.actAdded');
    },
    probeAt(hit) { this.toast(this.addProbe(hit.x, hit.y, hit.z) ? 't.probeAdded' : 't.probeBad'); },

    act(e) {
      const hit = this.view.pick(e); if (!hit) return;
      switch (this.tool) {
        case 'build': return e.shiftKey ? this.removeAt(hit) : this.placeAt(hit);
        case 'remove': return this.removeAt(hit);
        case 'use': return this.useAt(hit);
        case 'probe': return this.probeAt(hit);
        case 'waypoint': return this.waypointAt(hit);
        case 'action': return this.actionAt(hit);
        default: return null;
      }
    },

    /* ============ Resaltado y HUD ============ */
    updateHover() {
      const e = this.lastEv, v = this.view;
      this.hit = e && !v.canvas.classList.contains('looking') ? v.pick(e) : null;
      const h = this.hit;
      v.setHover(h && this.tool !== 'waypoint' ? h : null);
      if (this.tool === 'build' && h) { const n = DV[h.face], x = h.x + n[0], y = h.y + n[1], z = h.z + n[2]; v.setGhost(x, y, z, this.world.inBounds(x, y, z) && !this.world.get(x, y, z)); }
      else v.setGhost(null);
      v.setMarker(this.tool === 'waypoint' && h ? this.footPos(h) : null);
    },
    describe(h) {
      let c = h.cell, y = h.y; if (c.type === 'door_top') { y--; c = this.world.get(h.x, y, h.z) || c; }
      const d = B[c.type], t = this.tr, s = this.sim;
      const lvl = d.conductive ? s.anyIn(h.x, y, h.z) : s.levelOf(c);
      let extra = '';
      switch (d.kind) {
        case 'repeater': extra = ` · ${t('hud.delay')} ${c.delay}`; break;
        case 'comparator': extra = ` · ${t('hud.mode.' + c.mode)}`; break;
        case 'door': case 'trapdoor': extra = ` · ${t(c.open ? 'hud.open' : 'hud.closed')}`; break;
        case 'piston': extra = ` · ${t(c.ext ? 'hud.ext' : 'hud.ret')}`; break;
        case 'lever': case 'button': case 'plate': case 'torch': case 'lamp': extra = ` · ${t(c.on ? 'hud.on' : 'hud.off')}`; break;
        default: break;
      }
      return `${t('b.' + c.type)} (${h.x}, ${y}, ${h.z}) · ${t('hud.signal')}: ${lvl}${extra}`;
    },
    updateUi() {
      const set = (id, v) => { const el = $(id); if (el.textContent !== v) el.textContent = v; };
      this.refreshPose();
      set('btnPlay', this.playing ? '⏸' : '▶');
      set('timeLabel', `${(this.tick / 20).toFixed(2)}s · tick ${this.tick}`);
      const live = this.mode === 'edit' && this.live, badge = $('modeLabel');
      set('modeLabel', this.tr(this.mode === 'timeline' ? 'mode.tl' : live ? 'mode.live' : 'mode.edit'));
      badge.className = 'badge ' + (this.mode === 'timeline' ? 'tl' : live ? 'live' : '');
      let hud = this.hit ? this.describe(this.hit) : '';
      if (this.tool === 'build') hud += (hud ? '\n' : '') + this.tr('hint.build');
      set('hud', hud);
      $('hud').style.display = hud ? '' : 'none';
    },

    /* ============ Personajes (panel) ============ */
    fillSelects() {
      const mk = (sel, items, keep) => { const v = keep ? sel.value : null; sel.innerHTML = ''; items.forEach(([val, label]) => { const o = document.createElement('option'); o.value = val; o.textContent = label; sel.appendChild(o); }); if (v) sel.value = v; };
      const anims = BC.ANIMS.map((a) => [a, this.tr('anim.' + a)]);
      mk($('wpAnim'), anims.filter((a) => a[0] !== 'idle').concat([['idle', this.tr('anim.idle')]]), true);
      mk($('kfAnim'), anims, true);
      $('wpAnim').value = this.wpAnim;
      mk($('charPreset'), BC.SKIN_PRESETS.map((p, i) => [i, p.name]).concat([['custom', this.tr('preset.custom')]]), true);
    },
    addChar() {
      const id = this.nextId++, x = 20.5 + ((id - 1) % 4) * 1.5, z = 24.5;
      const ch = BC.newCharacter(id, id - 1, x, this.world.groundY(Math.floor(x), Math.floor(z), 6), z);
      this.chars.push(ch); this.selChar = id; this.selKf = null;
      this.refreshChars(); this.timeline.sig = ''; this.resim();
    },
    deleteChar() {
      this.chars = this.chars.filter((c) => c.id !== this.selChar);
      this.events = this.events.filter((e) => e.c !== this.selChar);
      this.selChar = this.chars.length ? this.chars[0].id : null; this.selKf = null;
      this.refreshChars(); this.timeline.sig = ''; this.resim();
    },
    refreshList() {
      const ul = $('charList'); ul.innerHTML = '';
      if (!this.chars.length) { const li = document.createElement('li'); li.className = 'muted'; li.textContent = this.tr('char.empty'); ul.appendChild(li); }
      for (const ch of this.chars) {
        const li = document.createElement('li'); li.className = ch.id === this.selChar ? 'sel' : '';
        const sw = document.createElement('span'); sw.className = 'sw'; sw.style.background = ch.skin.shirt || '#888';
        li.append(sw, document.createTextNode(ch.name)); li.onclick = () => this.selectChar(ch.id); ul.appendChild(li);
      }
    },
    refreshChars() {
      this.refreshList();
      const ch = this.char(this.selChar); $('charPanel').hidden = !ch;
      if (ch) {
        $('charName').value = ch.name;
        const s = ch.skin; $('colSkin').value = s.skin || '#e0ac86'; $('colHair').value = s.hair || '#4a3020'; $('colShirt').value = s.shirt || '#2f8fbf'; $('colPants').value = s.pants || '#3b3f8f';
        const pi = BC.SKIN_PRESETS.findIndex((p) => s.type === 'preset' && p.skin === s.skin && p.hair === s.hair && p.shirt === s.shirt && p.pants === s.pants);
        $('charPreset').value = s.type === 'custom' || pi < 0 ? 'custom' : pi;
      }
      this.refreshKf(); this.view && this.view.syncCharacters(this.chars, this.selChar);
    },
    /** Panel del keyframe seleccionado (movimiento o hueso) + panel de pose/marcha */
    refreshKf() {
      const tl = this.timeline, o = tl && tl.single(), L = o && tl.locate(o);
      $('kfPanel').hidden = !L; if (L) {
        const mv = L.bone === 'move';
        $('kfMove').hidden = !mv; $('kfBone').hidden = mv;
        $('kfTitle').textContent = this.tr(mv ? 'kf.titleMove' : 'kf.titleBone') + (mv ? '' : ' · ' + this.tr('bone.' + L.bone));
        $('btnDelKf').hidden = mv && L.i === 0;
        if (mv) {
          const k = o, prev = L.i > 0 ? L.ch.kfs[L.i - 1] : null;
          $('kfTime').value = k.t.toFixed(2); $('kfAnim').value = k.anim; $('kfX').value = k.x.toFixed(2); $('kfY').value = k.y.toFixed(2); $('kfZ').value = k.z.toFixed(2);
          $('kfAnim').disabled = L.i === 0; $('kfTime').disabled = L.i === 0;
          const dist = prev ? Math.hypot(k.x - prev.x, k.z - prev.z) : 0;
          $('kfSpeed').disabled = !prev || dist < 0.01 || k.anim === 'jump'; $('kfSpeed').value = prev && dist >= 0.01 ? (dist / Math.max(1e-6, k.t - prev.t)).toFixed(2) : '';
          const P = k.p || {}, G = BC.gaitOf(L.ch);
          $('kfEase').value = P.ease || 'linear';
          $('kfFace').value = k.face != null ? k.face : '';
          $('kfAmp').value = (P.amp != null ? P.amp : (k.anim === 'run' ? G.runAmp : G.walkAmp)).toFixed(2); $('kfStride').value = (P.stride != null ? P.stride : G.stride).toFixed(2);
          $('kfLean').value = (P.lean != null ? P.lean : G.lean).toFixed(2); $('kfJumpH').value = (P.jumpH != null ? P.jumpH : G.jumpH).toFixed(2);
        } else {
          $('kbTime').value = o.t.toFixed(2); $('kbInterp').value = o.interp || 'linear';
          $('kbX').value = (o.rx || 0).toFixed(1); $('kbY').value = (o.ry || 0).toFixed(1); $('kbZ').value = (o.rz || 0).toFixed(1);
        }
      }
      this.poseSig = ''; this.refreshPose(true); this.refreshGait();
    },
    /** Deslizadores de pose: valor evaluado del hueso en la posición del cabezal */
    refreshPose(force) {
      const ch = this.char(this.selChar), box = $('poseSliders'); if (!box) return;
      const sig = [this.selChar, this.selBone, this.mode === 'timeline' ? this.tick : 0, this.poseRev].join('|');
      if (!force && sig === this.poseSig) return; this.poseSig = sig;
      $('poseBone').value = this.selBone;
      const v = ch ? (BC.evalTrack((ch.bones || {})[this.selBone], this.nowSec()) || [0, 0, 0]) : [0, 0, 0];
      box.querySelectorAll('.pose-row').forEach((row, i) => {
        const r = row.querySelector('input[type=range]'), n = row.querySelector('input[type=number]');
        if (document.activeElement !== r && document.activeElement !== n) { r.value = v[i]; n.value = (+v[i]).toFixed(1); }
      });
    },
    refreshGait() {
      const ch = this.char(this.selChar); if (!ch) return; const G = BC.gaitOf(ch);
      document.querySelectorAll('#gaitGrid input').forEach((el) => { if (document.activeElement !== el) el.value = (+G[el.dataset.g]).toFixed(2); });
    },
    buildAnimUI() {
      const mkSel = (id, vals, pre) => { const el = $(id); el.innerHTML = ''; vals.forEach((v) => { const o = document.createElement('option'); o.value = v; o.textContent = this.tr(pre + v); el.appendChild(o); }); };
      mkSel('poseBone', BC.BONES, 'bone.'); mkSel('kbInterp', BC.INTERPS, 'interp.');
      const ex = $('kfExtra'); if (!ex.children.length) {
        ex.innerHTML = '<label class="field span2"><span data-i18n="kf.ease"></span><select id="kfEase"></select></label>' +
          [['kfAmp', 'kf.amp', 0.05], ['kfStride', 'kf.stride', 0.2], ['kfLean', 'kf.lean', 0.05], ['kfJumpH', 'kf.jumpH', 0.1]].map(([id, k, st]) => `<label class="field"><span data-i18n="${k}"></span><input type="number" id="${id}" step="${st}"></label>`).join('') +
          '<label class="field"><span data-i18n="kf.face"></span><input type="number" id="kfFace" step="15" placeholder="auto"></label>';
      }
      mkSel('kfEase', BC.EASES, 'ease.');
      const sl = $('poseSliders'); if (!sl.children.length) ['X', 'Y', 'Z'].forEach((ax) => {
        const row = document.createElement('div'); row.className = 'pose-row'; row.dataset.ax = ax;
        row.innerHTML = `<span>${ax}°</span><input type="range" min="-180" max="180" step="1" value="0"><input type="number" step="1" value="0">`; sl.appendChild(row);
      });
      const gg = $('gaitGrid'); if (!gg.children.length) Object.keys(BC.GAIT).forEach((g) => {
        const l = document.createElement('label'); l.className = 'field'; l.innerHTML = `<span data-i18n="gait.${g}"></span><input type="number" step="0.05" data-g="${g}">`; gg.appendChild(l);
      });
      BC.i18n.apply();
    },
    bindAnimUI() {
      const SNAP = 0.05; this.buildAnimUI();
      const ch = () => this.char(this.selChar), tl = this.timeline, num = (e, d = 0) => { const v = parseFloat(e.target.value); return isNaN(v) ? d : v; };
      $('poseBone').onchange = (e) => { this.selBone = e.target.value; this.timeline.sig = ''; this.poseSig = ''; this.tlDirty = true; };
      const setPose = (ax, val) => { const c = ch(); if (!c) return; const cur = (BC.evalTrack((c.bones || {})[this.selBone], this.nowSec()) || [0, 0, 0]).slice(); cur['XYZ'.indexOf(ax)] = val; tl.addBoneKey(c, this.selBone, this.nowSec(), cur); };
      $('poseSliders').querySelectorAll('.pose-row').forEach((row) => {
        const r = row.querySelector('input[type=range]'), n = row.querySelector('input[type=number]');
        r.oninput = () => { n.value = r.value; setPose(row.dataset.ax, +r.value); };
        n.onchange = () => { r.value = n.value; setPose(row.dataset.ax, parseFloat(n.value) || 0); };
      });
      $('btnKeyPose').onclick = () => { const c = ch(); if (c) tl.addBoneKey(c, this.selBone, this.nowSec()); };
      document.querySelectorAll('#gaitGrid input').forEach((el) => (el.onchange = (e) => { const c = ch(); if (!c) return; c.gait = c.gait || {}; c.gait[el.dataset.g] = num(e, BC.GAIT[el.dataset.g]); this.poseRev++; this.tlDirty = true; this.resim(); }));
      $('btnGaitReset').onclick = () => { const c = ch(); if (c) { c.gait = {}; this.refreshGait(); this.resim(); } };
      // keyframe de hueso
      const bk = () => this.timeline.single();
      $('kbTime').onchange = (e) => { const k = bk(); if (!k) return; k.t = Math.max(0, tl.snap(num(e))); this.chars.forEach((c) => tl.normalize(c)); this.keysChanged(); };
      $('kbInterp').onchange = (e) => { const k = bk(); if (k) { k.interp = e.target.value; this.keysChanged(); } };
      [['kbX', 'rx'], ['kbY', 'ry'], ['kbZ', 'rz']].forEach(([id, f]) => ($(id).onchange = (e) => { const k = bk(); if (k) { k[f] = num(e); this.keysChanged(); } }));
      // keyframe de movimiento: parámetros de marcha
      const mv = () => { const o = bk(), L = o && tl.locate(o); return L && L.bone === 'move' && L.i > 0 ? o : null; };
      $('kfEase').onchange = (e) => { const k = mv(); if (k) { (k.p = k.p || {}).ease = e.target.value; this.keysChanged(); } };
      [['kfAmp', 'amp'], ['kfStride', 'stride'], ['kfLean', 'lean'], ['kfJumpH', 'jumpH']].forEach(([id, f]) => ($(id).onchange = (e) => { const k = mv(); if (k) { (k.p = k.p || {})[f] = num(e); this.keysChanged(); } }));
      $('kfFace').onchange = (e) => { const k = mv(); if (!k) return; const v = parseFloat(e.target.value); if (isNaN(v)) delete k.face; else k.face = v; this.keysChanged(); };
      // velocidad: recalcula el tiempo del keyframe y desplaza los siguientes
      $('kfSpeed').onchange = (e) => {
        const k = mv(), L = k && tl.locate(k); if (!k) return; const prev = L.ch.kfs[L.i - 1], sp = Math.max(0.1, num(e, 1));
        const dist = Math.hypot(k.x - prev.x, k.z - prev.z), nt = Math.max(prev.t + SNAP, tl.snap(prev.t + dist / sp)), d = nt - k.t;
        for (let j = L.i; j < L.ch.kfs.length; j++) L.ch.kfs[j].t = +(L.ch.kfs[j].t + d).toFixed(3);
        this.keysChanged();
      };
    },
    selectChar(id) { this.selChar = id; this.selKf = null; this.refreshChars(); this.timeline.sig = ''; this.tlDirty = true; },
    applySkin() {
      const ch = this.char(this.selChar); if (!ch) return;
      ch.skin = { type: 'preset', skin: $('colSkin').value, hair: $('colHair').value, shirt: $('colShirt').value, pants: $('colPants').value };
      this.view.refreshSkin(ch); this.refreshList();
    },
    /* Timeline → app */
    selectEvent(i) { this.selEvent = i; this.timeline.sel.clear(); this.refreshKf(); this.tlDirty = true; },
    afterKfEdit() { this.keysChanged(); },
    deleteSelected() {
      if (this.selEvent != null && this.events[this.selEvent]) { this.events.splice(this.selEvent, 1); this.selEvent = null; this.resim(); this.tlDirty = true; return; }
      this.timeline.deleteSel();
    },

    /* ============ Eventos DOM ============ */
    bindUI() {
      const cv = $('cv');
      cv.addEventListener('pointermove', (e) => { this.lastEv = e; });
      cv.addEventListener('pointerleave', () => { this.lastEv = null; });
      cv.addEventListener('pointerdown', (e) => { if (e.button === 0) { this.lastEv = e; this.act(e); } });
      document.querySelectorAll('#toolbar button').forEach((b) => (b.onclick = () => this.setTool(b.dataset.tool)));
      document.querySelectorAll('.tabs button').forEach((b) => (b.onclick = () => {
        document.querySelectorAll('.tabs button').forEach((x) => x.classList.toggle('active', x === b));
        $('tab-blocks').hidden = b.dataset.tab !== 'blocks'; $('tab-chars').hidden = b.dataset.tab !== 'chars';
      }));
      $('btnRotate').onclick = () => this.rotate();

      // Transporte
      $('btnStop').onclick = () => this.stop();
      $('btnStepBack').onclick = () => this.stepBack();
      $('btnPlay').onclick = () => this.togglePlay();
      $('btnStep').onclick = () => this.stepForward(1);
      $('btnStep2').onclick = () => this.stepForward(2);
      $('selSpeed').onchange = (e) => (this.speed = parseFloat(e.target.value));
      $('chkLoop').onchange = (e) => (this.loop = e.target.checked);
      $('chkRec').onchange = (e) => { this.rec = e.target.checked; if (this.rec) this.toast('t.recOn'); };
      $('chkLive').onchange = (e) => (this.live = e.target.checked);
      $('chkGrid').onchange = (e) => (this.view.showGrid = e.target.checked);
      $('chkSignals').onchange = (e) => { this.view.showSignals = e.target.checked; this.world.allDirty = true; };
      $('numDur').onchange = (e) => { this.duration = BC.clamp(parseInt(e.target.value) || 30, 2, 300); e.target.value = this.duration; if (this.tick > this.durTicks) this.seekTo(this.durTicks); this.tlDirty = true; };
      $('rngZoom').oninput = (e) => this.timeline.setZoom(parseFloat(e.target.value));
      // Bioma: tiñe la hierba en vivo
      const sb = $('selBiome');
      const fillBiomes = () => { sb.innerHTML = ''; Object.keys(BC.BIOMES).forEach((id) => { const o = document.createElement('option'); o.value = id; o.textContent = BC.i18n.t('biome.' + id); sb.appendChild(o); }); sb.value = BC.biome; };
      fillBiomes(); this.fillBiomes = fillBiomes;
      sb.onchange = () => BC.setBiome(sb.value);
      BC.onTexturesChanged = () => { this.buildPalette(); BC.i18n.apply(); this.setTool(this.tool); };
      $('selLang').onchange = (e) => { BC.i18n.set(e.target.value); this.buildAnimUI(); this.fillBiomes(); this.fillSelects(); this.refreshChars(); this.timeline.sig = ''; this.setTool(this.tool); this.updateRotLabel(); this.tlDirty = true; };
      $('btnHelp').onclick = () => $('dlgHelp').showModal();
      $('helpClose').onclick = () => $('dlgHelp').close();

      // Personajes
      $('btnAddChar').onclick = () => this.addChar();
      $('btnDelChar').onclick = () => this.deleteChar();
      $('charName').oninput = (e) => { const ch = this.char(this.selChar); if (ch) { ch.name = e.target.value; this.refreshList(); this.timeline.sig = ''; this.tlDirty = true; } };
      $('charPreset').onchange = (e) => {
        const ch = this.char(this.selChar), v = e.target.value; if (!ch || v === 'custom') return;
        const p = BC.SKIN_PRESETS[+v]; ch.skin = { type: 'preset', skin: p.skin, hair: p.hair, shirt: p.shirt, pants: p.pants };
        this.view.refreshSkin(ch); this.refreshChars();
      };
      ['colSkin', 'colHair', 'colShirt', 'colPants'].forEach((id) => ($(id).oninput = () => { this.applySkin(); $('charPreset').value = 'custom'; }));
      $('btnSkinFile').onclick = () => $('skinFile').click();
      $('skinFile').onchange = (e) => {
        const f = e.target.files[0], ch = this.char(this.selChar); e.target.value = ''; if (!f || !ch) return;
        const r = new FileReader();
        r.onload = () => {
          const img = new Image();
          img.onload = () => { if (img.width !== 64 || img.height !== 64) return this.toast('t.skinBad'); ch.skin = { type: 'custom', data: r.result, shirt: ch.skin.shirt }; this.view.refreshSkin(ch); this.refreshChars(); };
          img.onerror = () => this.toast('t.skinBad'); img.src = r.result;
        };
        r.readAsDataURL(f);
      };
      $('wpAnim').onchange = (e) => (this.wpAnim = e.target.value);
      const kf = () => { const sk = this.selKf, ch = sk && this.char(sk.ch); return ch && ch.kfs[sk.i]; };
      $('kfTime').onchange = (e) => { const k = kf(), ch = this.char(this.selKf.ch), i = this.selKf.i; if (!k) return;
        const lo = i > 0 ? ch.kfs[i - 1].t + 0.05 : 0, hi = i + 1 < ch.kfs.length ? ch.kfs[i + 1].t - 0.05 : Infinity;
        k.t = BC.clamp(parseFloat(e.target.value) || 0, lo, hi); this.afterKfEdit(); };
      $('kfAnim').onchange = (e) => { const k = kf(); if (k) { k.anim = e.target.value; this.afterKfEdit(); } };
      [['kfX', 'x'], ['kfY', 'y'], ['kfZ', 'z']].forEach(([id, f]) => ($(id).onchange = (e) => { const k = kf(); if (k) { k[f] = parseFloat(e.target.value) || 0; this.afterKfEdit(); } }));
      this.bindAnimUI();
      $('btnDelKf').onclick = () => this.deleteSelected();

      // Proyecto
      $('btnNew').onclick = () => { if (confirm(this.tr('t.newConfirm'))) { this.reset(); this.refreshChars(); this.timeline.sig = ''; $('numDur').value = this.duration; } };
      $('btnSave').onclick = () => { BC.download('blockcraft-project.json', new Blob([JSON.stringify(this.toProject())], { type: 'application/json' })); this.toast('t.saved'); };
      $('btnLoad').onclick = () => $('fileLoad').click();
      $('fileLoad').onchange = async (e) => {
        const f = e.target.files[0]; e.target.value = ''; if (!f) return;
        try { this.loadProject(JSON.parse(await f.text())); this.refreshChars(); this.timeline.sig = ''; $('numDur').value = this.duration; this.toast('t.loaded'); }
        catch (err) { console.error(err); this.toast('t.badFile'); }
      };

      // Exportación
      const dlg = $('dlgExport'); let cancel = false;
      $('btnExport').onclick = () => dlg.showModal();
      $('expClose').onclick = () => { cancel = true; dlg.close(); };
      const busy = (b) => { ['expFrames', 'expVideo'].forEach((id) => ($(id).disabled = b)); $('expProg').hidden = !b; };
      const size = () => $('expSize').value.split('x').map(Number);
      $('expFrames').onclick = async () => {
        cancel = false; busy(true); const [w, h] = size(), prog = $('expProg');
        try {
          const blob = await BC.exportFrames(this, { fps: +$('expFps').value, width: w, height: h, format: $('expFmt').value, cancelled: () => cancel, onProgress: (i, n) => { prog.max = n; prog.value = i; } });
          if (blob) { BC.download('blockcraft-frames.zip', blob); this.toast('t.exported'); }
        } catch (err) { console.error(err); } finally { busy(false); this.stop(); }
      };
      $('expVideo').onclick = async () => {
        if (!window.MediaRecorder) return this.toast('export.unsupported');
        busy(true); $('expProg').removeAttribute('value'); const [w, h] = size();
        try { const blob = await BC.exportVideo(this, { fps: 30, width: w, height: h }); BC.download('blockcraft-video.webm', blob); this.toast('t.exported'); }
        catch (err) { console.error(err); } finally { busy(false); this.stop(); }
      };

      // Texturas vanilla
      $('btnVanilla').onclick = () => this.loadVanillaAuto();

      // Teclado
      addEventListener('keydown', (e) => {
        if (typing(e) || e.ctrlKey || e.metaKey) return;
        const tools = { Digit1: 'build', Digit2: 'remove', Digit3: 'use', Digit4: 'probe', Digit5: 'waypoint', Digit6: 'action' };
        if (tools[e.code]) this.setTool(tools[e.code]);
        else if (e.code === 'KeyR') this.rotate();
        else if (e.code === 'Space') { e.preventDefault(); this.togglePlay(); }
        else if (e.code === 'Delete' || e.code === 'Backspace') this.deleteSelected();
        else if (e.code === 'Period') this.stepForward(1);
        else if (e.code === 'Comma') this.stepBack();
      });
    },
  });

  App.init();
})(typeof window !== 'undefined' ? window : globalThis);
