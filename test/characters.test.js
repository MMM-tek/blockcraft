// Tests de la pose de personajes (puros, sin navegador): node test/characters.test.js
const fs = require('fs'), vm = require('vm');
globalThis.THREE = {};
for (const f of ['util', 'characters']) vm.runInThisContext(fs.readFileSync(__dirname + '/../js/' + f + '.js', 'utf8'), { filename: f });
const BC = globalThis.BC; let fails = 0;
const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) fails++; };
const near = (a, b, e = 1e-6) => Math.abs(a - b) < e;

const ch = BC.newCharacter(1, 0, 0, 0, 0);
ch.kfs.push({ t: 2, x: 0, y: 0, z: 8, anim: 'walk' });
let p = BC.charPose(ch, 1, []);
ok(near(p.z, 4) && p.anim === 'walk', 'camina a velocidad constante');
ch.kfs[1].p = { ease: 'in' }; p = BC.charPose(ch, 1, []);
ok(near(p.z, 2), 'ease "in" arranca lento (u²)');
ch.kfs[1].p = { stride: 8.4 }; const ph1 = BC.charPose(ch, 2.5, []).phase;
ch.kfs[1].p = {}; const ph0 = BC.charPose(ch, 2.5, []).phase;
ok(near(ph1, ph0 * 2), 'stride por keyframe escala la fase de zancada');
ok(BC.speedOf(ch, 'walk') === 4.3, 'velocidad por defecto');
ch.gait = { walkSpeed: 2 }; ok(BC.speedOf(ch, 'walk') === 2 && BC.speedOf(ch, 'run') === 8, 'gait personalizado');
// giro suave
ch.kfs.push({ t: 4, x: 8, y: 0, z: 8, anim: 'walk' });
const y0 = BC.charPose(ch, 2.0, []).yaw, y1 = BC.charPose(ch, 2.1, []).yaw, y2 = BC.charPose(ch, 2.5, []).yaw;
ok(near(y0, 0) && y1 > 0 && y1 < y2 && near(y2, Math.PI / 2), 'giro suave hacia la nueva dirección');
// huesos
ch.bones = { armR: [{ t: 0, rx: 0, ry: 0, rz: 0, interp: 'linear' }, { t: 2, rx: 90, ry: 0, rz: 0, interp: 'linear' }, { t: 3, rx: 0, ry: 0, rz: 0, interp: 'step' }] };
ok(near(BC.evalTrack(ch.bones.armR, 1)[0], 45), 'interpolación lineal');
ok(near(BC.evalTrack(ch.bones.armR, 5)[0], 0) && near(BC.evalTrack(ch.bones.armR, -1)[0], 0), 'mantiene valores fuera de rango');
ch.bones.armR[0].interp = 'step'; ok(BC.evalTrack(ch.bones.armR, 1)[0] === 0, 'interpolación escalón');
ch.bones.armR[0].interp = 'smooth'; ok(near(BC.evalTrack(ch.bones.armR, 1)[0], 45) && BC.evalTrack(ch.bones.armR, 0.5)[0] < 22.5, 'interpolación suave');
p = BC.charPose(ch, 2, []); ok(near(p.bones.armR[0], Math.PI / 2) && !p.bones.head, 'bones en radianes y solo los animados');
ok(BC.evalTrack([], 1) === null, 'pista vacía = null');
// salto
const j = BC.newCharacter(2, 0, 0, 0, 0); j.kfs.push({ t: 1, x: 0, y: 0, z: 0, anim: 'jump', p: { jumpH: 2.5 } });
ok(near(BC.charPose(j, 0.5, []).y, 2.5), 'altura de salto configurable');
console.log(fails ? fails + ' fallos' : 'Todo OK'); process.exit(fails ? 1 : 0);
