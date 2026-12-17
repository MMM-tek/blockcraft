/* ============================================================
 * resourcepack.js — carga texturas vanilla legales desde el repo oficial
 * Mojang/bedrock-samples (vía jsDelivr CDN). Las texturas se aplican al atlas.
 * Carga en paralelo, con progreso y auto-aplicación.
 * ============================================================ */
(function (root) {
  const BC = (root.BC = root.BC || {});

  const BASE = 'https://cdn.jsdelivr.net/gh/Mojang/bedrock-samples@main/resource_pack/textures/blocks/';

  // Mapeo de nuestros tiles → nombres de archivo en bedrock-samples
  const MAP = {
    stone: 'stone.png',
    dirt: 'dirt.png',
    grass_top: 'grass_top.png',
    grass_side: 'grass_side.png',
    cobble: 'cobblestone.png',
    planks: 'planks_oak.png',
    log_side: 'log_oak.png',
    log_top: 'log_oak_top.png',
    sand: 'sand.png',
    bricks: 'brick.png',
    glass: 'glass.png',
    glowstone: 'glowstone.png',
    obsidian: 'obsidian.png',
  };

  let cachedImages = null; // cache para reaplicar sin re-descargar

  function loadImage(url) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('load failed: ' + url));
      img.src = url;
    });
  }

  /** Descarga las texturas vanilla en paralelo y las aplica al atlas */
  BC.loadVanillaTextures = async (onProgress) => {
    if (cachedImages && Object.keys(cachedImages).length) {
      if (onProgress) onProgress(Object.keys(MAP).length, Object.keys(MAP).length);
      BC.applyImagesToAtlas(cachedImages);
      return true;
    }

    const keys = Object.keys(MAP);
    const images = {};
    let done = 0;

    const tasks = keys.map(async (key) => {
      try {
        images[key] = await loadImage(BASE + MAP[key]);
      } catch (e) {
        console.warn('No se pudo cargar', key, e.message || e);
      }
      done++;
      if (onProgress) onProgress(done, keys.length);
    });

    await Promise.all(tasks);

    if (Object.keys(images).length && BC.atlas) {
      cachedImages = images;
      BC.applyImagesToAtlas(images);
      if (BC.App && BC.App.view) {
        BC.App.view.syncWorld();
        if (BC.App.world) BC.App.world.allDirty = true;
      }
      return true;
    }
    return false;
  };

  /** Pinta imágenes cargadas sobre el atlas y marca la textura como dirty */
  BC.applyImagesToAtlas = (images) => {
    if (!BC.atlas || !BC.atlas.canvas) return;
    const c = BC.atlas.canvas, g = c.getContext('2d');
    const NAMES = BC.TILE_NAMES || [];
    const N = 8, TS = 16;
    g.imageSmoothingEnabled = false;
    for (const [name, img] of Object.entries(images)) {
      const i = NAMES.indexOf(name);
      if (i < 0) continue;
      const x = (i % N) * TS, y = ((i / N) | 0) * TS;
      g.clearRect(x, y, TS, TS);
      g.drawImage(img, x, y, TS, TS);
    }
    if (BC.atlas.texture) {
      BC.atlas.texture.needsUpdate = true;
    }
  };

  /** Carga automática al arrancar (llamada desde UI) */
  BC.autoLoadVanilla = async (onProgress) => {
    return BC.loadVanillaTextures(onProgress);
  };
})(typeof window !== 'undefined' ? window : globalThis);
