/* ============================================================
 * demo.js — escena de ejemplo que se carga al abrir la aplicación
 * ============================================================ */
(function (root) {
  const BC = (root.BC = root.BC || {});

  BC.buildDemo = (app) => {
    const w = app.world, P = (t, x, y, z, o) => w.place(t, x, y, z, o);

    /* 1) Palanca → polvo → lámpara */
    P('lever', 14, 1, 14, { att: 3 });
    for (let x = 15; x <= 18; x++) P('dust', x, 1, 14);
    P('lamp', 19, 1, 14);

    /* 2) Reloj de antorcha que mueve un pistón pegajoso */
    P('stone', 26, 1, 16); P('torch', 27, 1, 16, { att: 1 });
    for (const [x, z] of [[28, 16], [29, 16], [29, 15], [29, 14], [28, 14], [27, 14], [26, 14], [26, 15], [25, 14]]) P('dust', x, 1, z);
    P('sticky', 24, 1, 14, { face: 5 }); P('planks', 24, 1, 13);

    /* 3) Palanca → repetidor (retardo 4) → trampilla */
    P('lever', 14, 1, 10, { att: 3 }); P('dust', 15, 1, 10);
    const rep = P('repeater', 16, 1, 10, { face: 0 }); rep.delay = 4;
    P('dust', 17, 1, 10); P('trapdoor', 18, 1, 10, { face: 5 });
    P('glowstone', 20, 1, 10);

    /* 4) Placa de presión → polvo → puerta */
    P('plate', 18, 1, 17);
    for (const [x, z] of [[19, 17], [20, 17], [21, 17], [21, 18], [21, 19], [21, 20], [20, 20], [19, 20]]) P('dust', x, 1, z);
    P('door', 18, 1, 20, { face: 5 });
    for (const y of [1, 2, 3]) P('bricks', 17, y, 20);
    P('bricks', 18, 3, 20); P('bricks', 19, 3, 20);

    /* 5) Botón → lámpara */
    P('button', 28, 1, 22, { att: 3 }); P('lamp', 29, 1, 22);

    /* Decoración */
    for (let y = 1; y <= 4; y++) P('log', 12, y, 18);
    for (const [x, y, z] of [[11, 4, 18], [13, 4, 18], [12, 4, 17], [12, 4, 19], [12, 5, 18]]) P('glass', x, y, z);
    for (let x = 30; x <= 34; x++) P('cobble', x, 1, 27);
    P('glowstone', 32, 2, 27); P('obsidian', 22, 1, 24);

    /* Personajes: Steve (preset 4) bien visible en el centro de la demo */
    const steve = BC.newCharacter(1, 4, 16.5, 1, 16.5); // preset 4 = Steve
    steve.name = 'Steve';
    steve.skin = { type: 'preset', skin: '#c59b7c', hair: '#3b2a1a', shirt: '#3b6ea5', pants: '#2b3b8f' };

    const miner = BC.newCharacter(2, 1, 26.5, 1, 24.5);
    miner.name = 'Miner';

    // Keyframes para que Steve se mueva y sea fácilmente visible
    steve.kfs = [
      { t: 0, x: 16.5, y: 1, z: 16.5, anim: 'idle' },
      { t: 1.6, x: 18.5, y: 1.0625, z: 17.5, anim: 'walk' },
      { t: 2.8, x: 18.5, y: 1.0625, z: 17.5, anim: 'idle' },
      { t: 3.8, x: 18.5, y: 1, z: 23.5, anim: 'run' },
      { t: 4.8, x: 18.5, y: 1, z: 25.5, anim: 'jump' },
      { t: 6.8, x: 18.5, y: 1, z: 25.5, anim: 'wave' }
    ];
    miner.kfs.push(
      { t: 1.4, x: 28.5, y: 1, z: 23.5, anim: 'walk' },
      { t: 2.4, x: 28.5, y: 1, z: 23.5, anim: 'idle' },
      { t: 3.6, x: 31.5, y: 1, z: 25.5, anim: 'run' },
      { t: 4.4, x: 33.5, y: 1, z: 25.5, anim: 'jump' },
      { t: 6.4, x: 33.5, y: 1, z: 25.5, anim: 'wave' });
    app.chars = [steve, miner]; app.nextId = 3; app.selChar = 1;
    app.events = [{ t: 10, k: 'use', c: 1, x: 14, y: 1, z: 14 }, { t: 30, k: 'use', c: 2, x: 28, y: 1, z: 22 }];
    app.duration = 12;

    /* Sondas de ejemplo */
    const key = BC.key;
    app.probes = [
      { k: key(19, 1, 14), name: 'Lamp 19,1,14' }, { k: key(27, 1, 16), name: 'Torch 27,1,16' }, { k: key(18, 1, 20), name: 'Door 18,1,20' },
    ];
    app.probeData = new Map(app.probes.map((p) => [p.k, []]));

    /* Cámara apuntando hacia la zona de Steve */
    app.view.camera.position.set(22, 10, 28); app.view.cam.yaw = 0.6; app.view.cam.pitch = -0.45;
  };
})(typeof window !== 'undefined' ? window : globalThis);
