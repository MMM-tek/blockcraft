/* ============================================================
 * timeline.js — línea de tiempo en <canvas>
 * Filas: personajes (keyframes), eventos de usuario/personajes,
 * actividad global de redstone y sondas (señal de bloques concretos).
 * Se comunica con la app mediante el objeto `host`.
 * ============================================================ */
(function (root) {
  const BC = (root.BC = root.BC || {});
  const RULER = 24, ROW = 26, PAD = 10;
  const ANIM_COL = { walk: '#4aa3ff', run: '#ff8a3d', jump: '#b66bff', idle: '#7a8a99', wave: '#3ddc97' };
  BC.ANIM_COL = ANIM_COL;

  class Timeline {
    constructor(wrap, labels, canvas, host) {
      this.wrap = wrap; this.labels = labels; this.cv = canvas; this.host = host; this.pps = 60; this.drag = null; this.sig = '';
      canvas.addEventListener('mousedown', (e) => this.down(e));
      addEventListener('mousemove', (e) => this.move(e));
      addEventListener('mouseup', () => this.up());
      wrap.addEventListener('wheel', (e) => {
        if (!e.ctrlKey) return; e.preventDefault();
        this.pps = BC.clamp(this.pps * (e.deltaY < 0 ? 1.15 : 1 / 1.15), 12, 400); this.draw();
      }, { passive: false });
    }
    setZoom(v) { this.pps = v; this.draw(); }
    tx(t) { return PAD + t * this.pps; }
    xt(x) { return Math.max(0, (x - PAD) / this.pps); }

    rows() {
      const h = this.host, r = [];
      for (const ch of h.chars) r.push({ type: 'char', ch, label: ch.name });
      r.push({ type: 'events', label: h.tr('tl.events') });
      r.push({ type: 'activity', label: h.tr('tl.activity') });
      for (const p of h.probes) r.push({ type: 'probe', p, label: p.name });
      return r;
    }
    buildLabels(rows) {
      const sig = rows.map((r) => r.type + (r.label || '')).join('|') + this.host.lang;
      if (sig === this.sig) return; this.sig = sig;
      this.labels.innerHTML = '';
      const ruler = document.createElement('div'); ruler.style.height = RULER + 'px'; this.labels.appendChild(ruler);
      for (const r of rows) {
        const d = document.createElement('div'); d.className = 'tl-label' + (r.ch && r.ch.id === this.host.selChar ? ' sel' : ''); d.style.height = ROW + 'px';
        d.textContent = r.label; if (r.ch) d.onclick = () => this.host.selectChar(r.ch.id);
        if (r.p) { const x = document.createElement('button'); x.textContent = '×'; x.className = 'tl-x'; x.onclick = (e) => { e.stopPropagation(); this.host.removeProbe(r.p); }; d.appendChild(x); }
        this.labels.appendChild(d);
      }
    }

    draw() {
      const h = this.host, rows = this.rows(), dpr = window.devicePixelRatio || 1;
      this.buildLabels(rows);
      const W = Math.max(this.wrap.clientWidth - this.labels.offsetWidth, this.tx(h.duration) + 40), H = RULER + rows.length * ROW;
      if (this.cv.width !== Math.round(W * dpr) || this.cv.height !== Math.round(H * dpr)) {
        this.cv.width = Math.round(W * dpr); this.cv.height = Math.round(H * dpr);
        this.cv.style.width = W + 'px'; this.cv.style.height = H + 'px';
      }
      const g = this.cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
      const css = getComputedStyle(document.documentElement), fg = css.getPropertyValue('--fg').trim() || '#ddd';
      g.clearRect(0, 0, W, H);
      g.fillStyle = css.getPropertyValue('--tl-bg').trim() || '#1a1d23'; g.fillRect(0, 0, W, H);
      // zona fuera de la duración
      g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(this.tx(h.duration), 0, W, H);
      // filas alternas
      rows.forEach((r, i) => { if (i % 2) { g.fillStyle = 'rgba(255,255,255,.03)'; g.fillRect(0, RULER + i * ROW, W, ROW); } });
      // regla
      g.font = '10px system-ui, sans-serif'; g.textBaseline = 'middle';
      const step = this.pps >= 100 ? 0.5 : this.pps >= 40 ? 1 : this.pps >= 20 ? 2 : 5;
      for (let t = 0; t <= h.duration + 0.001; t += step / 5) {
        const x = Math.round(this.tx(t)) + 0.5, major = Math.abs(t / step - Math.round(t / step)) < 1e-6;
        g.strokeStyle = major ? 'rgba(255,255,255,.35)' : 'rgba(255,255,255,.12)';
        g.beginPath(); g.moveTo(x, major ? 8 : 16); g.lineTo(x, H); g.stroke();
        if (major) { g.fillStyle = fg; g.fillText(t.toFixed(step < 1 ? 1 : 0) + 's', x + 3, 9); }
      }
      // contenido de filas
      rows.forEach((r, i) => {
        const y0 = RULER + i * ROW, cy = y0 + ROW / 2;
        if (r.type === 'char') this.drawChar(g, r.ch, y0, cy);
        else if (r.type === 'events') this.drawEvents(g, y0, cy);
        else if (r.type === 'activity') this.drawSeries(g, h.activity, y0, true, '#ff5a3c');
        else this.drawSeries(g, h.probeData.get(r.p.k) || [], y0, false, '#4be08a');
      });
      // cabezal
      const px = this.tx(h.nowSec());
      g.strokeStyle = '#ff3b3b'; g.lineWidth = 2; g.beginPath(); g.moveTo(px, 0); g.lineTo(px, H); g.stroke(); g.lineWidth = 1;
      g.fillStyle = '#ff3b3b'; g.beginPath(); g.moveTo(px - 6, 0); g.lineTo(px + 6, 0); g.lineTo(px, 10); g.fill();
      // seguir el cabezal mientras reproduce
      if (h.playing) {
        const sl = this.wrap.scrollLeft, vw = this.wrap.clientWidth - this.labels.offsetWidth;
        if (px > sl + vw - 30 || px < sl) this.wrap.scrollLeft = Math.max(0, px - 60);
      }
    }
    drawChar(g, ch, y0, cy) {
      const sel = ch.id === this.host.selChar;
      for (let i = 1; i < ch.kfs.length; i++) {
        const a = ch.kfs[i - 1], b = ch.kfs[i];
        g.fillStyle = ANIM_COL[b.anim] || '#888'; g.globalAlpha = sel ? 0.55 : 0.35;
        g.fillRect(this.tx(a.t), cy - 6, Math.max(1, (b.t - a.t) * this.pps), 12); g.globalAlpha = 1;
      }
      ch.kfs.forEach((k, i) => {
        const x = this.tx(k.t), s = this.host.selKf && this.host.selKf.ch === ch.id && this.host.selKf.i === i;
        g.fillStyle = s ? '#fff' : ANIM_COL[k.anim] || '#aaa'; g.strokeStyle = '#000';
        g.beginPath(); g.moveTo(x, cy - 8); g.lineTo(x + 7, cy); g.lineTo(x, cy + 8); g.lineTo(x - 7, cy); g.closePath(); g.fill(); g.stroke();
      });
    }
    drawEvents(g, y0, cy) {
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

    /* ---------- Ratón ---------- */
    pos(e) { const r = this.cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
    hit(x, y) {
      const rows = this.rows(), i = Math.floor((y - RULER) / ROW), r = rows[i];
      if (!r || y < RULER) return null;
      if (r.type === 'char') {
        for (let j = 0; j < r.ch.kfs.length; j++) if (Math.abs(this.tx(r.ch.kfs[j].t) - x) < 8) return { kind: 'kf', ch: r.ch, i: j };
      } else if (r.type === 'events') {
        for (let j = this.host.events.length - 1; j >= 0; j--) if (Math.abs(this.tx(this.host.events[j].t / 20) - x) < 6) return { kind: 'ev', i: j };
      }
      if (r.type === 'char') return { kind: 'row', ch: r.ch };
      return null;
    }
    down(e) {
      const [x, y] = this.pos(e), h = this.hit(x, y);
      if (h && h.kind === 'kf') { this.host.selectKf(h.ch.id, h.i); this.drag = h.i > 0 ? { kind: 'kf', ch: h.ch, i: h.i } : { kind: 'seek' }; if (h.i === 0) this.host.seekSec(h.ch.kfs[0].t); }
      else if (h && h.kind === 'ev') { this.host.selectEvent(h.i); this.drag = null; this.draw(); }
      else { if (h && h.ch) this.host.selectChar(h.ch.id); this.drag = { kind: 'seek' }; this.host.seekSec(this.xt(x)); }
    }
    move(e) {
      if (!this.drag) return;
      const [x] = this.pos(e), t = this.xt(x), d = this.drag;
      if (d.kind === 'seek') this.host.seekSec(Math.min(t, this.host.duration));
      else {
        const k = d.ch.kfs, lo = k[d.i - 1].t + 0.05, hi = d.i + 1 < k.length ? k[d.i + 1].t - 0.05 : Infinity;
        this.host.dragKf(d.ch.id, d.i, Math.round(BC.clamp(t, lo, hi) * 20) / 20);
      }
    }
    up() { if (this.drag && this.drag.kind === 'kf') this.host.dropKf(); this.drag = null; }
  }
  BC.Timeline = Timeline;
})(typeof window !== 'undefined' ? window : globalThis);
