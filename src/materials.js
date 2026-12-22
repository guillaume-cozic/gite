import * as B from './babylon.js';
import { rnd } from './config.js';
import { COCOONING } from './version.js';
import { PROFILE, isMinorImage } from './profile.js';

// Matériaux physiques (PBR) : textures photographiques sous licence libre CC0 (Poly Haven, ambientCG),
// rangées dans public/assets/tex/<nom>/ : diff = couleur, nor = relief, arm = occlusion / rugosité / métal.
export const ASSETS = import.meta.env.BASE_URL + 'assets/';
export const IMAGES = import.meta.env.BASE_URL + PROFILE.assets; // mêmes chemins, images réduites sur mobile
export const REDUCED = ASSETS + 'mobile/';

// Les couleurs sont écrites comme à l'écran (sRGB) ; le moteur physique calcule en lumière linéaire.
const hex = (h) => B.Color3.FromHexString(h).toLinearSpace();

// Carte de normales pour l'eau : somme de sinus à fréquences entières, donc raccord parfait en répétition.
function waterNormals(scene, size = 256) {
  const waves = [];
  for (let i = 0; i < 9; i++) {
    waves.push({ kx: Math.round((rnd() - 0.5) * 12), ky: Math.round((rnd() - 0.5) * 12), a: 0.4 + rnd(), p: rnd() * 6.28 });
  }
  const h = (x, y) => waves.reduce((sum, w) => sum + w.a * Math.sin((6.2832 * (w.kx * x + w.ky * y)) / size + w.p), 0);
  const data = new Uint8ClampedArray(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = h(x + 1, y) - h(x - 1, y);
      const dy = h(x, y + 1) - h(x, y - 1);
      const len = Math.hypot(dx, dy, 1.6);
      const i = (y * size + x) * 4;
      data[i] = 128 - (dx / len) * 127;
      data[i + 1] = 128 - (dy / len) * 127;
      data[i + 2] = 128 + (1.6 / len) * 127;
      data[i + 3] = 255;
    }
  }
  const image = new ImageData(data, size, size);
  // Une texture par matériau d'eau : chacune a sa propre échelle et son propre défilement.
  return () => {
    const t = new B.DynamicTexture('waves', { width: size, height: size }, scene, true);
    t.getContext().putImageData(image, 0, 0);
    t.update();
    t.anisotropicFilteringLevel = PROFILE.anisotropy;
    return t;
  };
}

export function createMaterials(scene) {
  const tex = (path, ang) => {
    const t = new B.Texture((isMinorImage(path) ? REDUCED : IMAGES) + 'tex/' + path, scene);
    t.anisotropicFilteringLevel = PROFILE.anisotropy;
    if (ang) t.wAng = ang;
    return t;
  };

  // Matière photographique. tile = mètres par répétition ; tint = multiplicateur de couleur [r, v, b].
  // color : dossier d'une variante de couleur adoucie (peinture, béton clair) qui garde le relief de « dir ».
  const photo = (name, dir, tile, o = {}) => {
    const m = new B.PBRMaterial(name, scene);
    m.albedoTexture = tex((o.color || dir) + '/diff.jpg', o.ang);
    if (PROFILE.relief) {
      m.bumpTexture = tex(dir + '/nor.jpg', o.ang);
      m.bumpTexture.level = o.bump ?? 1;
    }
    if (PROFILE.surface && o.arm !== false) {
      m.metallicTexture = tex(dir + '/arm.jpg', o.ang);
      m.useAmbientOcclusionFromMetallicTextureRed = true;
      m.useRoughnessFromMetallicTextureGreen = true;
      m.useMetallnessFromMetallicTextureBlue = false;
      m.ambientTextureStrength = o.ao ?? 1;
    }
    m.metallic = 0;
    m.roughness = o.rough ?? 1;
    if (o.tint) m.albedoColor = new B.Color3(o.tint[0], o.tint[1], o.tint[2]);
    m.metadata = { tile, grain: !!o.grain };
    return m;
  };

  // Matière unie : peinture, laque, métal, tissu.
  const plain = (name, color, o = {}) => {
    const m = new B.PBRMaterial(name, scene);
    m.albedoColor = hex(color);
    m.metallic = o.metal ?? 0;
    m.roughness = o.rough ?? 0.8;
    if (o.alpha !== undefined) m.alpha = o.alpha;
    if (o.emissive) {
      m.emissiveColor = hex(o.emissive);
      m.emissiveIntensity = o.glow ?? 1;
    }
    if (o.coat) {
      // Vernis de carrosserie : une couche brillante par-dessus la peinture.
      m.clearCoat.isEnabled = true;
      m.clearCoat.intensity = 1;
      m.clearCoat.roughness = 0.06;
    }
    return m;
  };

  // Feuillage découpé : la transparence de l'image dessine le contour des feuilles.
  const cutout = (name, file, o = {}) => {
    const m = new B.PBRMaterial(name, scene);
    m.albedoTexture = tex(file);
    m.albedoTexture.hasAlpha = true;
    m.useAlphaFromAlbedoTexture = true;
    m.transparencyMode = B.PBRMaterial.PBRMATERIAL_ALPHATEST;
    m.alphaCutOff = o.cut ?? 0.4;
    m.backFaceCulling = false;
    m.metallic = 0;
    m.roughness = o.rough ?? 0.62;
    if (o.tint) m.albedoColor = new B.Color3(o.tint[0], o.tint[1], o.tint[2]);
    return m;
  };

  const makeBump = waterNormals(scene);
  // Eau : surface lisse qui reflète le ciel, rides animées. tile = mètres par répétition des rides.
  const water = (name, color, o = {}) => {
    const m = new B.PBRMaterial(name, scene);
    m.albedoColor = hex(color);
    m.metallic = 0;
    m.roughness = o.rough ?? 0.07;
    m.indexOfRefraction = 1.33;
    if (o.alpha !== undefined) m.alpha = o.alpha;
    m.bumpTexture = makeBump();
    m.bumpTexture.level = o.level ?? 0.5;
    if (o.scale) {
      m.bumpTexture.uScale = o.scale;
      m.bumpTexture.vScale = o.scale;
    }
    m.enableSpecularAntiAliasing = true;
    if (o.tile) m.metadata = { tile: o.tile };
    return m;
  };

  const M = {
    // Sols et maçonneries
    grass: photo('grass', 'leafy_grass', 5, { tint: [0.6, 1.02, 0.62] }),
    lawn: photo('lawn', 'lawn', 2, { tint: [1.25, 1.2, 1.1] }),
    stone: photo('stone', 'stone_wall', 2),
    plaster: photo('plaster', 'painted_plaster_wall', 2.4, { color: 'plaster', bump: 0.55, ao: 0.25, rough: 0.95 }),
    concrete: photo('concrete', 'brushed_concrete', 2.5, { color: 'concrete', bump: 0.5, ao: 0.4 }),
    gravel: photo('gravel', 'gravel_floor_02', 2, { tint: [1.25, 1.2, 1.15] }),
    asphalt: photo('asphalt', 'gravel_floor_02', 2, { tint: [0.52, 0.56, 0.6] }),
    coping: photo('coping', 'brushed_concrete', 2.5, { color: 'coping', bump: 0.35, ao: 0.3 }),
    deck: photo('deck', 'brown_planks_03', 1.25, { color: 'deck', grain: true }),
    floor: photo('floor', 'interior_tiles', 1.9, { color: 'floor', ang: Math.PI / 4, rough: 0.7, ao: 0.6 }),
    poolTile: photo('poolTile', 'pool_tiles', 1.1, { rough: 0.6 }),
    leaf: photo('leaf', 'hedge', 1.3, { arm: false, rough: 0.7, tint: [1.15, 1.15, 1.1] }),
    // Bois
    wood: photo('wood', 'oak_veneer_01', 1.8, { tint: [0.62, 0.62, 0.62], grain: true, rough: 0.9 }),
    woodLight: photo('woodLight', 'oak_veneer_01', 1.8, { tint: [1.45, 1.6, 1.75], grain: true, rough: 0.85 }),
    teak: photo('teak', 'oak_veneer_01', 0.9, { tint: [1.12, 0.98, 0.8], grain: true, rough: 0.72 }),
    trunk: photo('trunk', 'bark_brown_02', 1, { tint: [1.5, 1.45, 1.4] }),
    palmTrunk: photo('palmTrunk', 'palm_tree_bark', 1.3, { tint: [0.75, 0.72, 0.68] }),
    // Végétation découpée
    frond: cutout('frond', 'foliage/frond.png', { cut: 0.3, tint: [1.5, 1.45, 1.35] }),
    leafCard: cutout('leafCard', 'foliage/leaves.png', { cut: 0.45, tint: [1.2, 1.2, 1.15] }),
    // Métaux, laques, plans de travail
    steel: plain('steel', '#3A4644', { rough: 0.45, metal: 0.3 }),
    alu: plain('alu', '#2E3836', { rough: 0.4, metal: 0.35 }),
    white: plain('white', '#F6F5F1', { rough: 0.45 }),
    lacquer: plain('lacquer', '#E8ECEB', { rough: 0.22 }),
    worktop: plain('worktop', '#4A4F4E', { rough: 0.25 }),
    black: plain('black', '#1E2423', { rough: 0.3 }),
    inox: plain('inox', '#C6CBCB', { rough: 0.3, metal: 1 }),
    // Tissus et accessoires
    linen: plain('linen', '#F4F0E8', { rough: 0.95 }),
    fabric: plain('fabric', '#D8CDBB', { rough: 0.95 }),
    fabricOut: plain('fabricOut', '#ECE7DC', { rough: 0.9 }),
    teal: plain('teal', '#2F8F9B', { rough: 0.85 }),
    terracotta: plain('terracotta', '#C2673D', { rough: 0.8 }),
    rug: plain('rug', '#C9B79A', { rough: 1 }),
    sand: plain('sand', '#E8DDB8', { rough: 1 }),
    // Voitures
    carRed: plain('carRed', '#B8431F', { rough: 0.45, metal: 0.35, coat: true }),
    carWhite: plain('carWhite', '#E9EDEE', { rough: 0.45, metal: 0.1, coat: true }),
    tyre: plain('tyre', '#222625', { rough: 0.9 }),
    lamp: plain('lamp', '#FFF3C4', { emissive: '#FFE9A0', glow: 1.6 }),
    // Maisons voisines
    houseA: plain('houseA', '#E08A3C', { rough: 0.9 }),
    houseB: plain('houseB', '#EDE6D6', { rough: 0.9 }),
    houseC: plain('houseC', '#9FB7C4', { rough: 0.9 }),
    roofTin: plain('roofTin', '#8E9A9C', { rough: 0.5, metal: 0.7 }),
    // Verres et miroirs : ils reflètent le ciel
    glass: plain('glass', '#16282B', { alpha: 0.12, rough: 0.02 }),
    glassRail: plain('glassRail', '#1B3034', { alpha: 0.09, rough: 0.02 }),
    glassCar: plain('glassCar', '#22323A', { rough: 0.06 }),
    mirror: plain('mirror', '#E6EEF0', { rough: 0.03, metal: 1 }),
    foam: plain('foam', '#F4FAFA', { rough: 1 }),
    // Eaux
    pool: water('pool', '#4CC4DA', { alpha: 0.5, rough: 0.03, level: 1.1, tile: 1.7 }),
    river: water('river', '#2C5F5C', { alpha: 0.82, rough: 0.05, level: 0.9, scale: 1.5 }),
    lagoon: water('lagoon', '#128296', { rough: 0.06, level: 0.5, scale: 2400 }),
    ocean: water('ocean', '#256A96', { rough: 0.08, level: 0.6, scale: 900 }),
  };
  if (COCOONING) {
    // Rooftop cocooning (cocoon.js) : lueurs sans lumière réelle, et voilage visible des deux côtés, un peu
    // éclairé par lui-même comme un tissu à contre-jour.
    M.bulb = plain('bulb', '#FFE2A8', { emissive: '#FFC469', glow: 2.6 });
    M.ember = plain('ember', '#5A1E0C', { emissive: '#FF5A1C', glow: 1.3 });
    M.flame = plain('flame', '#FFB45A', { emissive: '#FF9A2E', glow: 2.4, alpha: 0.8 });
    M.voile = plain('voile', '#FBF7EE', { rough: 1, emissive: '#6E6A60' });
    M.voile.backFaceCulling = false;
    M.voile.twoSidedLighting = true;
  }
  // Nuances à grande échelle sur l'herbe et le gravier : une seconde texture, d'une période sans rapport avec la
  // première, casse la répétition que l'œil repère vite depuis le ciel.
  const nuance = (m, period, strength) => {
    const t = tex('detail.png');
    t.uScale = t.vScale = m.metadata.tile / period;
    m.detailMap.texture = t;
    m.detailMap.isEnabled = true;
    m.detailMap.diffuseBlendLevel = strength;
    m.detailMap.bumpLevel = 0;
    m.detailMap.roughnessBlendLevel = 0;
  };
  nuance(M.grass, 43, 0.75);
  nuance(M.lawn, 17, 0.6);
  nuance(M.gravel, 23, 0.35);

  // Les haies et les arbustes reçoivent en plus des bouquets de feuilles découpées (voir Kit).
  M.leaf.metadata.cardMat = M.leafCard;

  // L'eau bouge : on fait glisser les cartes de normales.
  const moving = [M.pool, M.river, M.lagoon, M.ocean];
  scene.onBeforeRenderObservable.add(() => {
    const dt = scene.getEngine().getDeltaTime() / 1000;
    moving.forEach((m, i) => {
      const s = m.bumpTexture.uScale;
      m.bumpTexture.uOffset += dt * 0.02 * (i + 1) * Math.min(1, s / 4 + 0.25);
      m.bumpTexture.vOffset += dt * 0.014;
    });
  });
  return M;
}
