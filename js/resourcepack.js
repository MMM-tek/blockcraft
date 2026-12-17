/* ============================================================
 * resourcepack.js — carga texturas vanilla legales desde el repo oficial
 * Mojang/bedrock-samples (vía jsDelivr CDN). Las texturas se aplican al atlas.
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
    // redstone y otros se dejan procedurales o se pueden añadir
  };

  async function loadImage(url) {
    const res = await fetch(url);
    if (!res.ok) throw new Error(res.status);
    const blob = await res.blob();
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = URL.createObjectURL(blob);
    });
  }

  /** Descarga las texturas vanilla y las aplica al atlas actual */
  BC.loadVanillaTextures = async (onProgress) => {
    const keys = Object.keys(MAP);
    const images = {};
    let done = 0;
    for (const key of keys) {
      try {
        images[key] = await loadImage(BASE + MAP[key]);
      } catch (e) {
        console.warn('No se pudo cargar', key, e);
      }
      done++;
      if (onProgress) onProgress(done, keys.length);
    }
    if (BC.atlas && Object.keys(images).length) {
      BC.applyImagesToAtlas(images);
      if (BC.App && BC.App.view) BC.App.view.syncWorld();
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
    if (BC.atlas.texture) BC.atlas.texture.needsUpdate = true;
  };
})(typeof window !== 'undefined' ? window : globalThis);
