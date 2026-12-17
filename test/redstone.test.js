/* Tests del motor de redstone — ejecutar con: node tests/redstone.test.js */
const assert = require('assert');
require('../js/util.js'); require('../js/blocks.js'); require('../js/world.js'); require('../js/redstone.js');
const BC = globalThis.BC;
const { key } = BC;

let passed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('  ok  ', name); }
  catch (e) { console.error('  FAIL', name, '\n      ', e.message); process.exitCode = 1; }
}
function fresh() {
  const w = new BC.World(24, 12, 24);
  w.flatGround('stone');
  const s = new BC.Redstone(w);
  return { w, s, put: (t, x, y, z, o) => { const c = w.place(t, x, y, z, o); assert(c, `no se pudo colocar ${t} en ${x},${y},${z}`); s.settle(); return c; },
           run: (n, ents) => { for (let i = 0; i < n; i++) s.step(ents); } };
}

console.log('Redstone engine');

test('palanca → polvo → lámpara (atenuación 15,14,13)', () => {
  const { w, s, put, run } = fresh();
  const lever = put('lever', 1, 1, 1, { att: 3 });
  const d = [2, 3, 4].map((x) => put('dust', x, 1, 1));
  const lamp = put('lamp', 5, 1, 1);
  assert.strictEqual(lamp.on, false);
  s.use(1, 1, 1);
  assert.deepStrictEqual(d.map((c) => c.lvl), [15, 14, 13]);
  assert.strictEqual(lamp.on, true);
  s.use(1, 1, 1);
  assert.deepStrictEqual(d.map((c) => c.lvl), [0, 0, 0]);
  assert.strictEqual(lamp.on, false);
});

test('el polvo se agota tras 15 bloques', () => {
  const { w, s, put } = fresh();
  put('lever', 1, 1, 1, { att: 3 });
  const d = []; for (let x = 2; x < 20; x++) d.push(put('dust', x, 1, 1));
  s.use(1, 1, 1);
  assert.strictEqual(d[0].lvl, 15); assert.strictEqual(d[14].lvl, 1); assert.strictEqual(d[15].lvl, 0);
});

test('antorcha de pared: se apaga con retardo de 2 ticks al activar su bloque', () => {
  const { w, s, put, run } = fresh();
  put('stone', 3, 1, 1);
  const torch = put('torch', 4, 1, 1, { att: 1 }); // apoyada en el bloque de su izquierda
  const dust = put('dust', 5, 1, 1);
  run(3);
  assert.strictEqual(torch.on, true); assert.strictEqual(dust.lvl, 15);
  put('lever', 3, 2, 1, { att: 3 }); s.use(3, 2, 1); // carga el bloque
  assert.strictEqual(torch.on, true, 'sigue encendida hasta pasar el retardo');
  run(1); assert.strictEqual(torch.on, true);
  run(1); assert.strictEqual(torch.on, false);
  assert.strictEqual(dust.lvl, 0);
  s.use(3, 2, 1); run(2);
  assert.strictEqual(torch.on, true);
});

test('repetidor: retardo 2·delay ticks y regenera señal', () => {
  const { w, s, put, run } = fresh();
  put('lever', 1, 1, 1, { att: 3 });
  put('dust', 2, 1, 1);
  const rep = put('repeater', 3, 1, 1, { face: 0 }); // sale hacia +X
  const after = put('dust', 4, 1, 1);
  const lamp = put('lamp', 5, 1, 1);
  s.use(1, 1, 1);
  assert.strictEqual(rep.on, false);
  run(1); assert.strictEqual(rep.on, false);
  run(1); assert.strictEqual(rep.on, true); assert.strictEqual(after.lvl, 15); assert.strictEqual(lamp.on, true);
  // retardo 4 → 8 ticks
  s.use(1, 1, 1); run(2); assert.strictEqual(rep.on, false);
  s.use(3, 1, 1); s.use(3, 1, 1); s.use(3, 1, 1); assert.strictEqual(rep.delay, 4);
  s.use(1, 1, 1); run(7); assert.strictEqual(rep.on, false); run(1); assert.strictEqual(rep.on, true);
});

test('repetidor: un pulso corto se alarga al retardo', () => {
  const { w, s, put, run } = fresh();
  put('lever', 1, 1, 1, { att: 3 }); put('dust', 2, 1, 1);
  const rep = put('repeater', 3, 1, 1, { face: 0 });
  s.use(1, 1, 1); s.use(1, 1, 1); // pulso de 0 ticks
  run(2); assert.strictEqual(rep.on, true);
  run(2); assert.strictEqual(rep.on, false);
});

test('repetidor bloqueado por otro repetidor lateral', () => {
  const { w, s, put, run } = fresh();
  const rep = put('repeater', 5, 1, 5, { face: 0 });
  const locker = put('repeater', 5, 1, 4, { face: 4 }); // apunta hacia +Z, a un lado del primero
  locker.on = true; s.settle();
  put('lever', 3, 1, 5, { att: 3 });
  s.use(3, 1, 5); run(6);
  assert.strictEqual(rep.on, false, 'bloqueado: no cambia');
});

test('reloj de antorcha (bucle inversor) oscila', () => {
  const { w, s, put, run } = fresh();
  put('stone', 5, 1, 5);
  const torch = put('torch', 6, 1, 5, { att: 1 });
  // el polvo da la vuelta y entra en línea recta por el norte al bloque
  for (const [x, z] of [[7, 5], [8, 5], [8, 4], [8, 3], [7, 3], [6, 3], [5, 3], [5, 4]]) put('dust', x, 1, z);
  const seen = []; for (let i = 0; i < 24; i++) { run(1); seen.push(torch.on ? 1 : 0); }
  assert(seen.includes(1) && seen.includes(0), 'la antorcha oscila: ' + seen.join(''));
  const flips = seen.filter((v, i) => i && v !== seen[i - 1]).length;
  assert(flips >= 4, 'varios ciclos: ' + seen.join(''));
});

test('comparador: modos comparar y restar', () => {
  const { w, s, put, run } = fresh();
  put('lever', 1, 1, 1, { att: 3 });
  put('dust', 2, 1, 1); put('dust', 3, 1, 1);               // nivel 14 en (3,1,1) → 13 en (4)
  const cmp = put('comparator', 4, 1, 1, { face: 0 });
  put('lever', 4, 1, 3, { att: 3 }); // lateral lejano: no conecta
  s.use(1, 1, 1); run(3);
  assert.strictEqual(cmp.lvl, 14);
  // señal lateral desde dust: dust en (4,1,2) lado -Z/+Z
  const side = put('dust', 4, 1, 2); // conecta con la palanca (4,1,3)
  s.use(4, 1, 3); run(3);
  assert.strictEqual(side.lvl, 15);
  assert.strictEqual(cmp.lvl, 0, 'comparar: lateral 15 > trasera 14 → 0');
  s.use(4, 1, 1); run(3); // modo restar
  assert.strictEqual(cmp.mode, 1); assert.strictEqual(cmp.lvl, 0);
  s.use(4, 1, 3); run(3); // apaga el lateral
  assert.strictEqual(cmp.lvl, 14, 'restar sin lateral = trasera');
  s.use(4, 1, 1); run(3); assert.strictEqual(cmp.lvl, 14, 'comparar sin lateral = trasera');
});

test('pistón empuja bloques y se retrae; el sticky los arrastra', () => {
  const { w, s, put, run } = fresh();
  const p = put('piston', 3, 1, 3, { face: 0 });
  put('stone', 4, 1, 3); put('stone', 5, 1, 3);
  const rb = put('rblock', 3, 1, 4);
  run(1); assert.strictEqual(p.ext, false);
  run(1); assert.strictEqual(p.ext, true);
  assert.strictEqual(w.get(4, 1, 3).type, 'piston_head');
  assert.strictEqual(w.get(5, 1, 3).type, 'stone'); assert.strictEqual(w.get(6, 1, 3).type, 'stone');
  w.remove(3, 1, 4); s.settle(); run(2);
  assert.strictEqual(p.ext, false); assert.strictEqual(w.get(4, 1, 3), undefined);
  assert.strictEqual(w.get(6, 1, 3).type, 'stone', 'el normal no arrastra');

  const sp = put('sticky', 3, 1, 8, { face: 0 });
  put('stone', 4, 1, 8); put('rblock', 3, 1, 9);
  run(2); assert.strictEqual(sp.ext, true); assert.strictEqual(w.get(5, 1, 8).type, 'stone');
  w.remove(3, 1, 9); s.settle(); run(2);
  assert.strictEqual(w.get(4, 1, 8).type, 'stone', 'el sticky devuelve el bloque');
  assert.strictEqual(w.get(5, 1, 8), undefined);
});

test('pistón: no empuja más de 12 bloques ni obsidiana', () => {
  const { w, s, put, run } = fresh();
  const p = put('piston', 1, 1, 3, { face: 0 });
  for (let x = 2; x < 15; x++) put('stone', x, 1, 3); // 13 bloques
  put('rblock', 1, 1, 4); run(4);
  assert.strictEqual(p.ext, false);
  const q = put('piston', 1, 1, 8, { face: 0 }); put('obsidian', 2, 1, 8); put('rblock', 1, 1, 9); run(4);
  assert.strictEqual(q.ext, false);
});

test('pistón destruye componentes y cascada de soporte', () => {
  const { w, s, put, run } = fresh();
  put('piston', 1, 1, 3, { face: 0 });
  put('stone', 2, 1, 3); const d = put('dust', 2, 2, 3);
  put('rblock', 1, 1, 4); run(3);
  assert.strictEqual(w.get(3, 1, 3).type, 'stone');
  assert.strictEqual(w.get(2, 2, 3), undefined, 'el polvo se cae al perder el soporte');
});

test('puerta y trampilla se abren con señal; clic las alterna', () => {
  const { w, s, put } = fresh();
  const door = put('door', 6, 1, 6, { face: 5 });
  assert.strictEqual(w.get(6, 2, 6).type, 'door_top');
  put('lever', 4, 1, 6, { att: 3 }); put('dust', 5, 1, 6);
  s.use(4, 1, 6); assert.strictEqual(door.open, true);
  s.use(4, 1, 6); assert.strictEqual(door.open, false);
  s.use(6, 2, 6); assert.strictEqual(door.open, true, 'clic en la mitad superior');
  w.remove(6, 1, 6); assert.strictEqual(w.get(6, 2, 6), undefined);
});

test('botón: pulso de 20 ticks; placa: activa con personaje y se suelta', () => {
  const { w, s, put, run } = fresh();
  const btn = put('button', 2, 1, 2, { att: 3 }); const lamp = put('lamp', 3, 1, 2);
  s.use(2, 1, 2); assert.strictEqual(lamp.on, true);
  run(19); assert.strictEqual(btn.on, true); run(1); assert.strictEqual(btn.on, false);
  assert.strictEqual(lamp.on, false);
  const plate = put('plate', 8, 1, 8); const door = put('door', 9, 1, 8, { face: 5 });
  const ents = new Set([key(8, 1, 8)]);
  run(1, ents); assert.strictEqual(plate.on, true); assert.strictEqual(door.open, true);
  run(5, new Set()); assert.strictEqual(plate.on, true, 'retardo de liberación');
  run(10, new Set()); assert.strictEqual(plate.on, false); assert.strictEqual(door.open, false);
});

test('soportes: quitar el suelo elimina el polvo; snapshot/restore', () => {
  const { w, s, put } = fresh();
  w.place('stone', 4, 1, 4); const snap = w.snapshot(), st = s.snapshot();
  const d = put('dust', 4, 2, 4);
  w.remove(4, 1, 4); assert.strictEqual(w.get(4, 2, 4), undefined);
  w.restore(snap); s.restore(st);
  assert.strictEqual(w.get(4, 1, 4).type, 'stone'); assert.strictEqual(w.get(4, 2, 4), undefined);
});

test('escalones: el polvo sube y baja bloques', () => {
  const { w, s, put } = fresh();
  put('lever', 1, 1, 1, { att: 3 }); put('dust', 2, 1, 1);
  put('stone', 3, 1, 1); const up = put('dust', 3, 2, 1);
  put('stone', 4, 1, 1); // dust (4,2,1)
  const up2 = put('dust', 4, 2, 1);
  s.use(1, 1, 1);
  assert.strictEqual(up.lvl, 14); assert.strictEqual(up2.lvl, 13);
  // un bloque encima del polvo inferior corta el escalón
  put('stone', 2, 2, 1);
  assert.strictEqual(up.lvl, 0);
});

console.log(`\n${passed} tests OK`);
