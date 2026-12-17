/* ============================================================
 * world.js — rejilla de bloques (datos puros, sin dependencias de Three)
 * Cada celda es un objeto plano: { type, face, att, on, lvl, ... }
 * ============================================================ */
(function (root) {
  const BC = (root.BC = root.BC || {});
  const { DV, key, unkey } = BC;

  class World {
    constructor(w = 40, h = 24, d = 40) {
      this.w = w; this.h = h; this.d = d;
      this.cells = new Map();
      /** Claves modificadas desde la última sincronización del render */
      this.changed = new Set();
      this.allDirty = true;
    }

    inBounds(x, y, z) { return x >= 0 && y >= 0 && z >= 0 && x < this.w && y < this.h && z < this.d; }
    get(x, y, z) { return this.cells.get(key(x, y, z)); }
    getK(k) { return this.cells.get(k); }
    touch(k) { this.changed.add(k); }

    /** Escritura "cruda": no valida nada */
    put(x, y, z, cell) { const k = key(x, y, z); this.cells.set(k, cell); this.changed.add(k); return cell; }
    del(x, y, z) { const k = key(x, y, z); this.cells.delete(k); this.changed.add(k); }

    isConductor(x, y, z) { return BC.isConductor(this.get(x, y, z)); }
    isSupport(x, y, z) { return BC.isSupport(this.get(x, y, z)); }

    /** ¿Puede existir el componente `c` en (x,y,z) con su soporte actual? */
    supported(c, x, y, z) {
      const d = BC.BLOCKS[c.type];
      const at = (dir) => { const v = DV[dir]; return this.isSupport(x + v[0], y + v[1], z + v[2]); };
      switch (d.needs) {
        case 'floor': return at(3);
        case 'side': return c.att === 3 ? at(3) : c.att !== 2 && c.att != null && at(c.att);
        case 'any': return c.att != null && at(c.att);
        default: return true;
      }
    }

    /**
     * Intenta colocar un bloque. opts: { face, att }.
     * Devuelve la celda creada o null si no es válido.
     */
    place(type, x, y, z, opts = {}) {
      const d = BC.BLOCKS[type];
      if (!d || !this.inBounds(x, y, z) || this.get(x, y, z)) return null;
      const c = { type };
      switch (d.kind) {
        case 'dust': c.lvl = 0; break;
        case 'torch': c.att = opts.att == null ? 3 : opts.att; c.on = true; c.pend = 0; break;
        case 'lever': case 'button': c.att = opts.att == null ? 3 : opts.att; c.on = false; c.pend = 0; break;
        case 'plate': c.on = false; c.hold = 0; break;
        case 'repeater': c.face = opts.face == null ? 5 : opts.face; c.delay = 1; c.on = false; c.pend = 0; break;
        case 'comparator': c.face = opts.face == null ? 5 : opts.face; c.mode = 0; c.lvl = 0; c.pend = 0; break;
        case 'piston': c.face = opts.face == null ? 2 : opts.face; c.ext = false; c.pend = 0; c.at = -99; break;
        case 'door': c.face = opts.face == null ? 5 : opts.face; c.open = false; c.pw = false; break;
        case 'trapdoor': c.face = opts.face == null ? 5 : opts.face; c.open = false; c.pw = false; break;
        case 'lamp': c.on = false; break;
        default: break;
      }
      if (!this.supported(c, x, y, z)) return null;
      if (d.kind === 'door') {
        if (!this.inBounds(x, y + 1, z) || this.get(x, y + 1, z)) return null;
        this.put(x, y + 1, z, { type: 'door_top' });
      }
      return this.put(x, y, z, c);
    }

    /** Quita el bloque de (x,y,z) (y sus piezas asociadas). Devuelve el tipo quitado o null. */
    remove(x, y, z) {
      const c = this.get(x, y, z);
      if (!c) return null;
      const t = c.type;
      if (t === 'door_top') return this.remove(x, y - 1, z);
      if (t === 'door') this.del(x, y + 1, z);
      if (t === 'piston_head') {
        const v = DV[c.face], b = this.get(x - v[0], y - v[1], z - v[2]);
        if (b && BC.BLOCKS[b.type].kind === 'piston') b.ext = false;
        this.touch(key(x - v[0], y - v[1], z - v[2]));
      }
      if (BC.BLOCKS[t].kind === 'piston' && c.ext) { const v = DV[c.face]; this.del(x + v[0], y + v[1], z + v[2]); }
      this.del(x, y, z);
      this.checkAround(x, y, z);
      if (t === 'door') this.checkAround(x, y + 1, z);
      return t;
    }

    /** Elimina en cascada los componentes que se quedan sin soporte */
    checkAround(x, y, z) {
      for (const v of DV) {
        const nx = x + v[0], ny = y + v[1], nz = z + v[2];
        const c = this.get(nx, ny, nz);
        if (c && BC.BLOCKS[c.type].needs && !this.supported(c, nx, ny, nz)) this.remove(nx, ny, nz);
      }
    }

    /** Mueve una celda (la usan los pistones) */
    move(x, y, z, nx, ny, nz) {
      const c = this.get(x, y, z);
      this.del(x, y, z);
      this.put(nx, ny, nz, c);
    }

    /* ---------- (De)serialización ---------- */
    snapshot() {
      const out = [];
      this.cells.forEach((c, k) => out.push([k, Object.assign({}, c)]));
      return out;
    }
    restore(snap) {
      this.cells.clear();
      for (const [k, c] of snap) this.cells.set(k, Object.assign({}, c));
      this.allDirty = true;
    }
    toJSON() {
      const cells = [];
      this.cells.forEach((c, k) => { const [x, y, z] = unkey(k); cells.push([x, y, z, c]); });
      return { w: this.w, h: this.h, d: this.d, cells };
    }
    fromJSON(o) {
      this.w = o.w; this.h = o.h; this.d = o.d;
      this.cells.clear();
      for (const [x, y, z, c] of o.cells) this.cells.set(key(x, y, z), Object.assign({}, c));
      this.allDirty = true;
    }

    /** Suelo plano inicial */
    flatGround(type = 'grass') {
      for (let x = 0; x < this.w; x++) for (let z = 0; z < this.d; z++) this.put(x, 0, z, { type });
    }

    /**
     * Altura de superficie para colocar un personaje sobre la columna (x,z),
     * buscando desde `fromY` hacia abajo. Devuelve la Y de los pies.
     */
    groundY(x, z, fromY) {
      for (let y = Math.min(fromY, this.h - 1); y >= 0; y--) {
        const c = this.get(x, y, z);
        if (!c) continue;
        if (c.type === 'plate') return y + 0.0625;
        if (BC.isSupport(c)) return y + 1;
      }
      return 0;
    }
  }

  BC.World = World;
})(typeof window !== 'undefined' ? window : globalThis);
