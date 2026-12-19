/* ============================================================
 * i18n.js — interfaz en español e inglés
 * ============================================================ */
(function (root) {
  const BC = (root.BC = root.BC || {});

  const ES = {
    'tl.move': 'Movimiento', 'tl.redstone': 'Redstone', 'tl.addKey': 'Añadir keyframe en el cabezal', 'tl.duplicate': 'Duplicar en el cabezal',
    'bone.head': 'Cabeza', 'bone.body': 'Cuerpo', 'bone.armL': 'Brazo izq.', 'bone.armR': 'Brazo der.', 'bone.legL': 'Pierna izq.', 'bone.legR': 'Pierna der.',
    'interp.linear': 'Interpolación: lineal', 'interp.smooth': 'Interpolación: suave', 'interp.step': 'Interpolación: escalón',
    'ease.linear': 'Aceleración: constante', 'ease.in': 'Aceleración: arranca lento', 'ease.out': 'Aceleración: frena al final', 'ease.inout': 'Aceleración: suave',
    'kf.speed': 'Velocidad (b/s)', 'kf.interp': 'Interpolación', 'kf.ease': 'Aceleración', 'kf.amp': 'Amplitud pasos', 'kf.stride': 'Frecuencia pasos', 'kf.lean': 'Inclinación', 'kf.jumpH': 'Altura salto', 'kf.face': 'Mirar a (°)', 'kf.titleMove': 'Keyframe de movimiento', 'kf.titleBone': 'Keyframe de hueso',
    'pose.title': 'Pose (huesos)', 'pose.key': 'Keyframe aquí', 'pose.hint': 'Mueve el cabezal y ajusta los deslizadores: se crea un keyframe en ese instante. Doble clic en una fila de hueso del timeline también crea uno.',
    'gait.title': 'Movimiento del personaje', 'gait.hint': 'Valores por defecto de este personaje; cada keyframe de movimiento puede sobrescribir amplitud, frecuencia, inclinación, salto y aceleración.', 'gait.reset': 'Restablecer valores',
    'gait.walkSpeed': 'Velocidad andar (b/s)', 'gait.runSpeed': 'Velocidad correr (b/s)', 'gait.jumpSpeed': 'Velocidad salto (b/s)', 'gait.stride': 'Frecuencia pasos', 'gait.walkAmp': 'Amplitud andar', 'gait.runAmp': 'Amplitud correr', 'gait.armSwing': 'Balanceo brazos', 'gait.lean': 'Inclinación al correr', 'gait.bob': 'Rebote al correr', 'gait.jumpH': 'Altura de salto', 'gait.turn': 'Giro (s)', 't.copied': 'Keyframes copiados',
    new: 'Nuevo', save: 'Guardar', load: 'Cargar', export: 'Exportar', vanilla: 'Texturas Vanilla', 'biome.tip': 'Bioma (tinte de la hierba)', 'biome.plains': 'Llanura', 'biome.forest': 'Bosque', 'biome.taiga': 'Taiga', 'biome.savanna': 'Sabana', 'biome.jungle': 'Jungla', 'biome.swamp': 'Pantano', 'biome.badlands': 'Mesa', 'biome.snowy': 'Nevado', live: 'Redstone en vivo', grid: 'Rejilla', signals: 'Ver señal', help: 'Ayuda',
    'live.tip': 'Con el timeline en 0, el redstone se simula en tiempo real mientras editas',
    'signals.tip': 'Muestra el nivel de señal (0-15) sobre cada polvo de redstone',
    'tab.blocks': 'Bloques', 'tab.chars': 'Personajes', 'cat.build': 'Construcción', 'cat.red': 'Redstone y mecanismos',
    rotate: 'Rotar (R)', 'rot.label': 'Orientación',
    'tool.build': 'Construir', 'tool.remove': 'Quitar', 'tool.use': 'Usar', 'tool.probe': 'Sonda', 'tool.waypoint': 'Ruta', 'tool.action': 'Acción',
    'tool.build.tip': 'Clic: colocar bloque · Mayús+clic: quitar (1)', 'tool.remove.tip': 'Clic: quitar bloque (2)',
    'tool.use.tip': 'Clic: activar palanca/botón/puerta, ciclo de repetidor, modo de comparador (3)',
    'tool.probe.tip': 'Clic en un bloque: añadir su señal al timeline (4)',
    'tool.waypoint.tip': 'Clic en el suelo: añade un punto de ruta al personaje seleccionado (5)',
    'tool.action.tip': 'Clic en palanca/botón/puerta: el personaje seleccionado la usa en el instante actual (6)',
    'char.add': '+ Añadir personaje', 'char.name': 'Nombre', 'char.preset': 'Aspecto', 'char.upload': 'Subir skin PNG', 'char.delete': 'Eliminar',
    'char.animate': 'Animar', 'char.wpAnim': 'Movimiento del siguiente punto', 'char.empty': 'Sin personajes',
    'char.animHint': 'Con la herramienta Ruta, haz clic en el suelo: el personaje llegará allí con el movimiento elegido. Arrastra los rombos del timeline para ajustar tiempos.',
    'col.skin': 'Piel', 'col.hair': 'Pelo', 'col.shirt': 'Camiseta', 'col.pants': 'Pantalón', 'preset.custom': 'Personalizado',
    'kf.title': 'Keyframe seleccionado', 'kf.time': 'Tiempo (s)', 'kf.anim': 'Movimiento', 'kf.delete': 'Eliminar keyframe',
    'anim.walk': 'Caminar', 'anim.run': 'Correr', 'anim.jump': 'Saltar', 'anim.idle': 'Quieto', 'anim.wave': 'Saludar',
    'tr.stop': 'Parar y volver a 0 (restaura el estado inicial)', 'tr.stepBack': 'Retroceder 1 tick', 'tr.play': 'Reproducir / pausar (Espacio)',
    'tr.step': 'Avanzar 1 tick (frame)', 'tr.step2': 'Avanzar 1 tick de redstone (2 ticks)',
    rec: '● REC', 'rec.tip': 'Graba en el timeline tus clics y cambios de bloques mientras se reproduce',
    loop: 'Bucle', speed: 'Velocidad', duration: 'Duración (s)', zoom: 'Zoom',
    'tl.events': 'Eventos', 'tl.activity': 'Redstone activo', 'probe.name': 'Sonda',
    'mode.live': 'EN VIVO', 'mode.edit': 'EDICIÓN', 'mode.tl': 'TIMELINE',
    'export.title': 'Exportar animación', 'export.fps': 'Fotogramas/s', 'export.size': 'Tamaño', 'export.format': 'Formato de imagen',
    'export.frames': 'Secuencia (ZIP)', 'export.video': 'Vídeo WebM', 'export.close': 'Cerrar',
    'export.hint': 'La secuencia de imágenes es exacta fotograma a fotograma. El vídeo se graba en tiempo real reproduciendo la escena.',
    'export.working': 'Generando…', 'export.unsupported': 'Este navegador no puede grabar vídeo. Usa la secuencia de imágenes.',
    'help.title': 'Ayuda rápida',
    'help.body': `<ul>
      <li><b>Cámara:</b> mantén el <kbd>botón derecho</kbd> y mueve el ratón para mirar; <kbd>W A S D</kbd> para moverte, <kbd>E</kbd> subir, <kbd>Q</kbd> bajar, <kbd>Espacio</kbd> reproducir/pausar, <kbd>Mayús</kbd> rápido, rueda = velocidad.</li>
      <li><b>Construir:</b> elige un bloque en el panel y haz clic en el mundo. <kbd>R</kbd> rota repetidores, comparadores, pistones, puertas… <kbd>Mayús</kbd>+clic quita.</li>
      <li><b>Redstone:</b> herramienta <i>Usar</i> para palancas, botones y puertas; clic en un repetidor cambia el retardo; en un comparador, el modo comparar/restar. El polvo muestra su intensidad por color (o números con «Ver señal»).</li>
      <li><b>Personajes:</b> pestaña Personajes → añadir. Herramienta <i>Ruta</i>: clic en el suelo para crear keyframes; arrastra los rombos para cambiar los tiempos. Pisar una placa de presión la activa. Con <i>Acción</i> el personaje usa un botón/palanca/puerta en el instante actual.</li>
      <li><b>Timeline:</b> ▶ reproduce; ⏭ avanza un tick; ⏭⏭ un tick de redstone. Con <b>REC</b> activo, tus clics y cambios de bloques se graban como eventos y se repiten siempre igual. ⏹ restaura el estado inicial.</li>
      <li><b>Sondas:</b> herramienta <i>Sonda</i> sobre un bloque para ver su señal a lo largo del tiempo.</li>
      <li><b>Guardar/Cargar:</b> proyecto completo en JSON. <b>Exportar:</b> ZIP de fotogramas o vídeo WebM.</li>
      <li><b>Texturas Vanilla:</b> descarga las texturas oficiales de Minecraft (Bedrock samples de Mojang) y las aplica a los bloques. Sujeto a la EULA de Minecraft.</li></ul>`,
    't.saved': 'Proyecto guardado', 't.loaded': 'Proyecto cargado', 't.badFile': 'Archivo de proyecto no válido', 't.pickChar': 'Primero selecciona o añade un personaje',
    't.noPlace': 'No se puede colocar ahí', 't.wpAdded': 'Punto de ruta añadido', 't.actAdded': 'Acción añadida al timeline', 't.actBad': 'Ese bloque no se puede usar',
    't.probeAdded': 'Sonda añadida al timeline', 't.probeBad': 'Elige un bloque con señal', 't.newConfirm': '¿Empezar un proyecto nuevo? Se perderán los cambios no guardados.',
    't.recOn': 'REC: tus clics se graban en el timeline', 't.exported': 'Exportación terminada', 't.skinBad': 'Skin no válida (usa PNG 64×64)',
    't.vanilla': 'Descargando texturas vanilla…', 't.vanillaDone': 'Texturas vanilla aplicadas', 't.vanillaFail': 'No se pudieron cargar las texturas',
    'hud.signal': 'Señal', 'hud.pos': 'Posición', 'hud.delay': 'retardo', 'hud.mode.0': 'comparar', 'hud.mode.1': 'restar', 'hud.open': 'abierta', 'hud.closed': 'cerrada',
    'hud.ext': 'extendido', 'hud.ret': 'retraído', 'hud.on': 'activado', 'hud.off': 'desactivado',
    'hint.build': 'Clic: colocar · Mayús+clic: quitar · R: rotar',
  };

  const EN = {
    'tl.move': 'Movement', 'tl.redstone': 'Redstone', 'tl.addKey': 'Add keyframe at playhead', 'tl.duplicate': 'Duplicate at playhead',
    'bone.head': 'Head', 'bone.body': 'Body', 'bone.armL': 'Left arm', 'bone.armR': 'Right arm', 'bone.legL': 'Left leg', 'bone.legR': 'Right leg',
    'interp.linear': 'Interpolation: linear', 'interp.smooth': 'Interpolation: smooth', 'interp.step': 'Interpolation: step',
    'ease.linear': 'Easing: constant', 'ease.in': 'Easing: slow start', 'ease.out': 'Easing: slow end', 'ease.inout': 'Easing: smooth',
    'kf.speed': 'Speed (b/s)', 'kf.interp': 'Interpolation', 'kf.ease': 'Easing', 'kf.amp': 'Step amplitude', 'kf.stride': 'Step frequency', 'kf.lean': 'Lean', 'kf.jumpH': 'Jump height', 'kf.face': 'Face (°)', 'kf.titleMove': 'Movement keyframe', 'kf.titleBone': 'Bone keyframe',
    'pose.title': 'Pose (bones)', 'pose.key': 'Keyframe here', 'pose.hint': 'Move the playhead and drag the sliders: a keyframe is created at that moment. Double-clicking a bone row in the timeline also creates one.',
    'gait.title': 'Character movement', 'gait.hint': 'Defaults for this character; each movement keyframe can override amplitude, frequency, lean, jump and easing.', 'gait.reset': 'Reset values',
    'gait.walkSpeed': 'Walk speed (b/s)', 'gait.runSpeed': 'Run speed (b/s)', 'gait.jumpSpeed': 'Jump speed (b/s)', 'gait.stride': 'Step frequency', 'gait.walkAmp': 'Walk amplitude', 'gait.runAmp': 'Run amplitude', 'gait.armSwing': 'Arm swing', 'gait.lean': 'Run lean', 'gait.bob': 'Run bounce', 'gait.jumpH': 'Jump height', 'gait.turn': 'Turn time (s)', 't.copied': 'Keyframes copied',
    new: 'New', save: 'Save', load: 'Load', export: 'Export', vanilla: 'Vanilla Textures', 'biome.tip': 'Biome (grass tint)', 'biome.plains': 'Plains', 'biome.forest': 'Forest', 'biome.taiga': 'Taiga', 'biome.savanna': 'Savanna', 'biome.jungle': 'Jungle', 'biome.swamp': 'Swamp', 'biome.badlands': 'Badlands', 'biome.snowy': 'Snowy', live: 'Live redstone', grid: 'Grid', signals: 'Show signal', help: 'Help',
    'live.tip': 'With the timeline at 0, redstone is simulated in real time while you edit',
    'signals.tip': 'Show the signal strength (0-15) above each redstone dust',
    'tab.blocks': 'Blocks', 'tab.chars': 'Characters', 'cat.build': 'Building', 'cat.red': 'Redstone & mechanisms',
    rotate: 'Rotate (R)', 'rot.label': 'Facing',
    'tool.build': 'Build', 'tool.remove': 'Remove', 'tool.use': 'Use', 'tool.probe': 'Probe', 'tool.waypoint': 'Path', 'tool.action': 'Action',
    'tool.build.tip': 'Click: place block · Shift+click: remove (1)', 'tool.remove.tip': 'Click: remove block (2)',
    'tool.use.tip': 'Click: toggle lever/button/door, cycle repeater delay, comparator mode (3)',
    'tool.probe.tip': 'Click a block: add its signal to the timeline (4)',
    'tool.waypoint.tip': 'Click the ground: add a path point to the selected character (5)',
    'tool.action.tip': 'Click a lever/button/door: the selected character uses it at the current time (6)',
    'char.add': '+ Add character', 'char.name': 'Name', 'char.preset': 'Look', 'char.upload': 'Upload PNG skin', 'char.delete': 'Delete',
    'char.animate': 'Animate', 'char.wpAnim': 'Movement to next point', 'char.empty': 'No characters',
    'char.animHint': 'With the Path tool, click the ground: the character will go there using the chosen movement. Drag the timeline diamonds to adjust timing.',
    'col.skin': 'Skin', 'col.hair': 'Hair', 'col.shirt': 'Shirt', 'col.pants': 'Pants', 'preset.custom': 'Custom',
    'kf.title': 'Selected keyframe', 'kf.time': 'Time (s)', 'kf.anim': 'Movement', 'kf.delete': 'Delete keyframe',
    'anim.walk': 'Walk', 'anim.run': 'Run', 'anim.jump': 'Jump', 'anim.idle': 'Idle', 'anim.wave': 'Wave',
    'tr.stop': 'Stop and return to 0 (restores the initial state)', 'tr.stepBack': 'Back 1 tick', 'tr.play': 'Play / pause (Space)',
    'tr.step': 'Forward 1 tick (frame)', 'tr.step2': 'Forward 1 redstone tick (2 ticks)',
    rec: '● REC', 'rec.tip': 'Record your clicks and block changes on the timeline while playing',
    loop: 'Loop', speed: 'Speed', duration: 'Length (s)', zoom: 'Zoom',
    'tl.events': 'Events', 'tl.activity': 'Redstone active', 'probe.name': 'Probe',
    'mode.live': 'LIVE', 'mode.edit': 'EDIT', 'mode.tl': 'TIMELINE',
    'export.title': 'Export animation', 'export.fps': 'Frames/s', 'export.size': 'Size', 'export.format': 'Image format',
    'export.frames': 'Image sequence (ZIP)', 'export.video': 'WebM video', 'export.close': 'Close',
    'export.hint': 'The image sequence is frame-exact. The video is recorded in real time while the scene plays.',
    'export.working': 'Working…', 'export.unsupported': 'This browser cannot record video. Use the image sequence.',
    'help.title': 'Quick help',
    'help.body': `<ul>
      <li><b>Camera:</b> hold the <kbd>right mouse button</kbd> and move the mouse to look; <kbd>W A S D</kbd> to move, <kbd>E</kbd> up, <kbd>Q</kbd> down, <kbd>Space</kbd> play/pause, <kbd>Shift</kbd> fast, wheel = speed.</li>
      <li><b>Build:</b> pick a block in the panel and click in the world. <kbd>R</kbd> rotates repeaters, comparators, pistons, doors… <kbd>Shift</kbd>+click removes.</li>
      <li><b>Redstone:</b> use the <i>Use</i> tool on levers, buttons and doors; clicking a repeater changes its delay; on a comparator it switches compare/subtract. Dust shows its strength by colour (or numbers with “Show signal”).</li>
      <li><b>Characters:</b> Characters tab → add. <i>Path</i> tool: click the ground to create keyframes; drag diamonds to retime. Stepping on a pressure plate triggers it. With <i>Action</i> a character uses a button/lever/door at the current time.</li>
      <li><b>Timeline:</b> ▶ plays; ⏭ advances one tick; ⏭⏭ one redstone tick. With <b>REC</b> on, your clicks and block changes are recorded as events and replay identically. ⏹ restores the initial state.</li>
      <li><b>Probes:</b> <i>Probe</i> tool on a block to see its signal over time.</li>
      <li><b>Save/Load:</b> whole project as JSON. <b>Export:</b> ZIP of frames or WebM video.</li>
      <li><b>Vanilla Textures:</b> downloads official Minecraft textures (Mojang Bedrock samples) and applies them to blocks. Subject to the Minecraft EULA.</li></ul>`,
    't.saved': 'Project saved', 't.loaded': 'Project loaded', 't.badFile': 'Invalid project file', 't.pickChar': 'Select or add a character first',
    't.noPlace': 'Cannot place it there', 't.wpAdded': 'Path point added', 't.actAdded': 'Action added to the timeline', 't.actBad': 'That block cannot be used',
    't.probeAdded': 'Probe added to the timeline', 't.probeBad': 'Pick a block that carries signal', 't.newConfirm': 'Start a new project? Unsaved changes will be lost.',
    't.recOn': 'REC: your clicks are recorded on the timeline', 't.exported': 'Export finished', 't.skinBad': 'Invalid skin (use a 64×64 PNG)',
    't.vanilla': 'Downloading vanilla textures…', 't.vanillaDone': 'Vanilla textures applied', 't.vanillaFail': 'Could not load textures',
    'hud.signal': 'Signal', 'hud.pos': 'Position', 'hud.delay': 'delay', 'hud.mode.0': 'compare', 'hud.mode.1': 'subtract', 'hud.open': 'open', 'hud.closed': 'closed',
    'hud.ext': 'extended', 'hud.ret': 'retracted', 'hud.on': 'on', 'hud.off': 'off',
    'hint.build': 'Click: place · Shift+click: remove · R: rotate',
  };

  const BLOCK_ES = { grass: 'Hierba', dirt: 'Tierra', stone: 'Piedra', cobble: 'Roca', planks: 'Madera', log: 'Tronco', sand: 'Arena', bricks: 'Ladrillos',
    obsidian: 'Obsidiana', glowstone: 'Piedra luminosa', glass: 'Cristal', rblock: 'Bloque de redstone', lamp: 'Lámpara', dust: 'Polvo', torch: 'Antorcha',
    lever: 'Palanca', button: 'Botón', plate: 'Placa de presión', repeater: 'Repetidor', comparator: 'Comparador', piston: 'Pistón', sticky: 'Pistón pegajoso',
    door: 'Puerta', trapdoor: 'Trampilla', piston_head: 'Cabeza de pistón', door_top: 'Puerta' };
  const BLOCK_EN = { grass: 'Grass', dirt: 'Dirt', stone: 'Stone', cobble: 'Cobble', planks: 'Planks', log: 'Log', sand: 'Sand', bricks: 'Bricks',
    obsidian: 'Obsidian', glowstone: 'Glowstone', glass: 'Glass', rblock: 'Redstone block', lamp: 'Lamp', dust: 'Dust', torch: 'Torch',
    lever: 'Lever', button: 'Button', plate: 'Pressure plate', repeater: 'Repeater', comparator: 'Comparator', piston: 'Piston', sticky: 'Sticky piston',
    door: 'Door', trapdoor: 'Trapdoor', piston_head: 'Piston head', door_top: 'Door' };
  for (const k in BLOCK_ES) { ES['b.' + k] = BLOCK_ES[k]; EN['b.' + k] = BLOCK_EN[k]; }

  const dict = { es: ES, en: EN };
  const I = (BC.i18n = {
    lang: 'es',
    t(k) { return (dict[I.lang] && dict[I.lang][k]) || dict.en[k] || k; },
    /** Traduce todos los elementos marcados con data-i18n* */
    apply(rootEl = document) {
      rootEl.querySelectorAll('[data-i18n]').forEach((e) => (e.textContent = I.t(e.dataset.i18n)));
      rootEl.querySelectorAll('[data-i18n-title]').forEach((e) => (e.title = I.t(e.dataset.i18nTitle)));
      rootEl.querySelectorAll('[data-i18n-html]').forEach((e) => (e.innerHTML = I.t(e.dataset.i18nHtml)));
      document.documentElement.lang = I.lang;
    },
    set(l) { I.lang = l; try { localStorage.setItem('bc-lang', l); } catch (e) { /* sin almacenamiento */ } I.apply(); },
    detect() {
      let l = null; try { l = localStorage.getItem('bc-lang'); } catch (e) { /* ignorar */ }
      I.lang = l || ((navigator.language || 'es').toLowerCase().startsWith('es') ? 'es' : 'en');
      return I.lang;
    },
  });
})(typeof window !== 'undefined' ? window : globalThis);
