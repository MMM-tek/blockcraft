# Blockcraft Studio

Editor de animaciones 3D con bloques, redstone funcional y personajes, hecho con **HTML + CSS + JavaScript + Three.js**.
Interfaz en **español e inglés**. Sin instalación: abre `index.html` en Chrome o Firefox (Three.js r128 va incluido en `lib/`).

> Proyecto original: texturas, skins y personajes se generan por código; no usa ningún asset de terceros.

## Características

- **Editor de mundo**: rejilla 40×24×40, 24 tipos de bloque (tierra, piedra, madera, cristal, piedra luminosa, obsidiana, redstone…), colocar/quitar con clic, vista previa fantasma y resaltado.
- **Cámara libre**: mantén el botón derecho y mueve el ratón para mirar; `W A S D` para moverte, `E`/`Q` subir/bajar, `Mayús` rápido, rueda = velocidad.
- **Redstone real** (simulación por ticks de 1/20 s):
  polvo con atenuación 15→0 y escalones, antorchas (inversor, retardo 2 ticks), repetidores (1-4, bloqueo lateral, alargan pulsos), comparadores (comparar/restar),
  palancas, botones (pulso 20 ticks), placas de presión, pistones y pistones pegajosos (empujan hasta 12 bloques), puertas, trampillas y lámparas.
- **Personajes blocky**: skins estándar 64×64 (presets, colores personalizables o PNG propio). Animaciones: caminar, correr, saltar, saludar, quieto.
  Herramienta **Ruta**: clic en el suelo para crear keyframes; arrastra los rombos del timeline para ajustar tiempos.
  Pisar una **placa de presión** la activa; la herramienta **Acción** hace que un personaje use una palanca, botón o puerta en un instante concreto.
- **Timeline**: filas por personaje, eventos, actividad global de redstone y **sondas** (señal de bloques concretos a lo largo del tiempo).
  Reproducir, pausar, avanzar/retroceder **tick a tick**, avanzar un **tick de redstone** (2 ticks), velocidad 0.25×–4×, bucle, zoom (Ctrl+rueda).
- **Redstone en vivo**: con el timeline en 0 el circuito corre en tiempo real mientras editas; durante la reproducción puedes pulsar palancas al instante.
  Con **REC** activado tus clics y cambios de bloques se graban como eventos y se reproducen siempre igual (simulación determinista).
- **Ver la señal**: color del polvo por intensidad, números 0-15 con «Ver señal» y datos del bloque bajo el cursor.
- **Proyecto**: guardar/cargar todo en JSON. **Exportar**: secuencia de fotogramas PNG/JPG (ZIP, exacta fotograma a fotograma) o vídeo WebM.

## Atajos

| Tecla | Acción | Tecla | Acción |
|---|---|---|---|
| `1`–`6` | Construir / Quitar / Usar / Sonda / Ruta / Acción | `R` | Rotar la orientación del bloque |
| `Espacio` | Reproducir / pausar | `.` / `,` | Avanzar / retroceder 1 tick |
| `Supr` | Borrar keyframe o evento seleccionado | `Mayús`+clic | Quitar bloque (herramienta Construir) |

## Estructura

```
index.html          Interfaz
css/style.css       Estilos
lib/three.min.js    Three.js r128 (local)
js/util.js          Utilidades y direcciones
js/blocks.js        Catálogo de bloques y cajas de selección
js/world.js         Datos del mundo (sin dependencias de Three)
js/redstone.js      Motor de redstone
js/textures.js      Texturas procedurales, atlas, iconos
js/characters.js    Personajes, poses por keyframes, modelo 3D
js/view.js          Render, cámara, picking por rayo
js/timeline.js      Línea de tiempo (canvas)
js/exporter.js      ZIP de fotogramas y vídeo WebM
js/i18n.js          Español / inglés
js/demo.js          Escena de ejemplo
js/app.js           Núcleo: estado, timeline, simulación, proyecto
js/ui.js            Interfaz y eventos
tests/              Tests del motor de redstone (Node)
```

## Tests

```bash
node tests/redstone.test.js
```

## Notas de diseño

El estado del circuito vive en las celdas del mundo, así que una instantánea del mundo es una instantánea del redstone.
Al reproducir se guarda el estado inicial; retroceder restaura esa instantánea y vuelve a simular aplicando los eventos grabados.
Los personajes son una función pura del tiempo, por lo que el resultado es idéntico al reproducir, escrubear o exportar.

## Animación (novedades)

- **Timeline estilo Blockbench**: árbol de canales por personaje (Movimiento + 6 huesos) y grupo Redstone. Clic / Mayús+clic / recuadro para seleccionar, arrastrar para mover (snap 0.05 s), `Supr` borra, `Ctrl+C/V` copia y pega en el cabezal, `Ctrl+A` selecciona todo el personaje, clic derecho = interpolación (lineal/suave/escalón) o aceleración, doble clic en una fila de hueso crea un keyframe, `Ctrl+rueda` = zoom.
- **Huesos**: cabeza, cuerpo, brazos y piernas con rotación X/Y/Z por keyframe, aditiva sobre la marcha procedural. Panel *Pose* con deslizadores: mueve el cabezal y ajusta.
- **Movimiento personalizable** (panel *Movimiento del personaje*): velocidad de andar/correr/saltar, frecuencia y amplitud de pasos, balanceo de brazos, inclinación, rebote, altura de salto, tiempo de giro. Cada keyframe de movimiento puede sobrescribir amplitud/frecuencia/inclinación/salto/aceleración, fijar hacia dónde mira y cambiar su velocidad (b/s).
- **Texturas**: la hierba se tiñe según el bioma (selector en la barra superior); materiales con transparencia para antorchas, palanca, polvo, puertas y trampillas.
- Tests: `node test/redstone.test.js` y `node test/characters.test.js`.
