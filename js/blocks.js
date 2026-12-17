/* ============================================================
 * blocks.js — catálogo de bloques y cajas de colisión/selección
 * ============================================================ */
(function (root) {
  const BC = (root.BC = root.BC || {});
  const B = (BC.BLOCKS = {});
  const def = (id, o) => { o.id = id; B[id] = o; return o; };

  /* ---------- Bloques de construcción ---------- */
  const cube = (id, tiles, extra) =>
    def(id, Object.assign({ cat: 'build', kind: 'cube', conductive: true, top: true, tiles }, extra));
  cube('grass', { top: 'grass_top', bottom: 'dirt', side: 'grass_side' });
  cube('dirt', 'dirt');
  cube('stone', 'stone');
  cube('cobble', 'cobble');
  cube('planks', 'planks');
  cube('log', { top: 'log_top', bottom: 'log_top', side: 'log_side' });
  cube('sand', 'sand');
  cube('bricks', 'bricks');
  cube('obsidian', 'obsidian', { immovable: true });
  cube('glowstone', 'glowstone', { fullbright: true });
  cube('glass', 'glass', { transparent: true, conductive: false, top: false });

  /* ---------- Redstone y mecanismos ---------- */
  const red = (id, o) => def(id, Object.assign({ cat: 'red' }, o));
  red('rblock', { kind: 'cube', tiles: 'rblock', top: true, emitter: true });
  red('lamp', { kind: 'lamp', tiles: 'lamp_off', conductive: true, top: true });
  red('dust', { kind: 'dust', comp: true, needs: 'floor', destroyable: true });
  red('torch', { kind: 'torch', comp: true, needs: 'side', destroyable: true, emitter: true });
  red('lever', { kind: 'lever', comp: true, needs: 'any', destroyable: true, emitter: true, usable: true });
  red('button', { kind: 'button', comp: true, needs: 'any', destroyable: true, emitter: true, usable: true });
  red('plate', { kind: 'plate', comp: true, needs: 'floor', destroyable: true, emitter: true });
  red('repeater', { kind: 'repeater', comp: true, needs: 'floor', destroyable: true, usable: true, directional: true });
  red('comparator', { kind: 'comparator', comp: true, needs: 'floor', destroyable: true, usable: true, directional: true });
  red('piston', { kind: 'piston', comp: true, directional: true, top: true });
  red('sticky', { kind: 'piston', comp: true, directional: true, top: true, sticky: true });
  red('door', { kind: 'door', comp: true, needs: 'floor', destroyable: true, usable: true, directional: true });
  red('trapdoor', { kind: 'trapdoor', comp: true, destroyable: true, usable: true, directional: true });
  /* Piezas internas (no aparecen en la paleta) */
  def('piston_head', { cat: 'hidden', kind: 'head', immovable: true });
  def('door_top', { cat: 'hidden', kind: 'door_top', destroyable: true });

  BC.PALETTE = Object.keys(B).filter((k) => B[k].cat !== 'hidden');

  /** Azulejo del atlas para una cara (0..5) de un bloque cúbico */
  BC.faceTile = (d, face) => {
    const t = d.tiles;
    if (typeof t === 'string') return t;
    return face === 2 ? t.top : face === 3 ? t.bottom : t.side;
  };

  /** ¿El bloque conduce señal (puede ser alimentado)? */
  BC.isConductor = (c) => !!c && !!B[c.type].conductive;
  /** ¿Bloque entero sólido sobre el que se puede apoyar/pisar? */
  BC.isSupport = (c) => !!c && !!B[c.type].top;

  /* ---------- Cajas AABB (coordenadas locales de celda 0..1) ---------- */
  const FULL = [0, 0, 0, 1, 1, 1];
  /** Convierte una caja definida "en el suelo" a la orientación del soporte `att` */
  function toAtt(b, att) {
    const [x0, y0, z0, x1, y1, z1] = b;
    const m = (x, y, z) => {
      switch (att) {
        case 2: return [x, 1 - y, z];
        case 0: return [1 - y, x, z];
        case 1: return [y, x, z];
        case 4: return [x, z, 1 - y];
        case 5: return [x, z, y];
        default: return [x, y, z];
      }
    };
    const a = m(x0, y0, z0), c = m(x1, y1, z1);
    return [Math.min(a[0], c[0]), Math.min(a[1], c[1]), Math.min(a[2], c[2]),
            Math.max(a[0], c[0]), Math.max(a[1], c[1]), Math.max(a[2], c[2])];
  }
  /** Losa fina de puerta/trampilla pegada al lado `f` */
  function slab(f, th) {
    const o = 1 - th;
    return [[o, 0, 0, 1, 1, 1], [0, 0, 0, th, 1, 1], null, null, [0, 0, o, 1, 1, 1], [0, 0, 0, 1, 1, th]][f];
  }

  /** Caja de selección/colisión de una celda */
  BC.cellBox = (c) => {
    const d = B[c.type];
    switch (d.kind) {
      case 'dust': return [0, 0, 0, 1, 0.12, 1];
      case 'plate': return [0.06, 0, 0.06, 0.94, c.on ? 0.03 : 0.06, 0.94];
      case 'repeater': case 'comparator': return [0, 0, 0, 1, 0.14, 1];
      case 'torch': {
        const att = c.att == null ? 3 : c.att;
        if (att === 3) return [0.38, 0, 0.38, 0.62, 0.7, 0.62];
        return toAtt([0.38, 0.0, 0.38, 0.62, 0.7, 0.62], att).map((v, i) => v + (i % 3 === 1 ? 0 : 0));
      }
      case 'lever': return toAtt([0.25, 0, 0.25, 0.75, 0.75, 0.75], c.att == null ? 3 : c.att);
      case 'button': return toAtt([0.31, 0, 0.375, 0.69, c.on ? 0.06 : 0.125, 0.625], c.att == null ? 3 : c.att);
      case 'door': case 'door_top': {
        const f = c.face == null ? 5 : c.face;
        return c.open ? slab(BC.rotCW(f), 0.19) : slab(f, 0.19);
      }
      case 'trapdoor': {
        const f = c.face == null ? 5 : c.face;
        return c.open ? slab(f, 0.19) : [0, 0, 0, 1, 0.19, 1];
      }
      default: return FULL;
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
