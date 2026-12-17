/* ============================================================
 * util.js — utilidades compartidas / shared helpers
 * Todos los módulos cuelgan de un único espacio de nombres `BC`
 * y funcionan tanto en el navegador como en Node (para los tests).
 * ============================================================ */
(function (root) {
  const BC = (root.BC = root.BC || {});

  // Direcciones: 0:+X(E) 1:-X(O) 2:+Y(arriba) 3:-Y(abajo) 4:+Z(S) 5:-Z(N)
  BC.DV = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  BC.DIR_NAMES = ['E', 'W', 'U', 'D', 'S', 'N'];
  BC.opp = (d) => d ^ 1;
  /** Horizontales en sentido horario visto desde arriba: N, E, S, O */
  BC.HORIZ = [5, 0, 4, 1];
  BC.rotCW = (d) => BC.HORIZ[(BC.HORIZ.indexOf(d) + 1) % 4];
  /** Las dos direcciones horizontales perpendiculares a `f` */
  BC.perp = (f) => (f < 2 ? [4, 5] : [0, 1]);

  /** Clave numérica de celda (admite coordenadas -2..61) */
  BC.key = (x, y, z) => (x + 2) | ((y + 2) << 6) | ((z + 2) << 12);
  BC.unkey = (k) => [(k & 63) - 2, ((k >> 6) & 63) - 2, ((k >> 12) & 63) - 2];

  BC.clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  BC.lerp = (a, b, t) => a + (b - a) * t;

  /** Dirección horizontal más cercana a un ángulo de cámara (yaw, 0 = mirar hacia -Z) */
  BC.dirFromYaw = (yaw) => {
    // yaw crece al girar a la izquierda (antihorario). Mirando: (-sin, -cos)
    const dx = -Math.sin(yaw), dz = -Math.cos(yaw);
    if (Math.abs(dx) > Math.abs(dz)) return dx > 0 ? 0 : 1;
    return dz > 0 ? 4 : 5;
  };

  /** Descarga un Blob como archivo */
  BC.download = (name, blob) => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
  };

  /** CRC32 (para el ZIP de fotogramas) */
  let crcTable = null;
  BC.crc32 = (bytes) => {
    if (!crcTable) {
      crcTable = new Uint32Array(256);
      for (let n = 0; n < 256; n++) {
        let c = n;
        for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
        crcTable[n] = c >>> 0;
      }
    }
    let c = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) c = crcTable[(c ^ bytes[i]) & 255] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };

  /** Pseudoaleatorio determinista (para texturas) */
  BC.rng = (seed) => {
    let s = seed >>> 0;
    return () => {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      return s / 4294967296;
    };
  };
})(typeof window !== 'undefined' ? window : globalThis);
