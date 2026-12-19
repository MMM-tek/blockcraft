/* ============================================================
 * timeline.js — línea de tiempo estilo Blockbench (dope sheet) en <canvas>
 *
 *  ▸ Árbol de canales a la izquierda: personaje → Movimiento + 6 huesos; grupo Redstone → eventos, actividad, sondas.
 *  ▸ Rombos = keyframes. Clic / Mayús+clic / arrastrar recuadro para seleccionar; arrastrar para mover
 *    (con ajuste a 0.05 s); Supr borra; Ctrl+C / Ctrl+V copia y pega en el cabezal; clic derecho = menú
 *    (interpolación / suavizado). Doble clic en una fila de hueso crea un keyframe. Ctrl+rueda = zoom.
 *  ▸ Regla fija arriba; arrastrar en ella mueve el cabezal.
 * Selección = Set de los propios objetos keyframe (ch.kfs[i] o ch.bones[hueso][j]).
 * Se comunica con la app mediante `host` (App).
 * ============================================================ */
(function (root) {
  const BC = (root.BC = root.BC || {});
  const RULER = 24, ROW = 22, PAD = 10, SNAP = 0.05;
  const ANIM_COL = { walk: '#4aa3ff', run: '#ff8a3d', jump: '#b66bff', idle: '#7a8a99', wave: '#3ddc97' };
  const BONE_COL = { head: '#f2c14e', body: '#4aa3ff', armL: '#3ddc97', armR: '#7be0b3', legL: '#ff8a3d', legR: '#ffb27a' };
  BC.ANIM_COL = ANIM_COL;
  const typing = (e) => /^(INPUT|SELECT|TEXTAREA)$/.test((e.target || {}).tagName) && e.target.type !== 'range' && e.target.type !== 'checkbox';

  class Timeline {
    constructor(wrap, labels, canvas, host) {
      this.wrap = wrap; this.labels = labels; this.cv = canvas; this.host = host; this.pps = 60; this.drag = null; this.sig = '';
      this.sel = new Set(); this.collapsed = new Set(); this.clip = null; this.box = null; this.menu = null;
      canvas.addEventListener('mousedown', (e) => this.down(e));
      canvas.addEventListener('dblclick', (e) => this.dbl(e));
      canvas.addEventListener('contextmenu', (e) => this.ctx(e));
      addEventListener('mousemove', (e) => this.move(e));
      addEventListener('mouseup', () => this.up());
      addEventListener('mousedown', (e) => { if (this.menu && !this.menu.contains(e.target)) this.closeMenu(); });
      wrap.addEventListener('scroll', () => { this.host.tlDirty = true; });
      wrap.addEventListener('wheel', (e) => {
        if (!e.ctrlKey) return; e.preventDefault();
        this.pps = BC.clamp(this.pps * (e.deltaY < 0 ? 1.15 : 1 / 1.15), 12, 400); this.draw();
      }, { passive: false });
      addEventListener('keydown', (e) => {
        if (typing(e)) return;
        if ((e.ctrlKey || e.metaKey) && e.code === 'KeyC') { this.copy(); }
        else if ((e.ctrlKey || e.metaKey) && e.code === 'KeyV') { this.paste(); e.preventDefault(); }
        else if ((e.ctrlKey || e.metaKey) && e.code === 'KeyA') { this.selectAllOfChar(); e.preventDefault(); }
      });
    }
    setZoom(v) { this.pps = v; this.draw(); }
    tx(t) { return PAD + t * this.pps; }
    xt(x) { return Math.max(0, (x - PAD) / this.pps); }
    snap(t) { return Math.round(t / SNAP) * SNAP; }

    /* ---------- Selección ---------- */
    locate(obj) {
      for (const ch of this.host.chars) {
        const i = ch.kfs.indexOf(obj); if (i >= 0) return { ch, bone: 'move', i };
        for (const b of BC.BONES) { const j = ((ch.bones || {})[b] || []).indexOf(obj); if (j >= 0) return { ch, bone: b, i: j }; }
      }
      return null;
    }
    single() { return this.sel.size === 1 ? [...this.sel][0] : null; }
    clearSel() { if (this.sel.size) { this.sel.clear(); this.changed(); } }
    selectMove(ch, i) { this.sel = new Set([ch.kfs[i]]); this.host.selChar = ch.id; this.sig = ''; this.changed(); }
    selectBone(ch, bone, j) { this.sel = new Set([ch.bones[bone][j]]); this.host.selChar = ch.id; this.host.selBone = bone; this.sig = ''; this.changed(); }
    selectAllOfChar() {
      const ch = this.host.char(this.host.selChar); if (!ch) return;
      this.sel = new Set(ch.kfs.slice(1)); for (const b of BC.BONES) (ch.bones[b] || []).forEach((k) => this.sel.add(k)); this.changed();
    }
    changed() { this.host.selEvent = null; this.host.refreshKf(); this.host.tlDirty = true; }

    /* ---------- Filas ---------- */
    rows() {
      const h = this.host, r = [];
      for (const ch of h.chars) {
        r.push({ type: 'char', ch, id: 'c' + ch.id, label: ch.name });
        if (!this.collapsed.has('c' + ch.id)) {
          r.push({ type: 'move', ch, label: h.tr('tl.move') });
          for (const b of BC.BONES) r.push({ type: 'bone', ch, bone: b, label: h.tr('bone.' + b) });
        }
      }
      r.push({ type: 'group', id: 'rs', label: h.tr('tl.redstone') });
      if (!this.collapsed.has('rs')) {
        r.push({ type: 'events', label: h.tr('tl.events') });
        r.push({ type: 'activity', label: h.tr('tl.activity') });
        for (const p of h.probes) r.push({ type: 'probe', p, label: p.name });
      }
      return r;
    }
    buildLabels(rows) {
      const h = this.host;
      const sig = rows.map((r) => r.type + (r.label || '') + (r.bone || '')).join('|') + h.lang + h.selChar + h.selBone;
      if (sig === this.sig) return; this.sig = sig;
      this.labels.innerHTML = '';
      const ruler = document.createElement('div'); ruler.className = 'tl-ruler'; ruler.style.height = RULER + 'px'; this.labels.appendChild(ruler);
      for (const r of rows) {
        const d = document.createElement('div'); d.style.height = ROW + 'px';
        d.className = 'tl-label ' + r.type + (r.ch && r.ch.id === h.selChar && (r.type === 'char' || r.type === 'move') ? ' sel' : '') + (r.type === 'bone' && r.ch.id === h.selChar && r.bone === h.selBone ? ' sel' : '');
        const t = document.createElement('span'); t.textContent = r.label; t.className = 'tl-name'; d.appendChild(t);
        if (r.type === 'char' || r.type === 'group') {
          const open = !this.collapsed.has(r.id); t.textContent = (open ? '▾ ' : '▸ ') + r.label;
          d.onclick = () => { if (this.collapsed.has(r.id)) this.collapsed.delete(r.id); else this.collapsed.add(r.id); if (r.ch) h.selChar = r.ch.id; this.sig = ''; h.refreshChars(); h.tlDirty = true; };
        } else if (r.type === 'bone') {
          if (r.bone === 'head') d.style.paddingLeft = '18px';
          d.style.paddingLeft = '20px'; d.style.color = BONE_COL[r.bone];
          d.onclick = () => { h.selChar = r.ch.id; h.selBone = r.bone; this.sig = ''; h.refreshChars(); h.tlDirty = true; };
          const x = document.createElement('button'); x.textContent = '+'; x.className = 'tl-x'; x.title = h.tr('tl.addKey');
          x.onclick = (e) => { e.stopPropagation(); this.addBoneKey(r.ch, r.bone, h.nowSec()); };
          d.appendChild(x);
        } else if (r.type === 'move') { d.style.paddingLeft = '20px'; d.onclick = () => h.selectChar(r.ch.id); }
        else if (r.p) { const x = document.createElement('button'); x.textContent = '×'; x.className = 'tl-x'; x.onclick = (e) => { e.stopPropagation(); h.removeProbe(r.p); }; d.appendChild(x); }
        this.labels.appendChild(d);
      }
    }

    /* ---------- Dibujo ---------- */
    draw() {
      const h = this.host, rows = this.rows(), dpr = window.devicePixelRatio || 1;
      this.rowsCache = rows; this.buildLabels(rows);
      const W = Math.max(this.wrap.clientWidth - this.labels.offsetWidth, this.tx(h.duration) + 40), H = RULER + rows.length * ROW;
      if (this.cv.width !== Math.round(W * dpr) || this.cv.height !== Math.round(H * dpr)) {
        this.cv.width = Math.round(W * dpr); this.cv.height = Math.round(H * dpr);
        this.cv.style.width = W + 'px'; this.cv.style.height = H + 'px';
      }
      const g = this.cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
      const css = getComputedStyle(document.documentElement), fg = css.getPropertyValue('--fg').trim() || '#ddd';
      g.clearRect(0, 0, W, H);
      g.fillStyle = css.getPropertyValue('--tl-bg').trim() || '#1a1d23'; g.fillRect(0, 0, W, H);
      g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(this.tx(h.duration), 0, W, H);
      const sy = this.wrap.scrollTop;
      rows.forEach((r, i) => {
        const y = RULER + i * ROW;
        if (r.type === 'char' || r.type === 'group') { g.fillStyle = 'rgba(255,255,255,.07)'; g.fillRect(0, y, W, ROW); }
        else if (i % 2) { g.fillStyle = 'rgba(255,255,255,.025)'; g.fillRect(0, y, W, ROW); }
        if (r.type === 'bone' && r.ch.id === h.selChar && r.bone === h.selBone) { g.fillStyle = 'rgba(95,191,74,.10)'; g.fillRect(0, y, W, ROW); }
      });
      // rejilla vertical cada 0.25 s / 1 s
      const step = this.pps >= 100 ? 0.5 : this.pps >= 40 ? 1 : this.pps >= 20 ? 2 : 5;
      for (let t = 0; t <= h.duration + 0.001; t += step / 5) {
        const x = Math.round(this.tx(t)) + 0.5, major = Math.abs(t / step - Math.round(t / step)) < 1e-6;
        g.strokeStyle = major ? 'rgba(255,255,255,.14)' : 'rgba(255,255,255,.05)';
        g.beginPath(); g.moveTo(x, RULER); g.lineTo(x, H); g.stroke();
      }
      rows.forEach((r, i) => {
        const y0 = RULER + i * ROW, cy = y0 + ROW / 2;
        if (r.type === 'char') this.drawSummary(g, r.ch, cy);
        else if (r.type === 'move') this.drawMove(g, r.ch, cy);
        else if (r.type === 'bone') this.drawBone(g, r.ch, r.bone, cy);
        else if (r.type === 'events') this.drawEvents(g, cy);
        else if (r.type === 'activity') this.drawSeries(g, h.activity, y0, true, '#ff5a3c');
        else if (r.type === 'probe') this.drawSeries(g, h.probeData.get(r.p.k) || [], y0, false, '#4be08a');
      });
      if (this.box) { const b = this.box; g.fillStyle = 'rgba(95,191,74,.15)'; g.strokeStyle = '#5fbf4a'; g.fillRect(b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0); g.strokeRect(b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0); }
      // cabezal
      const px = this.tx(h.nowSec());
      g.strokeStyle = '#ff3b3b'; g.lineWidth = 2; g.beginPath(); g.moveTo(px, sy); g.lineTo(px, H); g.stroke(); g.lineWidth = 1;
      // regla pegada arriba (sticky)
      g.fillStyle = '#22262d'; g.fillRect(0, sy, W, RULER);
      g.font = '10px system-ui, sans-serif'; g.textBaseline = 'middle';
      for (let t = 0; t <= h.duration + 0.001; t += step / 5) {
        const x = Math.round(this.tx(t)) + 0.5, major = Math.abs(t / step - Math.round(t / step)) < 1e-6;
        g.strokeStyle = major ? 'rgba(255,255,255,.4)' : 'rgba(255,255,255,.15)';
        g.beginPath(); g.moveTo(x, sy + (major ? 8 : 16)); g.lineTo(x, sy + RULER); g.stroke();
        if (major) { g.fillStyle = fg; g.fillText(t.toFixed(step < 1 ? 1 : 0) + 's', x + 3, sy + 9); }
      }
      g.fillStyle = '#ff3b3b'; g.beginPath(); g.moveTo(px - 6, sy + 2); g.lineTo(px + 6, sy + 2); g.lineTo(px, sy + 14); g.fill();
      g.strokeStyle = '#000'; g.beginPath(); g.moveTo(0, sy + RULER - .5); g.lineTo(W, sy + RULER - .5); g.stroke();
      if (h.playing) {
        const sl = this.wrap.scrollLeft, vw = this.wrap.clientWidth - this.labels.offsetWidth;
        if (px > sl + vw - 30 || px < sl) this.wrap.scrollLeft = Math.max(0, px - 60);
      }
    }
    diamond(g, x, cy, col, sel, s = 6) {
      g.fillStyle = sel ? '#fff' : col; g.strokeStyle = sel ? '#5fbf4a' : '#000'; g.lineWidth = sel ? 2 : 1;
      g.beginPath(); g.moveTo(x, cy - s - 1); g.lineTo(x + s, cy); g.lineTo(x, cy + s + 1); g.lineTo(x - s, cy); g.closePath(); g.fill(); g.stroke(); g.lineWidth = 1;
    }
    drawSummary(g, ch, cy) {
      const ts = new Set(); ch.kfs.forEach((k) => ts.add(k.t)); for (const b of BC.BONES) ((ch.bones || {})[b] || []).forEach((k) => ts.add(k.t));
      ts.forEach((t) => this.diamond(g, this.tx(t), cy, '#8a929c', false, 4));
    }
    drawMove(g, ch, cy) {
      for (let i = 1; i < ch.kfs.length; i++) {
        const a = ch.kfs[i - 1], b = ch.kfs[i];
        g.fillStyle = ANIM_COL[b.anim] || '#888'; g.globalAlpha = ch.id === this.host.selChar ? 0.55 : 0.35;
        g.fillRect(this.tx(a.t), cy - 5, Math.max(1, (b.t - a.t) * this.pps), 10); g.globalAlpha = 1;
      }
      ch.kfs.forEach((k) => this.diamond(g, this.tx(k.t), cy, ANIM_COL[k.anim] || '#aaa', this.sel.has(k)));
    }
    drawBone(g, ch, bone, cy) {
      const tr = (ch.bones || {})[bone] || [];
      g.strokeStyle = BONE_COL[bone]; g.globalAlpha = .5; g.lineWidth = 2;
      for (let i = 1; i < tr.length; i++) if (tr[i - 1].interp !== 'step') { g.beginPath(); g.moveTo(this.tx(tr[i - 1].t), cy); g.lineTo(this.tx(tr[i].t), cy); g.stroke(); }
      g.globalAlpha = 1; g.lineWidth = 1;
      tr.forEach((k) => this.diamond(g, this.tx(k.t), cy, BONE_COL[bone], this.sel.has(k), 5));
    }
    drawEvents(g, cy) {
      this.host.events.forEach((e, i) => {
        const x = this.tx(e.t / 20), s = this.host.selEvent === i;
        g.fillStyle = e.k === 'set' ? '#9aa6b2' : e.c ? '#ffd23f' : '#ff9a3c'; g.strokeStyle = s ? '#fff' : '#000';
        g.fillRect(x - 4, cy - 6, 8, 12); g.strokeRect(x - 4, cy - 6, 8, 12);
      });
    }
    drawSeries(g, data, y0, scale, color) {
      let max = 1; if (scale) for (let i = 0; i < data.length; i++) if (data[i] > max) max = data[i];
      const hh = ROW - 6, base = y0 + ROW - 3; g.fillStyle = color; g.globalAlpha = 0.8;
      const stepPx = this.pps / 20;
      for (let i = 0; i < data.length; i++) {
        const v = data[i]; if (!v) continue;
        const bh = scale ? (v / max) * hh : (Math.max(2, v / 15 * hh));
        g.fillRect(this.tx(i / 20), base - bh, Math.max(1, stepPx), bh);
      }
      g.globalAlpha = 1;
    }

    /* ---------- Edición de keyframes ---------- */
    /** Crea (o actualiza) un keyframe de hueso en t con el valor actual del hueso. vals = [rx,ry,rz] en grados */
    addBoneKey(ch, bone, t, vals) {
      t = Math.max(0, this.snap(t)); ch.bones = ch.bones || {}; const tr = (ch.bones[bone] = ch.bones[bone] || []);
      let k = tr.find((q) => Math.abs(q.t - t) < 1e-6);
      if (!k) {
        const cur = vals || BC.evalTrack(tr, t) || [0, 0, 0];
        k = { t, rx: cur[0], ry: cur[1], rz: cur[2], interp: 'smooth' }; tr.push(k); tr.sort((a, b) => a.t - b.t);
      } else if (vals) { k.rx = vals[0]; k.ry = vals[1]; k.rz = vals[2]; }
      this.host.ensureDuration(t); this.sel = new Set([k]); this.host.selChar = ch.id; this.host.selBone = bone; this.sig = '';
      this.host.keysChanged(); return k;
    }
    deleteSel() {
      let n = 0;
      for (const o of [...this.sel]) {
        const L = this.locate(o); if (!L) continue;
        if (L.bone === 'move') { if (L.i === 0) continue; L.ch.kfs.splice(L.i, 1); } else L.ch.bones[L.bone].splice(L.i, 1);
        n++;
      }
      this.sel.clear(); if (n) { this.sig = ''; this.host.keysChanged(); } return n;
    }
    copy() {
      const items = []; let t0 = Infinity;
      for (const o of this.sel) { const L = this.locate(o); if (L && L.bone !== 'move') { items.push({ bone: L.bone, o }); t0 = Math.min(t0, o.t); } }
      this.clip = items.length ? items.map(({ bone, o }) => ({ bone, dt: o.t - t0, rx: o.rx, ry: o.ry, rz: o.rz, interp: o.interp })) : null;
      if (this.clip) this.host.toast('t.copied');
    }
    paste() {
      const ch = this.host.char(this.host.selChar); if (!ch || !this.clip) return;
      const t0 = this.snap(this.host.nowSec()), added = [];
      for (const c of this.clip) {
        const tr = (ch.bones[c.bone] = ch.bones[c.bone] || []), t = this.snap(t0 + c.dt);
        const old = tr.findIndex((q) => Math.abs(q.t - t) < 1e-6); if (old >= 0) tr.splice(old, 1);
        const k = { t, rx: c.rx, ry: c.ry, rz: c.rz, interp: c.interp }; tr.push(k); tr.sort((a, b) => a.t - b.t); added.push(k); this.host.ensureDuration(t);
      }
      this.sel = new Set(added); this.sig = ''; this.host.keysChanged();
    }
    /** Ordena pistas tras mover: el primer keyframe de movimiento queda fijo en t=0 y el resto estrictamente creciente */
    normalize(ch) {
      const first = ch.kfs[0]; ch.kfs.sort((a, b) => (a === first ? -1 : b === first ? 1 : a.t - b.t));
      first.t = 0; for (let i = 1; i < ch.kfs.length; i++) ch.kfs[i].t = Math.max(ch.kfs[i].t, ch.kfs[i - 1].t + SNAP);
      for (const b of BC.BONES) if (ch.bones && ch.bones[b]) ch.bones[b].sort((a, c) => a.t - c.t);
    }

    /* ---------- Ratón ---------- */
    pos(e) { const r = this.cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
    hit(x, y) {
      const rows = this.rowsCache || this.rows(), r = rows[Math.floor((y - RULER) / ROW)];
      if (!r || y < RULER) return null;
      if (r.type === 'move') { for (const k of r.ch.kfs) if (Math.abs(this.tx(k.t) - x) < 8) return { kind: 'key', obj: k, row: r }; }
      else if (r.type === 'bone') { for (const k of (r.ch.bones[r.bone] || [])) if (Math.abs(this.tx(k.t) - x) < 8) return { kind: 'key', obj: k, row: r }; }
      else if (r.type === 'events') { for (let j = this.host.events.length - 1; j >= 0; j--) if (Math.abs(this.tx(this.host.events[j].t / 20) - x) < 6) return { kind: 'ev', i: j, row: r }; }
      return { kind: 'row', row: r };
    }
    down(e) {
      if (e.button !== 0) return; this.closeMenu();
      const [x, y] = this.pos(e), h = this.host, sy = this.wrap.scrollTop;
      if (y < sy + RULER) { this.drag = { kind: 'seek' }; h.seekSec(Math.min(this.xt(x), h.duration)); return; }
      const hit = this.hit(x, y); if (!hit) return;
      if (hit.kind === 'key') {
        if (e.shiftKey) { if (this.sel.has(hit.obj)) this.sel.delete(hit.obj); else this.sel.add(hit.obj); }
        else if (!this.sel.has(hit.obj)) this.sel = new Set([hit.obj]);
        h.selChar = hit.row.ch.id; if (hit.row.bone) h.selBone = hit.row.bone; this.sig = '';
        const orig = new Map(); this.sel.forEach((o) => orig.set(o, o.t));
        this.drag = { kind: 'move', t0: this.xt(x), orig, moved: false }; this.changed();
      } else if (hit.kind === 'ev') { this.sel.clear(); h.selectEvent(hit.i); this.drag = null; }
      else {
        if (!e.shiftKey) this.sel.clear();
        if (hit.row.ch) { h.selChar = hit.row.ch.id; if (hit.row.bone) h.selBone = hit.row.bone; this.sig = ''; }
        this.drag = { kind: 'box', x0: x, y0: y, moved: false, shift: e.shiftKey }; h.refreshKf();
      }
      h.tlDirty = true;
    }
    move(e) {
      const d = this.drag; if (!d) return;
      const [x, y] = this.pos(e), h = this.host;
      if (d.kind === 'seek') h.seekSec(Math.min(this.xt(x), h.duration));
      else if (d.kind === 'move') {
        const dt = this.snap(this.xt(x) - d.t0); if (dt !== 0 || d.moved) d.moved = true; else return;
        const locked = (o) => { const L = this.locate(o); return L && L.bone === 'move' && L.i === 0; };
        d.orig.forEach((t, o) => { if (!locked(o)) o.t = Math.max(0, +(t + dt).toFixed(3)); });
        h.refreshKf(); h.tlDirty = true;
      } else if (d.kind === 'box') {
        if (Math.abs(x - d.x0) + Math.abs(y - d.y0) > 4) d.moved = true; if (!d.moved) return;
        this.box = { x0: Math.min(d.x0, x), x1: Math.max(d.x0, x), y0: Math.min(d.y0, y), y1: Math.max(d.y0, y) };
        h.tlDirty = true;
      }
    }
    up() {
      const d = this.drag; this.drag = null; if (!d) return; const h = this.host;
      if (d.kind === 'move' && d.moved) { h.chars.forEach((c) => this.normalize(c)); h.keysChanged(); }
      else if (d.kind === 'box') {
        if (d.moved && this.box) {
          const b = this.box, rows = this.rowsCache || this.rows();
          rows.forEach((r, i) => {
            const y = RULER + i * ROW + ROW / 2; if (y < b.y0 || y > b.y1) return;
            const list = r.type === 'move' ? r.ch.kfs : r.type === 'bone' ? (r.ch.bones[r.bone] || []) : [];
            list.forEach((k) => { const x = this.tx(k.t); if (x >= b.x0 && x <= b.x1) this.sel.add(k); });
          });
          this.box = null; this.changed();
        } else { this.box = null; h.seekSec(Math.min(this.xt(d.x0), h.duration)); this.changed(); }
      }
      h.tlDirty = true;
    }
    dbl(e) {
      const [x, y] = this.pos(e), hit = this.hit(x, y);
      if (hit && hit.kind === 'row' && hit.row.type === 'bone') this.addBoneKey(hit.row.ch, hit.row.bone, this.xt(x));
    }

    /* ---------- Menú contextual ---------- */
    closeMenu() { if (this.menu) { this.menu.remove(); this.menu = null; } }
    ctx(e) {
      e.preventDefault(); const [x, y] = this.pos(e), hit = this.hit(x, y), h = this.host; this.closeMenu();
      if (!hit || hit.kind !== 'key') return;
      if (!this.sel.has(hit.obj)) { this.sel = new Set([hit.obj]); this.changed(); }
      const items = [], keys = [...this.sel].map((o) => ({ o, L: this.locate(o) })).filter((q) => q.L);
      const bones = keys.filter((q) => q.L.bone !== 'move'), moves = keys.filter((q) => q.L.bone === 'move');
      if (bones.length) BC.INTERPS.forEach((m) => items.push([h.tr('interp.' + m), () => { bones.forEach((q) => (q.o.interp = m)); h.keysChanged(true); }]));
      if (moves.length) BC.EASES.forEach((m) => items.push([h.tr('ease.' + m), () => { moves.forEach((q) => { if (q.L.i > 0) (q.o.p = q.o.p || {}).ease = m; }); h.keysChanged(); }]));
      if (bones.length) items.push([h.tr('tl.duplicate'), () => { this.copy(); this.paste(); }]);
      items.push([h.tr('kf.delete'), () => this.deleteSel()]);
      const m = (this.menu = document.createElement('div')); m.className = 'tl-menu'; m.style.left = e.clientX + 'px'; m.style.top = e.clientY + 'px';
      items.forEach(([label, fn]) => { const b = document.createElement('button'); b.textContent = label; b.onclick = () => { this.closeMenu(); fn(); }; m.appendChild(b); });
      document.body.appendChild(m);
    }
  }
  BC.Timeline = Timeline;
})(typeof window !== 'undefined' ? window : globalThis);
