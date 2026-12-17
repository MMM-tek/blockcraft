/* ============================================================
 * exporter.js — exportación: secuencia de fotogramas (ZIP) y vídeo WebM
 * ============================================================ */
(function (root) {
  const BC = (root.BC = root.BC || {});

  /** ZIP sin compresión (método "store") — suficiente para PNG/JPG ya comprimidos */
  BC.makeZip = (files) => {
    const enc = new TextEncoder(), parts = [], central = [];
    let offset = 0;
    const u16 = (v) => new Uint8Array([v & 255, (v >> 8) & 255]);
    const u32 = (v) => new Uint8Array([v & 255, (v >> 8) & 255, (v >> 16) & 255, (v >>> 24) & 255]);
    const cat = (...a) => { let n = 0; a.forEach((x) => (n += x.length)); const o = new Uint8Array(n); let p = 0; a.forEach((x) => { o.set(x, p); p += x.length; }); return o; };
    for (const f of files) {
      const name = enc.encode(f.name), crc = BC.crc32(f.data), size = f.data.length;
      const local = cat(u32(0x04034b50), u16(20), u16(0x0800), u16(0), u16(0), u16(0x21), u32(crc), u32(size), u32(size), u16(name.length), u16(0), name);
      parts.push(local, f.data);
      central.push(cat(u32(0x02014b50), u16(20), u16(20), u16(0x0800), u16(0), u16(0), u16(0x21), u32(crc), u32(size), u32(size),
        u16(name.length), u16(0), u16(0), u16(0), u16(0), u32(0), u32(offset), name));
      offset += local.length + size;
    }
    const cd = cat(...central);
    const end = cat(u32(0x06054b50), u16(0), u16(0), u16(files.length), u16(files.length), u32(cd.length), u32(offset), u16(0));
    return new Blob([...parts, cd, end], { type: 'application/zip' });
  };

  /**
   * Exporta fotogramas deterministas: avanza la simulación tick a tick.
   * opts: { fps, width, height, format:'png'|'jpg', onProgress(i,n), cancelled() }
   */
  BC.exportFrames = async (app, opts) => {
    const n = Math.max(1, Math.floor(app.duration * opts.fps) + 1), files = [], cv = app.view.canvas;
    const restore = app.beginExport(opts.width, opts.height, true);
    try {
      for (let i = 0; i < n; i++) {
        if (opts.cancelled && opts.cancelled()) return null;
        app.renderAtTick(Math.round((i / opts.fps) * 20));
        const mime = opts.format === 'jpg' ? 'image/jpeg' : 'image/png';
        const blob = await new Promise((r) => cv.toBlob(r, mime, 0.92));
        files.push({ name: `frame_${String(i).padStart(5, '0')}.${opts.format}`, data: new Uint8Array(await blob.arrayBuffer()) });
        if (opts.onProgress) opts.onProgress(i + 1, n);
        if (i % 4 === 0) await new Promise((r) => setTimeout(r, 0));
      }
    } finally { restore(); }
    return BC.makeZip(files);
  };

  /** Graba el canvas en tiempo real (reproduce desde 0 hasta el final) */
  BC.exportVideo = (app, opts) => new Promise((resolve, reject) => {
    if (!window.MediaRecorder) return reject(new Error('MediaRecorder no disponible'));
    const cv = app.view.canvas, stream = cv.captureStream(opts.fps || 30);
    const mime = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'].find((m) => MediaRecorder.isTypeSupported(m));
    const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 8e6 }), chunks = [];
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    const restore = app.beginExport(opts.width, opts.height);
    rec.onstop = () => { restore(); app.onPlaybackEnd = null; resolve(new Blob(chunks, { type: 'video/webm' })); };
    app.seekTo(0); app.speed = 1; app.loop = false;
    app.onPlaybackEnd = () => setTimeout(() => rec.state !== 'inactive' && rec.stop(), 300);
    rec.start(250); app.play();
  });
})(typeof window !== 'undefined' ? window : globalThis);
