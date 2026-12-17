/* ============================================================
 * redstone.js — simulación de redstone por ticks (1 tick = 1/20 s)
 *
 * Todo el estado vive en las celdas del mundo (lvl, on, pend, ext...),
 * así que guardar/restaurar el mundo guarda también el circuito.
 *
 *  - Polvo: se propaga al instante (15 → 0, -1 por bloque), con escalones.
 *  - Antorcha: invierte, retardo 2 ticks. Repetidor: 2·delay ticks (con bloqueo).
 *  - Comparador: modos comparar / restar, retardo 2 ticks.
 *  - Pistón: extiende/retrae tras 2 ticks, empuja hasta 12 bloques.
 *  - Puertas, trampillas y lámparas reaccionan a la señal recibida.
 *  - Botón: pulso de 20 ticks. Placa: activa mientras haya un personaje encima.
 * ============================================================ */
(function (root) {
  const BC = (root.BC = root.BC || {});
  const { DV, key, unkey, perp, HORIZ } = BC;
  const B = BC.BLOCKS;
  const kindOf = (c) => B[c.type].kind;

  /** ¿Un polvo con máscara de conexiones `m` alimenta al vecino en la dirección `d`? */
  function dustPowers(m, d) {
    if (d === 3) return true; // siempre alimenta el bloque de debajo
    if (d === 2) return false;
    let n = 0, last = -1;
    for (const h of HORIZ) if (m & (1 << h)) { n++; last = h; }
    if (n === 0) return true; // punto: alimenta los 4 lados
    if (n === 1) return d === last || d === (last ^ 1); // línea recta
    return !!(m & (1 << d));
  }

  class Redstone {
    constructor(world) { this.world = world; this.tick = 0; }
    snapshot() { return { tick: this.tick }; }
    restore(s) { this.tick = s.tick; }

    /* ---------- Emisión de señal ---------- */
    /** Nivel (0-15) que la celda `c` entrega a su vecino en la dirección `d` */
    emit(c, d) {
      switch (kindOf(c)) {
        case 'lever': case 'button': case 'plate': return c.on ? 15 : 0;
        case 'torch': return c.on && d !== c.att ? 15 : 0;
        case 'cube': return c.type === 'rblock' ? 15 : 0;
        case 'repeater': return c.on && d === c.face ? 15 : 0;
        case 'comparator': return d === c.face ? c.lvl : 0;
        case 'dust': return c.lvl > 0 && dustPowers(c.m || 0, d) ? c.lvl : 0;
        default: return 0;
      }
    }
    /** ¿Esa emisión es "fuerte" (carga el bloque sobre el que apunta)? */
    isStrong(c, d) {
      switch (kindOf(c)) {
        case 'lever': case 'button': return d === c.att;
        case 'plate': return d === 3;
        case 'torch': return d === 2;
        case 'repeater': case 'comparator': return true;
        default: return false;
      }
    }
    /** Máxima señal que reciben las caras del bloque (x,y,z) (fuerte o débil) */
    anyIn(x, y, z) {
      let best = 0;
      for (let e = 0; e < 6; e++) {
        const v = DV[e], m = this.world.get(x + v[0], y + v[1], z + v[2]);
        if (m) { const l = this.emit(m, e ^ 1); if (l > best) best = l; }
      }
      return best;
    }
    /** Solo señal fuerte (la única que el polvo recoge de un bloque) */
    strongIn(x, y, z) {
      let best = 0;
      for (let e = 0; e < 6; e++) {
        const v = DV[e], m = this.world.get(x + v[0], y + v[1], z + v[2]);
        if (m && this.isStrong(m, e ^ 1)) { const l = this.emit(m, e ^ 1); if (l > best) best = l; }
      }
      return best;
    }
    /** Señal que recibe un mecanismo en (x,y,z), ignorando la cara `skip` */
    recv(x, y, z, skip = -1) {
      let best = 0;
      for (let e = 0; e < 6; e++) {
        if (e === skip) continue;
        const v = DV[e], nx = x + v[0], ny = y + v[1], nz = z + v[2], m = this.world.get(nx, ny, nz);
        if (!m) continue;
        const l = BC.isConductor(m) ? this.anyIn(nx, ny, nz) : this.emit(m, e ^ 1);
        if (l > best) best = l;
      }
      return best;
    }
    /** Entrada de un repetidor/comparador desde el vecino en dirección `e` */
    input(x, y, z, e) {
      const v = DV[e], nx = x + v[0], ny = y + v[1], nz = z + v[2], m = this.world.get(nx, ny, nz);
      if (!m) return 0;
      return BC.isConductor(m) ? this.anyIn(nx, ny, nz) : this.emit(m, e ^ 1);
    }
    sideInput(x, y, z, e) {
      const v = DV[e], m = this.world.get(x + v[0], y + v[1], z + v[2]);
      return m && !BC.isConductor(m) ? this.emit(m, e ^ 1) : 0;
    }

    /* ---------- Polvo de redstone ---------- */
    /** ¿El polvo en (x,y,z) se conecta con la dirección horizontal h? */
    connects(x, y, z, h) {
      const w = this.world, v = DV[h], nx = x + v[0], ny = y + v[1], nz = z + v[2], n = w.get(nx, ny, nz);
      if (n) {
        const d = B[n.type];
        if (d.kind === 'dust') return true;
        if (d.kind === 'repeater' || d.kind === 'comparator') return n.face === h || n.face === (h ^ 1);
        if (d.emitter) return true;
      }
      const conductor = BC.isConductor(n);
      if (conductor && !w.isConductor(x, y + 1, z) && this.dustAt(nx, ny + 1, nz)) return true; // escalón arriba
      if (!conductor && this.dustAt(nx, ny - 1, nz)) return true; // escalón abajo
      return false;
    }
    dustAt(x, y, z) { const c = this.world.get(x, y, z); return c && kindOf(c) === 'dust' ? c : null; }

    computeMasks() {
      const w = this.world;
      w.cells.forEach((c, k) => {
        if (kindOf(c) !== 'dust') return;
        const [x, y, z] = unkey(k);
        let m = 0;
        for (const h of HORIZ) if (this.connects(x, y, z, h)) m |= 1 << h;
        if (c.m !== m) { c.m = m; w.touch(k); }
      });
    }

    /** Recalcula todos los niveles de polvo (propagación instantánea) */
    computeDust() {
      const w = this.world, dust = [];
      w.cells.forEach((c, k) => { if (kindOf(c) === 'dust') dust.push({ k, c, lvl: 0, nb: [] }); });
      const byKey = new Map(dust.map((o) => [o.k, o]));
      for (const o of dust) {
        const [x, y, z] = unkey(o.k);
        // Entrada directa de fuentes
        for (let e = 0; e < 6; e++) {
          const v = DV[e], nx = x + v[0], ny = y + v[1], nz = z + v[2], m = w.get(nx, ny, nz);
          if (!m || kindOf(m) === 'dust') continue;
          const l = BC.isConductor(m) ? this.strongIn(nx, ny, nz) : this.emit(m, e ^ 1);
          if (l > o.lvl) o.lvl = l;
        }
        // Vecinos de polvo de los que puede tomar señal
        const upFree = !w.isConductor(x, y + 1, z);
        for (const h of HORIZ) {
          const v = DV[h], nx = x + v[0], ny = y + v[1], nz = z + v[2], n = w.get(nx, ny, nz);
          const cond = BC.isConductor(n);
          let q;
          if ((q = byKey.get(key(nx, ny, nz)))) o.nb.push(q);
          if (cond && upFree && (q = byKey.get(key(nx, ny + 1, nz)))) o.nb.push(q);
          if (!cond && (q = byKey.get(key(nx, ny - 1, nz)))) o.nb.push(q);
        }
      }
      for (let it = 0; it < 40; it++) {
        let ch = false;
        for (const o of dust) for (const q of o.nb) if (q.lvl - 1 > o.lvl) { o.lvl = q.lvl - 1; ch = true; }
        if (!ch) break;
      }
      for (const o of dust) if (o.c.lvl !== o.lvl) { o.c.lvl = o.lvl; w.touch(o.k); }
    }

    /* ---------- Componentes ---------- */
    supportPowered(x, y, z, c) {
      const v = DV[c.att == null ? 3 : c.att], sx = x + v[0], sy = y + v[1], sz = z + v[2];
      return this.world.isConductor(sx, sy, sz) && this.anyIn(sx, sy, sz) > 0;
    }
    locked(x, y, z, c) {
      for (const s of perp(c.face)) {
        const v = DV[s], m = this.world.get(x + v[0], y + v[1], z + v[2]);
        if (!m || m.face !== (s ^ 1)) continue;
        if ((m.type === 'repeater' && m.on) || (m.type === 'comparator' && m.lvl > 0)) return true;
      }
      return false;
    }
    cmpOut(x, y, z, c) {
      const rear = this.input(x, y, z, c.face ^ 1);
      const [a, b] = perp(c.face);
      const side = Math.max(this.sideInput(x, y, z, a), this.sideInput(x, y, z, b));
      return c.mode === 0 ? (rear >= side ? rear : 0) : Math.max(rear - side, 0);
    }

    /** Programa cambios en los componentes cuya entrada ha cambiado */
    evaluate() {
      const w = this.world, t = this.tick;
      const list = [];
      w.cells.forEach((c, k) => { if (B[c.type].comp) list.push([k, c]); });
      for (const [k, c] of list) {
        const [x, y, z] = unkey(k);
        switch (kindOf(c)) {
          case 'torch':
            if (c.on === this.supportPowered(x, y, z, c) && !c.pend) c.pend = t + 2;
            break;
          case 'repeater': {
            if (c.pend || this.locked(x, y, z, c)) break;
            const inp = this.input(x, y, z, c.face ^ 1) > 0;
            if (c.on !== inp) c.pend = t + 2 * c.delay;
            break;
          }
          case 'comparator':
            if (!c.pend && this.cmpOut(x, y, z, c) !== c.lvl) c.pend = t + 2;
            break;
          case 'piston':
            if (!c.pend && c.ext !== this.recv(x, y, z, c.face) > 0) c.pend = t + 2;
            break;
          case 'door': case 'trapdoor': {
            let pw = this.recv(x, y, z) > 0;
            if (!pw && c.type === 'door') pw = this.recv(x, y + 1, z) > 0;
            if (pw !== c.pw) { c.pw = pw; c.open = pw; w.touch(k); if (c.type === 'door') w.touch(key(x, y + 1, z)); }
            break;
          }
          default: break;
        }
      }
      // Lámparas (no son "comp" pero reaccionan a la señal)
      w.cells.forEach((c, k) => {
        if (c.type !== 'lamp') return;
        const [x, y, z] = unkey(k);
        const on = this.recv(x, y, z) > 0;
        if (on !== c.on) { c.on = on; w.touch(k); }
      });
    }

    /** Recalcula el circuito tras un cambio externo (clic, colocar bloque...) */
    settle() { this.computeMasks(); this.computeDust(); this.evaluate(); }

    /** Ejecuta los eventos programados que vencen en este tick */
    fire() {
      const w = this.world, t = this.tick, due = [];
      w.cells.forEach((c, k) => { if (c.pend && c.pend <= t) due.push([k, c]); });
      const apply = [], pistons = [];
      for (const [k, c] of due) {
        const [x, y, z] = unkey(k);
        c.pend = 0;
        switch (kindOf(c)) {
          case 'torch': apply.push([k, c, 'on', !this.supportPowered(x, y, z, c)]); break;
          case 'button': apply.push([k, c, 'on', false]); break;
          case 'repeater':
            if (!this.locked(x, y, z, c)) {
              const inp = this.input(x, y, z, c.face ^ 1) > 0;
              apply.push([k, c, 'on', c.on ? inp : true]); // un pulso corto se alarga
            }
            break;
          case 'comparator': apply.push([k, c, 'lvl', this.cmpOut(x, y, z, c)]); break;
          case 'piston': pistons.push([k, x, y, z, c]); break;
          default: break;
        }
      }
      for (const [k, c, f, v] of apply) if (c[f] !== v) { c[f] = v; w.touch(k); }
      for (const [k, x, y, z, c] of pistons) {
        const want = this.recv(x, y, z, c.face) > 0;
        if (want && !c.ext) this.extend(k, x, y, z, c);
        else if (!want && c.ext) this.retract(k, x, y, z, c);
      }
    }

    /** Placas de presión: `ents` es un Set de claves de celda con personajes encima */
    plates(ents) {
      const w = this.world, t = this.tick;
      w.cells.forEach((c, k) => {
        if (c.type !== 'plate') return;
        if (ents && ents.has(k)) { c.hold = t + 10; if (!c.on) { c.on = true; w.touch(k); } }
        else if (c.on && t >= c.hold) { c.on = false; w.touch(k); }
      });
    }

    /** Avanza un tick */
    step(ents) {
      this.tick++;
      this.fire();
      this.plates(ents);
      this.settle();
    }

    /* ---------- Pistones ---------- */
    extend(k, x, y, z, c) {
      const w = this.world, f = c.face, v = DV[f], chain = [];
      let cx = x + v[0], cy = y + v[1], cz = z + v[2], destroy = null;
      for (;;) {
        if (!w.inBounds(cx, cy, cz)) return false;
        const t = w.get(cx, cy, cz);
        if (!t) break;
        const d = B[t.type];
        if (d.destroyable) { destroy = [cx, cy, cz]; break; }
        if (d.immovable || (d.kind === 'piston' && t.ext)) return false;
        chain.push([cx, cy, cz]);
        if (chain.length > 12) return false;
        cx += v[0]; cy += v[1]; cz += v[2];
      }
      if (destroy) w.remove(destroy[0], destroy[1], destroy[2]);
      for (let i = chain.length - 1; i >= 0; i--) {
        const [px, py, pz] = chain[i];
        w.move(px, py, pz, px + v[0], py + v[1], pz + v[2]);
      }
      const hx = x + v[0], hy = y + v[1], hz = z + v[2];
      w.put(hx, hy, hz, { type: 'piston_head', face: f, sticky: !!B[c.type].sticky });
      c.ext = true; c.at = this.tick; w.touch(k);
      for (const [px, py, pz] of chain) w.checkAround(px, py, pz);
      w.checkAround(hx, hy, hz);
      return true;
    }
    retract(k, x, y, z, c) {
      const w = this.world, f = c.face, v = DV[f];
      const hx = x + v[0], hy = y + v[1], hz = z + v[2];
      w.del(hx, hy, hz);
      c.ext = false; c.at = this.tick; w.touch(k);
      if (B[c.type].sticky) {
        const gx = hx + v[0], gy = hy + v[1], gz = hz + v[2], g = w.get(gx, gy, gz);
        if (g) {
          const d = B[g.type];
          if (!d.immovable && !d.destroyable && !(d.kind === 'piston' && g.ext)) {
            w.move(gx, gy, gz, hx, hy, hz);
            w.checkAround(gx, gy, gz);
          }
        }
      }
      w.checkAround(hx, hy, hz);
    }

    /* ---------- Interacción ---------- */
    /** Interacción de un jugador/personaje con el bloque (palanca, botón, puerta...) */
    use(x, y, z) {
      let c = this.world.get(x, y, z);
      if (!c) return false;
      if (c.type === 'door_top') { y--; c = this.world.get(x, y, z); }
      const k = key(x, y, z);
      switch (kindOf(c)) {
        case 'lever': c.on = !c.on; break;
        case 'button': if (c.on) return true; c.on = true; c.pend = this.tick + 20; break;
        case 'door': case 'trapdoor': c.open = !c.open; this.world.touch(key(x, y + 1, z)); break;
        case 'repeater': c.delay = (c.delay % 4) + 1; break;
        case 'comparator': c.mode ^= 1; break;
        default: return false;
      }
      this.world.touch(k);
      this.settle();
      return true;
    }

    /** Nivel de señal (0-15) de una celda, para HUD y sondas del timeline */
    levelOf(c) {
      if (!c) return 0;
      switch (kindOf(c)) {
        case 'dust': case 'comparator': return c.lvl;
        case 'torch': case 'lever': case 'button': case 'plate': case 'repeater': case 'lamp': return c.on ? 15 : 0;
        case 'piston': return c.ext ? 15 : 0;
        case 'door': case 'trapdoor': return c.open ? 15 : 0;
        case 'cube': return c.type === 'rblock' ? 15 : 0;
        default: return 0;
      }
    }
  }

  BC.Redstone = Redstone;
})(typeof window !== 'undefined' ? window : globalThis);
