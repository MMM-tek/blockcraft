/* ============================================================
 * resourcepack.js — carga texturas vanilla legales desde el repo oficial
 * Mojang/bedrock-samples (vía jsDelivr CDN). Las texturas se aplican al atlas.
 * Carga en paralelo, con progreso y auto-aplicación. Incluye redstone.
 * ============================================================ */
(function (root) {
  const BC = (root.BC = root.BC || {});

  const BASE = 'https://cdn.jsdelivr.net/gh/Mojang/bedrock-samples@main/resource_pack/textures/blocks/';

  // Mapeo de nuestros tiles → nombres de archivo en bedrock-samples
  const MAP = {
    stone: 'stone.png',
    dirt: 'dirt.png',
    grass_top: 'grass_top.png',
    grass_side: 'grass_side_carried.png', // bedrock no tiene grass_side.png
    cobble: 'cobblestone.png',
    planks: 'planks_oak.png',
    log_side: 'log_oak.png',
    log_top: 'log_oak_top.png',
    sand: 'sand.png',
    bricks: 'brick.png',
    glass: 'glass.png',
    glowstone: 'glowstone.png',
    obsidian: 'obsidian.png',
    rblock: 'redstone_block.png',
    lamp_off: 'redstone_lamp_off.png',
    lamp_on: 'redstone_lamp_on.png',
    trapdoor: 'trapdoor.png',
    door_upper: 'door_wood_upper.png',
    piston_side: 'piston_side.png',
    piston_top: 'piston_top_normal.png',
    piston_top_sticky: 'piston_top_sticky.png',
    piston_bottom: 'piston_bottom.png',
    door: 'door_wood_lower.png',
    door_lower: 'door_wood_lower.png',
    redstone_torch_on: 'redstone_torch_on.png',
    redstone_torch_off: 'redstone_torch_off.png',
    lever: 'lever.png',
    repeater_off: 'repeater_off.png',
    repeater_on: 'repeater_on.png',
    comparator_off: 'comparator_off.png',
    comparator_on: 'comparator_on.png',
    dust_cross: 'redstone_dust_cross.png',
    dust_line: 'redstone_dust_line.png',
  };

  let cachedImages = null;

  function loadImage(url) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('load failed: ' + url));
      img.src = url;
    });
  }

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

  /* ---- Bioma: la hierba de Minecraft es gris y se tiñe según el bioma ---- */
  BC.BIOMES = {
    plains: '#91BD59', forest: '#79C05A', taiga: '#86B783', savanna: '#BFB755',
    jungle: '#59C93C', swamp: '#6A7039', badlands: '#90814D', snowy: '#80B497',
  };
  BC.biome = 'plains';
  BC.setBiome = (id) => {
    if (!BC.BIOMES[id]) return;
    BC.biome = id;
    if (cachedImages) BC.applyImagesToAtlas(cachedImages);
    if (BC.App && BC.App.world) BC.App.world.allDirty = true;
  };
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

  /** Devuelve un canvas 16×16 del azulejo, con tinte de bioma si procede */
  function process(name, img) {
    const c = document.createElement('canvas'); c.width = c.height = 16;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.imageSmoothingEnabled = false;
    g.drawImage(img, 0, 0, 16, 16);
    if (name === 'grass_top' || name === 'grass_side') {
      const [R, G, B] = hex(BC.BIOMES[BC.biome] || BC.BIOMES.plains);
      const d = g.getImageData(0, 0, 16, 16), a = d.data;
      for (let i = 0; i < a.length; i += 4) {
        const r = a[i], gg = a[i + 1], b = a[i + 2];
        if (name === 'grass_side' && !(gg > r * 1.08 && gg > b * 1.2)) continue; // solo la franja verde
        const f = (name === 'grass_top' ? (r + gg + b) / 3 / 147.4 * 0.85 : (0.3 * r + 0.59 * gg + 0.11 * b) / 144);
        a[i] = Math.min(255, R * f); a[i + 1] = Math.min(255, G * f); a[i + 2] = Math.min(255, B * f);
      }
      g.putImageData(d, 0, 0);
    }
    return c;
  }

  BC.applyImagesToAtlas = (images) => {
    if (!BC.atlas || !BC.atlas.canvas) return;
    const c = BC.atlas.canvas, g = c.getContext('2d');
    const NAMES = BC.TILE_NAMES || [];
    const N = 8, TS = 16;
    g.imageSmoothingEnabled = false;
    BC.tileOverride = BC.tileOverride || {};
    for (const [name, img] of Object.entries(images)) {
      const i = NAMES.indexOf(name);
      if (i < 0) continue;
      const x = (i % N) * TS, y = ((i / N) | 0) * TS, t = process(name, img);
      g.clearRect(x, y, TS, TS);
      g.drawImage(t, x, y);
      BC.tileOverride[name] = t; // para los iconos de la paleta
    }
    if (BC.atlas.texture) BC.atlas.texture.needsUpdate = true;
    if (BC.onTexturesChanged) BC.onTexturesChanged();
  };

  BC.autoLoadVanilla = async (onProgress) => {
    return BC.loadVanillaTextures(onProgress);
  };
})(typeof window !== 'undefined' ? window : globalThis);
