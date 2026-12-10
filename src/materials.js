import * as B from '@babylonjs/core';
import { rnd } from './config.js';

// Textures dessinées à la volée sur un canvas : aucun fichier image à charger.
function canvasTexture(scene, size, draw) {
  const t = new B.DynamicTexture('tex', { width: size, height: size }, scene, true);
  draw(t.getContext(), size);
  t.update();
  t.anisotropicFilteringLevel = 8;
  return t;
}

function speckle(g, s, base, colors, count, r = 2) {
  g.fillStyle = base;
  g.fillRect(0, 0, s, s);
  for (let i = 0; i < count; i++) {
    g.globalAlpha = 0.2 + 0.5 * rnd();
    g.fillStyle = colors[i % colors.length];
    g.fillRect(rnd() * s, rnd() * s, r * (0.6 + rnd()), r * (0.6 + rnd()));
  }
  g.globalAlpha = 1;
}

const draw = {
  grass: (g, s) => speckle(g, s, '#6FA83E', ['#5C9433', '#86BC4C', '#7BB045', '#94C65A', '#547F2E'], 9000, 3),
  lawn: (g, s) => speckle(g, s, '#7FBB4A', ['#72AE40', '#8FCA58', '#86C150'], 7000, 2),
  plaster: (g, s) => speckle(g, s, '#F3EFE6', ['#EAE5DA', '#FAF7F0', '#EFEADF'], 2500, 3),
  concrete: (g, s) => speckle(g, s, '#D9D5CB', ['#CEC9BE', '#E3DFD6', '#C6C1B6'], 4000, 2),
  gravel: (g, s) => speckle(g, s, '#CFC6B2', ['#B9AF9A', '#E0D8C6', '#A89E8A', '#D8CFBB'], 12000, 2),
  asphalt: (g, s) => speckle(g, s, '#8C918F', ['#7C8280', '#9CA19F', '#737876'], 9000, 2),
  leaf: (g, s) => speckle(g, s, '#3C7A3E', ['#2F6B35', '#4C8C48', '#356F3A', '#5A9A50'], 9000, 4),
  stone: (g, s) => {
    speckle(g, s, '#8E887C', ['#7C766A', '#A09A8E', '#6E685E'], 5000, 3);
    g.strokeStyle = 'rgba(40,36,30,0.55)';
    g.lineWidth = 3;
    const rows = 6;
    for (let r = 0; r < rows; r++) {
      const y = (r * s) / rows;
      g.beginPath(); g.moveTo(0, y); g.lineTo(s, y); g.stroke();
      const n = 3 + (r % 2);
      for (let c = 0; c < n; c++) {
        const x = ((c + (r % 2) * 0.5 + 0.15 * rnd()) * s) / n;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + s / rows); g.stroke();
      }
    }
  },
  planks: (base, dark) => (g, s) => {
    const n = 8;
    for (let i = 0; i < n; i++) {
      g.fillStyle = base[i % base.length];
      g.fillRect(0, (i * s) / n, s, s / n);
      g.fillStyle = dark;
      g.fillRect(0, (i * s) / n, s, 2);
      g.globalAlpha = 0.12;
      for (let k = 0; k < 14; k++) g.fillRect(rnd() * s, (i * s) / n + rnd() * (s / n), 40 + rnd() * 90, 1);
      g.globalAlpha = 1;
    }
  },
  tiles: (base, joint, n) => (g, s) => {
    speckle(g, s, base, [joint], 600, 2);
    g.strokeStyle = joint;
    g.lineWidth = 3;
    for (let i = 0; i <= n; i++) {
      g.beginPath(); g.moveTo((i * s) / n, 0); g.lineTo((i * s) / n, s); g.stroke();
      g.beginPath(); g.moveTo(0, (i * s) / n); g.lineTo(s, (i * s) / n); g.stroke();
    }
  },
};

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
  return () => canvasTexture(scene, size, (g) => g.putImageData(image, 0, 0));
}

export function createMaterials(scene) {
  const mk = (name, o = {}) => {
    const m = new B.StandardMaterial(name, scene);
    m.diffuseColor = B.Color3.FromHexString(o.color || '#FFFFFF');
    const sp = o.spec || 0;
    m.specularColor = new B.Color3(sp, sp, sp);
    m.specularPower = o.power || 48;
    if (o.draw) {
      m.diffuseTexture = canvasTexture(scene, o.size || 512, o.draw);
      m.metadata = { tile: o.tile || 2 };
    }
    if (o.alpha !== undefined) m.alpha = o.alpha;
    if (o.emissive) m.emissiveColor = B.Color3.FromHexString(o.emissive);
    if (o.unlit) m.disableLighting = true;
    return m;
  };

  const makeBump = waterNormals(scene);
  const water = (name, color, alpha, scale) => {
    const m = mk(name, { color, alpha, spec: 0.85, power: 180 });
    m.bumpTexture = makeBump();
    m.bumpTexture.uScale = scale;
    m.bumpTexture.vScale = scale;
    m.bumpTexture.level = 0.9;
    return m;
  };

  const M = {
    grass: mk('grass', { draw: draw.grass, tile: 7 }),
    lawn: mk('lawn', { draw: draw.lawn, tile: 4 }),
    stone: mk('stone', { draw: draw.stone, tile: 2.4 }),
    plaster: mk('plaster', { draw: draw.plaster, tile: 3 }),
    concrete: mk('concrete', { draw: draw.concrete, tile: 3 }),
    gravel: mk('gravel', { draw: draw.gravel, tile: 2.5 }),
    asphalt: mk('asphalt', { draw: draw.asphalt, tile: 3 }),
    leaf: mk('leaf', { draw: draw.leaf, tile: 1.5 }),
    deck: mk('deck', { draw: draw.planks(['#B98F5E', '#B0865A', '#C29968', '#A98255'], '#7A5A38'), tile: 1.2 }),
    floor: mk('floor', { draw: draw.tiles('#E6DFD0', '#CFC7B6', 2), tile: 1.2, spec: 0.15 }),
    poolTile: mk('poolTile', { draw: draw.tiles('#8FD3E0', '#6FBACB', 8), tile: 1.6 }),
    coping: mk('coping', { color: '#E9E4D8' }),
    wood: mk('wood', { color: '#8A6540' }),
    woodLight: mk('woodLight', { color: '#C9A77A' }),
    steel: mk('steel', { color: '#3A4644', spec: 0.3 }),
    alu: mk('alu', { color: '#2E3836', spec: 0.3 }),
    white: mk('white', { color: '#F6F5F1', spec: 0.2 }),
    lacquer: mk('lacquer', { color: '#E8ECEB', spec: 0.35 }),
    worktop: mk('worktop', { color: '#4A4F4E', spec: 0.4 }),
    black: mk('black', { color: '#1E2423', spec: 0.5 }),
    inox: mk('inox', { color: '#B8BFC0', spec: 0.6 }),
    linen: mk('linen', { color: '#F4F0E8' }),
    fabric: mk('fabric', { color: '#D8CDBB' }),
    fabricOut: mk('fabricOut', { color: '#ECE7DC' }),
    teal: mk('teal', { color: '#2F8F9B' }),
    terracotta: mk('terracotta', { color: '#C2673D' }),
    rug: mk('rug', { color: '#C9B79A' }),
    trunk: mk('trunk', { color: '#7A6248' }),
    palm: mk('palm', { color: '#4E9A46' }),
    sand: mk('sand', { color: '#E8DDB8' }),
    carRed: mk('carRed', { color: '#B8431F', spec: 0.6 }),
    carWhite: mk('carWhite', { color: '#E9EDEE', spec: 0.6 }),
    tyre: mk('tyre', { color: '#222625' }),
    lamp: mk('lamp', { color: '#FFF3C4', emissive: '#FFE9A0' }),
    houseA: mk('houseA', { color: '#E08A3C' }),
    houseB: mk('houseB', { color: '#EDE6D6' }),
    houseC: mk('houseC', { color: '#9FB7C4' }),
    roofTin: mk('roofTin', { color: '#8E9A9C', spec: 0.3 }),
    glass: mk('glass', { color: '#BFE3EC', alpha: 0.28, spec: 0.9, power: 128 }),
    glassRail: mk('glassRail', { color: '#CDEBF1', alpha: 0.22, spec: 0.9, power: 128 }),
    glassCar: mk('glassCar', { color: '#22323A', spec: 0.8, power: 96 }),
    mirror: mk('mirror', { color: '#C9DADF', spec: 1, power: 256 }),
    cloud: mk('cloud', { color: '#FFFFFF', emissive: '#FFFFFF', unlit: true, alpha: 0.9 }),
    foam: mk('foam', { color: '#F4FAFA', emissive: '#C8D4D4' }),
    pool: water('pool', '#2FB6D6', 0.72, 5),
    river: water('river', '#4E9DB0', 0.9, 2),
    lagoon: water('lagoon', '#1F97AA', 1, 260),
    ocean: water('ocean', '#1B57A3', 1, 200),
  };
  M.cloud.backFaceCulling = false;

  // L'eau bouge : on fait glisser les cartes de normales.
  const moving = [M.pool, M.river, M.lagoon, M.ocean];
  scene.onBeforeRenderObservable.add(() => {
    const dt = scene.getEngine().getDeltaTime() / 1000;
    moving.forEach((m, i) => {
      m.bumpTexture.uOffset += dt * 0.012 * (i + 1);
      m.bumpTexture.vOffset += dt * 0.008;
    });
  });
  return M;
}
