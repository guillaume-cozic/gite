import * as B from './babylon.js';
import { BUILDINGS, POOL, PARCEL, STAIR_C, southH } from './config.js';
import { Kit } from './kit.js';
import { createMaterials } from './materials.js';
import { buildLandscape } from './landscape.js';
import { createSky } from './sky.js';
import { loadProps } from './props.js';
import { buildSite } from './site.js';
import { building } from './building.js';
import { MOBILE, LIGHT, PROFILE, fallBackToLight } from './profile.js';
import { touchControls } from './touch.js';
import { VERSION, VERSIONS, openVersion } from './version.js';

const canvas = document.getElementById('scene');

// Toute erreur s'affiche à l'écran au lieu de laisser une page figée sans explication.
function showFailure(message) {
  const box = document.getElementById('fail');
  box.querySelector('p').textContent = message;
  box.style.display = 'flex';
}
window.addEventListener('error', (e) => showFailure('Erreur dans la visite 3D : ' + (e.message || e.error)));
window.addEventListener('unhandledrejection', (e) => showFailure('Erreur dans la visite 3D : ' + e.reason));
canvas.addEventListener('webglcontextlost', () => {
  if (MOBILE && !LIGHT) {
    // Mémoire graphique dépassée : on relance une fois, en version légère.
    fallBackToLight();
    return location.reload();
  }
  showFailure('La carte graphique a interrompu l\'affichage 3D (contexte WebGL perdu). Rechargez la page.');
});
let engine;
try {
  // Le moteur ne garde pas de copie des images et des volumes pour reconstruire la scène après une coupure de la
  // carte graphique ; la page propose alors de recharger.
  engine = new B.Engine(canvas, PROFILE.antialias, { stencil: true, doNotHandleContextLost: true });
  if (MOBILE) engine.setHardwareScalingLevel(1 / Math.min(window.devicePixelRatio || 1, PROFILE.pixelRatio));
} catch (e) {
  document.getElementById('fail').style.display = 'flex';
  throw e;
}

const V3 = B.Vector3;
const scene = new B.Scene(engine);
scene.useRightHandedSystem = true; // x = est, y = haut, z = sud (lagon)
scene.fogMode = B.Scene.FOGMODE_LINEAR;
scene.fogStart = 900;
scene.fogEnd = 6500;
scene.collisionsEnabled = true;
scene.gravity = new V3(0, -0.45, 0);

// --- Lumière : le ciel photographique éclaire de toutes parts, le soleil porte les ombres ---
const sky = createSky(scene);
const sun = new B.DirectionalLight('sun', new V3(-0.4, -0.8, 0.4), scene);
// Ombres en cascade : quatre cartes d'ombre (deux sur mobile), fines près de l'œil et plus larges au loin.
const shadows = new B.CascadedShadowGenerator(PROFILE.shadowMap, sun);
shadows.numCascades = PROFILE.cascades;
shadows.lambda = 0.85;
shadows.cascadeBlendPercentage = 0.06;
shadows.stabilizeCascades = true;
shadows.filteringQuality = MOBILE ? B.ShadowGenerator.QUALITY_LOW : B.ShadowGenerator.QUALITY_MEDIUM;
shadows.bias = 0.004;
shadows.normalBias = 0.012;
shadows.darkness = 0;

// --- Scène ---
const M = createMaterials(scene);
const k = new Kit(scene);
const land = buildLandscape(scene, k, M, shadows);
buildSite(k, M);
const anchors = {};
for (const b of BUILDINGS) anchors[b.id] = building(k, M, b);
const groups = k.finalize(shadows);

// Heure du jour : le soleil va de l'est à l'ouest en passant par le nord (hémisphère sud, tracé indicatif).
// Intensités réglées sur le panorama du ciel : le soleil apporte environ trois fois la lumière du ciel.
const SUN = 3.1, AMBIENT = 1.35, EXPOSURE = 1.15;
function setHour(h) {
  const t = ((h - 6) / 12) * Math.PI;
  const elev = Math.max(0.08, Math.sin(t)) * 1.25;
  const dir = new V3(Math.cos(t) * Math.cos(elev), Math.sin(elev), -0.45 * Math.sin(t) * Math.cos(elev)).normalize();
  sun.position = dir.scale(220);
  sun.direction = dir.scale(-1);
  const low = 1 - Math.min(1, Math.sin(t) / 0.5); // 1 au lever et au coucher, 0 en journée
  sun.intensity = SUN * (1 - 0.5 * low);
  sun.diffuse = B.Color3.Lerp(new B.Color3(1, 0.96, 0.9), new B.Color3(1, 0.62, 0.34), low);
  sun.specular = sun.diffuse;
  scene.environmentIntensity = AMBIENT * (1 - 0.3 * low);
  sky.setSun(dir, low, 1.25 - 0.25 * low);
  // Comme un appareil photo, l'exposition s'ouvre quand la lumière baisse.
  scene.imageProcessingConfiguration.exposure = EXPOSURE * (1 + 0.45 * low);
}

// --- Étiquettes ---
// Le rendu photographique (courbe de tons) assombrit les blancs : les étiquettes sont éclaircies d'autant.
const LABEL_GAIN = 1.5;
const labels = [];
function label(text, p) {
  const tex = new B.DynamicTexture('label', { width: 512, height: 128 }, scene, true);
  tex.hasAlpha = true;
  const g = tex.getContext();
  g.font = '600 44px Inter, system-ui, sans-serif';
  const w = Math.min(500, g.measureText(text).width + 48);
  // Le repère main droite retourne les panneaux : on dessine le texte en miroir pour qu'il se lise à l'endroit.
  g.translate(512, 0);
  g.scale(-1, 1);
  g.fillStyle = 'rgba(29,43,42,0.92)';
  g.fillRect((512 - w) / 2, 24, w, 80);
  g.fillStyle = '#FFFFFF';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 256, 66);
  tex.update();
  const m = new B.StandardMaterial('labelMat', scene);
  m.diffuseTexture = tex;
  tex.level = LABEL_GAIN;
  m.emissiveColor = new B.Color3(1, 1, 1);
  m.disableLighting = true;
  m.useAlphaFromDiffuseTexture = true;
  m.backFaceCulling = false;
  m.fogEnabled = false;
  const plane = B.MeshBuilder.CreatePlane('labelPlane', { width: 8, height: 2 }, scene);
  plane.material = m;
  plane.position.set(p[0], p[1], p[2]);
  plane.billboardMode = B.Mesh.BILLBOARDMODE_ALL;
  plane.renderingGroupId = 1;
  plane.isPickable = false;
  labels.push(plane);
}
for (const b of BUILDINGS) label(b.name, anchors[b.id].label);
label('Piscine', [0, 2.6, (POOL.z0 + POOL.z1) / 2]);
label('Parking', [29.5, 6.2, -5.2]);
label('Chemin du bas', [-29, southH(-29) + 2.6, 12.5]);

// --- Surfaces et repères d'échelle : cotes et m² de chaque pièce, quadrillage de 1 m au sol, silhouettes de 1,75 m ---
const num = (v) => String(Math.round(v * 100) / 100).replace('.', ',');
const dims = []; // { node, roof, min, max } : min et max bornent la largeur d'une étiquette, en mètres
let dimsOn = false, roofsOn = true;
function dimLabel(lines, p, roof, min = 1.1, max = 3.2) {
  const h = 40 + lines.length * 56;
  const tex = new B.DynamicTexture('dim', { width: 512, height: h }, scene, true);
  tex.hasAlpha = true;
  const g = tex.getContext();
  g.translate(512, 0); // texte dessiné en miroir, comme pour les noms
  g.scale(-1, 1);
  g.fillStyle = 'rgba(255,255,255,0.94)';
  g.fillRect(0, 0, 512, h);
  g.strokeStyle = '#B4541A';
  g.lineWidth = 10;
  g.strokeRect(5, 5, 502, h - 10);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  lines.forEach((t, i) => {
    g.font = (i === 0 ? '700 44px' : '600 46px') + ' Inter, system-ui, sans-serif';
    g.fillStyle = i === 0 ? '#1D2B2A' : '#B4541A';
    g.fillText(t, 256, 50 + i * 56, 480);
  });
  tex.update();
  const m = new B.StandardMaterial('dimMat', scene);
  m.diffuseTexture = tex;
  tex.level = LABEL_GAIN;
  m.emissiveColor = new B.Color3(1, 1, 1);
  m.disableLighting = true;
  m.backFaceCulling = false;
  m.fogEnabled = false;
  const plane = B.MeshBuilder.CreatePlane('dimPlane', { width: 1, height: h / 512 }, scene);
  plane.material = m;
  plane.position.set(p[0], p[1], p[2]);
  plane.billboardMode = B.Mesh.BILLBOARDMODE_ALL;
  plane.isPickable = false;
  dims.push({ node: plane, roof, min, max });
}
const manMat = new B.StandardMaterial('man', scene);
manMat.diffuseColor = B.Color3.FromHexString('#E0602A');
manMat.emissiveColor = B.Color3.FromHexString('#7A2F10');
function mannequin(x, y, z, roof) {
  const body = B.MeshBuilder.CreateCylinder('man', { height: 1.5, diameterTop: 0.34, diameterBottom: 0.26, tessellation: 12 }, scene);
  body.position.set(x, y + 0.75, z);
  const head = B.MeshBuilder.CreateSphere('manHead', { diameter: 0.25, segments: 8 }, scene);
  head.parent = body;
  head.position.y = 0.875; // sommet du crâne à 1,75 m
  body.material = head.material = manMat;
  body.isPickable = head.isPickable = false;
  dims.push({ node: body, roof });
  dimLabel(['1,75 m'], [x, y + 2.05, z], roof, 0.45, 0.8);
}
// Construites à la première demande : une cinquantaine d'étiquettes, chacune avec son image en mémoire.
let dimsBuilt = false;
function buildDims() {
  dimsBuilt = true;
  // Zones : les pièces de chaque bâtiment, puis les espaces extérieurs.
  const zones = BUILDINGS.flatMap((b) => anchors[b.id].rooms);
  zones.push({ name: 'Piscine', x0: POOL.x0, x1: POOL.x1, z0: POOL.z0, z1: POOL.z1, y: 0, roof: false, man: [5.3, 1.3], manY: 0.05 });
  for (const b of BUILDINGS.filter((u) => u.plan === 'grand')) {
    zones.push({ name: 'Terrasse privative', x0: b.x0, x1: b.x0 + b.width, z0: -0.2, z1: 3.4, y: b.level + 0.08, roof: false });
  }
  const gridLines = { false: [], true: [] }, gridColors = { false: [], true: [] };
  const EDGE = new B.Color4(0.71, 0.33, 0.1, 1), GRID = new B.Color4(0.71, 0.33, 0.1, 0.45);
  for (const z of zones) {
    const w = z.x1 - z.x0, d = z.z1 - z.z0, y = z.y + 0.03;
    const add = (a, b, c) => { gridLines[z.roof].push([new V3(a[0], y, a[1]), new V3(b[0], y, b[1])]); gridColors[z.roof].push([c, c]); };
    add([z.x0, z.z0], [z.x1, z.z0], EDGE); add([z.x1, z.z0], [z.x1, z.z1], EDGE);
    add([z.x1, z.z1], [z.x0, z.z1], EDGE); add([z.x0, z.z1], [z.x0, z.z0], EDGE);
    for (let x = z.x0 + 1; x < z.x1 - 0.05; x++) add([x, z.z0], [x, z.z1], GRID); // un carreau = 1 m × 1 m
    for (let q = z.z0 + 1; q < z.z1 - 0.05; q++) add([z.x0, q], [z.x1, q], GRID);
    dimLabel([z.name, `${num(w)} × ${num(d)} m`, `${num(Math.round(w * d * 10) / 10)} m²`], [(z.x0 + z.x1) / 2, z.y + 1.05, (z.z0 + z.z1) / 2], z.roof);
    if (z.man) mannequin(z.man[0], z.manY ?? z.y, z.man[1], z.roof);
  }
  for (const roof of [false, true]) {
    const ls = B.MeshBuilder.CreateLineSystem('grid', { lines: gridLines[roof], colors: gridColors[roof] }, scene);
    ls.isPickable = false;
    dims.push({ node: ls, roof });
  }
  dimLabel(['Parcelle 1A', '66 m de long'], [0, 2.2, PARCEL.z1], false, 2.5, 9);
  // Hauteur du mur de pierre au droit du milieu de chaque logement : niveau du logement moins niveau du chemin du bas.
  const wallH = (x, level) => (level - southH(x)).toFixed(2).replace('.', ',');
  for (const [x, level] of [[-19.65, -2], [0, 0], [17.15, 2]]) {
    dimLabel(['Mur de pierre', `chemin ${wallH(x, level)} m`, 'sous le logement'], [x, southH(x) + 0.7, PARCEL.z1 + 0.5], false);
  }
  dimLabel(['Mur de pierre', `au plus bas : ${wallH(-9.5, -2)} m`], [-11.2, southH(-11.2) + 0.7, PARCEL.z1 + 0.5], false);
  mannequin(1.6, southH(1.6) + 0.03, PARCEL.z1 + 1, false); // une personne au pied du mur, pour l'échelle
  dimLabel(['Parcelle 1A', '21 m de large'], [PARCEL.x1, 4.2, 0], false, 2.5, 9);
}
function showDims(on) {
  if (on && !dimsBuilt) buildDims();
  dimsOn = on;
  dims.forEach((d) => d.node.setEnabled(on && (!d.roof || roofsOn)));
  // Les grands panneaux de noms masqueraient les cotes : on les retire tant que les surfaces sont affichées.
  if (scene.activeCamera && scene.activeCamera.name !== 'walk') showLabels(document.getElementById('labels').checked && !on);
}
showDims(false);
// Les étiquettes gardent une taille lisible à l'écran : elles grossissent avec la distance, entre deux bornes.
scene.onBeforeRenderObservable.add(() => {
  if (!dimsOn || !scene.activeCamera) return;
  const eye = scene.activeCamera.position;
  for (const d of dims) {
    if (d.min === undefined) continue;
    const s = Math.max(d.min, Math.min(d.max, V3.Distance(eye, d.node.position) * 0.12));
    d.node.scaling.set(s, s, s);
  }
});

// --- Caméras : survol (orbite) et marche à pied (gravité + collisions) ---
const orbit = new B.ArcRotateCamera('orbit', 0, 1, 60, V3.Zero(), scene);
orbit.lowerRadiusLimit = 2;
orbit.upperRadiusLimit = 500;
orbit.lowerBetaLimit = 0.02;
orbit.upperBetaLimit = Math.PI / 2 - 0.04; // la vue ne passe pas sous le sol
orbit.wheelPrecision = 4;
orbit.panningSensibility = 0; // pas de déplacement au clic droit : certains navigateurs (Vivaldi) y lisent un geste qui ferme l'onglet
orbit.inputs.removeByType('ArcRotateCameraKeyboardMoveInput'); // les flèches servent à déplacer la vue, voir plus bas
orbit.minZ = 0.3;
orbit.maxZ = 12000;
orbit.fov = 0.9;

const walk = new B.UniversalCamera('walk', new V3(0, 1.85, 1), scene);
walk.minZ = 0.08;
walk.maxZ = 12000;
walk.fov = 0.96; // 55° : un grand-angle plus fort fait paraître les pièces plus petites
const PACE = 0.095, RUN = 0.25; // la vitesse réelle vaut environ 15,8 × ce réglage : 1,5 m/s au pas, 4 m/s en courant (Maj)
walk.speed = PACE;
walk.angularSensibility = 2500;
walk.inertia = 0.8;
walk.ellipsoid = new V3(0.28, 0.85, 0.28);
walk.checkCollisions = true;
walk.applyGravity = false; // la gravité du moteur fait glisser en arrière sur les escaliers : on gère la chute nous-mêmes, voir plus bas
walk.keysUp = [90, 87, 38];
walk.keysDown = [83, 40];
walk.keysLeft = [81, 65, 37];
walk.keysRight = [68, 39];

// --- Rendu : occlusion ambiante dans les angles, tons photographiques, léger halo, anticrénelage ---
const cameras = [orbit, walk];
const HALF = B.Constants.TEXTURETYPE_HALF_FLOAT; // la lumière est calculée en haute dynamique jusqu'au bout
// L'adresse peut forcer le choix des effets coûteux : …/?effets=1 (toujours) ou …/?effets=0 (jamais).
const wanted = new URLSearchParams(location.search).get('effets');
let ssao = null;
if (PROFILE.effects && wanted !== '0' && B.SSAO2RenderingPipeline.IsSupported) {
  // Tampon de géométrie classique (true) : le mode « pré-passe » du moteur dérègle les étiquettes transparentes.
  // Tampons au plus juste : la profondeur tient en un seul nombre, l'orientation en demi-précision (par défaut, le
  // moteur réserve quatre nombres en pleine précision pour chacun).
  const { DEPTH_TEXTURE_TYPE: depth, NORMAL_TEXTURE_TYPE: normal } = B.GeometryBufferRenderer;
  scene.enableGeometryBufferRenderer(1, B.Constants.TEXTUREFORMAT_DEPTH16, {
    [depth]: { textureType: B.Constants.TEXTURETYPE_FLOAT, textureFormat: B.Constants.TEXTUREFORMAT_R },
    [normal]: { textureType: HALF, textureFormat: B.Constants.TEXTUREFORMAT_RGBA },
  });
  ssao = new B.SSAO2RenderingPipeline('ssao', scene, { ssaoRatio: 0.5, blurRatio: 1 }, cameras, true, HALF);
  ssao.radius = 1.3;
  ssao.totalStrength = 1.15;
  ssao.base = 0;
  ssao.samples = 16;
  ssao.maxZ = 160;
  ssao.minZAspect = 0.4;
  ssao.expensiveBlur = true;
  ssao.textureSamples = 4;
}
// Sur mobile, les tons photographiques sont calculés directement par les matériaux, sans image intermédiaire.
let pipe = null;
if (PROFILE.effects) {
  pipe = new B.DefaultRenderingPipeline('rendu', true, scene, cameras);
  // Un seul lissage des contours : celui de l'occlusion ambiante, qui reçoit la scène en premier, ou à défaut celui-ci.
  pipe.samples = ssao ? 1 : 4;
  pipe.fxaaEnabled = true;
  pipe.bloomEnabled = true;
  pipe.bloomThreshold = 0.9;
  pipe.bloomWeight = 0.16;
  pipe.bloomKernel = 48;
  pipe.bloomScale = 0.5;
  pipe.imageProcessingEnabled = true;
}
const tones = scene.imageProcessingConfiguration;
tones.toneMappingEnabled = true;
tones.toneMappingType = B.ImageProcessingConfiguration.TONEMAPPING_ACES;
tones.exposure = EXPOSURE;
tones.contrast = 1.08;

// Les ombres en cascade couvrent ce que la caméra regarde : près en marche, plus loin en survol.
scene.onBeforeRenderObservable.add(() => {
  const far = scene.activeCamera === walk ? PROFILE.shadowFar.walk : Math.min(PROFILE.shadowFar.orbit, Math.max(160, orbit.radius * 2.4));
  if (Math.abs(far - shadows.shadowMaxZ) > far * 0.08) shadows.shadowMaxZ = far;
});

// Carte graphique trop lente : on retire l'occlusion ambiante, l'effet le plus coûteux, pour garder une visite fluide.
const dropSsao = () => {
  if (!ssao) return;
  ssao.dispose(true); // détache l'effet des caméras et libère son tampon de géométrie
  scene.postProcessRenderPipelineManager.removePipeline('ssao'); // sinon le moteur interroge encore l'effet détruit
  ssao = null;
  pipe.samples = 4; // le lissage des contours revient à l'effet suivant
};
if (ssao && wanted === null) {
  let slow = 0;
  const timer = setInterval(() => {
    if (!ssao) return clearInterval(timer);
    if (document.hidden || performance.now() < 8000) return;
    slow = engine.getFps() < 20 ? slow + 1 : 0;
    if (slow >= 4) dropSsao();
  }, 1500);
}
// Même principe sur mobile : si l'image saccade, on dessine moins de points.
if (MOBILE) {
  let slow = 0;
  const timer = setInterval(() => {
    if (document.hidden || performance.now() < 10000) return;
    slow = engine.getFps() < 24 ? slow + 1 : 0;
    if (slow < 4) return;
    engine.setHardwareScalingLevel(1);
    clearInterval(timer);
  }, 1500);
}
if (import.meta.env.DEV) window.__dropSsao = dropSsao; // pour vérifier le repli à la main

const ORBIT = [
  { id: 'ensemble', name: "Vue d'ensemble", pos: [38, 30, -50], tgt: [-4, 0, 6] },
  { id: 'sudest', name: 'Depuis le sud-est', pos: [44, 28, 40], tgt: [0, 0, -1] },
  { id: 'lagon', name: 'Depuis le lagon', pos: [-8, 12, 70], tgt: [0, 1, 0] },
  { id: 'niveaux', name: 'Murs entre niveaux', pos: [-27, 8, 13], tgt: [-2, -0.5, 1.5] },
  { id: 'mur', name: 'Mur du chemin du bas', pos: [-25, -2, 17.4], tgt: [-6, -2.2, 9.5] },
  { id: 'plan', name: 'Plan du rez-de-chaussée', pos: [-9, 76, 0.5], tgt: [-9, 0, 0], roofs: false, plan: true },
  { id: 'etage', name: 'Plan des rooftops', pos: [-9, 76, 0.5], tgt: [-9, 0, 0], roofs: true, top: false, plan: true },
];
const south = (p) => [p[0], p[1] - 0.25, p[2] + 10];
const WALK = [
  { id: 'piscine', name: 'Bord de piscine', pos: [-2.2, 1.9, POOL.z0 - 1.2], look: [-1, 1.4, POOL.z0 + 8] },
  { id: 'arrivee', name: 'Arrivée', pos: [25.2, 3.9, -8.9], look: [10, 3.2, -8.5] },
  { id: 'escC', name: 'Escalier C → piscine', pos: [-14.6, -0.2, (STAIR_C.z0 + STAIR_C.z1) / 2], look: [-9, 0.3, (STAIR_C.z0 + STAIR_C.z1) / 2] },
  { id: 'escA', name: 'Escalier A → piscine', pos: [10.8, 3.8, 0.4], look: [7.5, 1.6, 3.6] },
  { id: 'chemin', name: 'Chemin du bas', pos: [5, southH(5) + 1.8, 13.2], look: [-12, 0.2, 9] },
  ...BUILDINGS.map((b) => ({ id: 'roof' + b.id, name: (anchors[b.id].studio ? 'Terrasse studio ' : 'Rooftop ') + b.id, pos: anchors[b.id].roof, look: south(anchors[b.id].roof) })),
  ...BUILDINGS.flatMap((b) => (anchors[b.id].spots || []).map((s) => ({ ...s, id: s.id + b.id, name: `${s.name} ${b.id}` }))),
  ...BUILDINGS.filter((b) => anchors[b.id].studio).map((b) => ({ id: 'studio' + b.id, name: 'Studio sur ' + b.id, pos: anchors[b.id].studio, look: south(anchors[b.id].studio) })),
  ...BUILDINGS.map((b) => ({ id: 'sejour' + b.id, name: 'Séjour ' + b.id, pos: anchors[b.id].sejour, look: anchors[b.id].look })),
  ...BUILDINGS.map((b) => ({ id: 'chambre' + b.id, name: 'Chambre ' + b.id, pos: anchors[b.id].chambre, look: south(anchors[b.id].chambre) })),
  ...BUILDINGS.filter((b) => anchors[b.id].chambre2).map((b) => ({ id: 'chambre2' + b.id, name: '2e chambre ' + b.id, pos: anchors[b.id].chambre2, look: anchors[b.id].look2 })),
  ...BUILDINGS.filter((b) => anchors[b.id].haut1).flatMap((b) => [1, 2].filter((n) => anchors[b.id]['haut' + n]).map((n) => ({
    id: `haut${b.id}${n}`, name: `Chambre haute ${b.id}${n}`, pos: anchors[b.id]['haut' + n], look: south(anchors[b.id]['haut' + n]),
  }))),
];

// --- Interface ---
const $ = (id) => document.getElementById(id);
const buttons = [];
let currentView = '';
const press = (id) => buttons.forEach((b) => {
  const on = b.dataset.id === id;
  b.setAttribute('aria-pressed', on ? 'true' : 'false');
  if (on) {
    currentView = id;
    $('menuName').textContent = b.textContent;
  }
});
// Sur mobile, le panneau est un tiroir : fermé, il laisse tout l'écran à la visite.
function openPanel(on) {
  document.body.classList.toggle('panel-open', on);
  $('menu').setAttribute('aria-expanded', on ? 'true' : 'false');
}
$('menu').addEventListener('click', () => openPanel(!document.body.classList.contains('panel-open')));
$('close').addEventListener('click', () => { openPanel(false); $('menu').focus(); });
if (MOBILE) canvas.addEventListener('pointerdown', () => openPanel(false));
// Écran en hauteur : on recule en survol et on élargit le champ à pied, sinon les côtés de la scène sont coupés.
const portrait = () => (MOBILE ? Math.max(1, Math.min(1.8, 1.05 / (canvas.clientWidth / canvas.clientHeight))) : 1);
const setWalkFov = () => { walk.fov = portrait() > 1 ? 1.2 : 0.96; };
// La scène prend d'office la première caméra créée comme caméra active, sans lui brancher la souris :
// on suit donc nous-mêmes quelle caméra a ses commandes branchées.
let controlled = null;
function use(cam) {
  document.body.classList.toggle('walking', cam === walk);
  if (controlled === cam) return;
  if (controlled) controlled.detachControl();
  scene.activeCamera = cam;
  cam.attachControl(canvas, true);
  controlled = cam;
}
// roofs : tout ce qui est au niveau des toits (rooftops, étage des chambres). top : la dalle haute de l'étage.
function showRoofs(on, top = on) {
  (groups.roofs || []).forEach((m) => m.setEnabled(on));
  (groups.top || []).forEach((m) => m.setEnabled(on && top));
  roofsOn = on;
  showDims(dimsOn);
  $('roofs').checked = on;
}
function showLabels(on) {
  labels.forEach((p) => p.setEnabled(on));
}
function goOrbit(v) {
  if (document.pointerLockElement) document.exitPointerLock();
  use(orbit);
  showRoofs(v.roofs !== false, v.top); // chaque vue repart avec ses toits : seuls les plans en retirent
  showLabels($('labels').checked && !dimsOn);
  orbit.setTarget(V3.FromArray(v.tgt));
  orbit.setPosition(V3.FromArray(v.pos));
  if (MOBILE && v.plan) {
    // Plans : pas de panneau à contourner, on centre ; en hauteur, la parcelle se lit dans le sens long de l'écran.
    orbit.target.x = 0;
    if (portrait() > 1) orbit.alpha += Math.PI / 2;
    orbit.radius = portrait() > 1 ? 88 : 60;
  } else orbit.radius *= portrait();
  press(v.id);
  $('hint').textContent = MOBILE ? 'Un doigt pour tourner · deux doigts pour zoomer et déplacer' : 'Glisser pour tourner · molette pour zoomer · flèches ou Maj + glisser pour déplacer';
}
let lastStart = null;
function goWalk(v) {
  lastStart = v;
  use(walk);
  setWalkFov();
  showRoofs(true);
  showLabels(false); // à hauteur d'œil, les étiquettes gênent la vue
  walk.position = V3.FromArray(v.pos);
  walk.cameraDirection.set(0, 0, 0);
  walk.setTarget(V3.FromArray(v.look));
  press(v.id);
  canvas.focus();
  walkHint();
}
function addButtons(list, host, fn) {
  for (const v of list) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = v.name;
    b.dataset.id = v.id;
    b.addEventListener('click', () => { fn(v); openPanel(false); });
    host.appendChild(b);
    buttons.push(b);
  }
}
for (const v of VERSIONS) {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = v.name;
  b.dataset.version = v.id;
  b.setAttribute('aria-pressed', v.id === VERSION ? 'true' : 'false');
  b.addEventListener('click', () => { if (v.id !== VERSION) openVersion(v.id, currentView); });
  $('version').appendChild(b);
}
addButtons(ORBIT, $('orbit'), goOrbit);
addButtons(WALK, $('walk'), goWalk);
$('roofs').addEventListener('change', (e) => showRoofs(e.target.checked));
$('labels').addEventListener('change', (e) => showLabels(e.target.checked && !dimsOn && scene.activeCamera !== walk));
$('dims').addEventListener('change', (e) => showDims(e.target.checked));
$('hour').addEventListener('input', (e) => {
  const h = parseFloat(e.target.value);
  setHour(h);
  $('hourOut').textContent = `${Math.floor(h)} h ${String(Math.round((h % 1) * 60)).padStart(2, '0')}`;
});

setHour(10);
// Un point de vue peut être ouvert directement par l'adresse : …/#sejourA, …/#plan, etc.
const start = [...ORBIT, ...WALK].find((v) => '#' + v.id === location.hash);
if (start && WALK.includes(start)) goWalk(start);
else goOrbit(start || ORBIT[0]);

if (import.meta.env.DEV) Object.assign(window, { __scene: scene, __walk: WALK, __goWalk: goWalk }); // pratique pour inspecter la scène depuis la console
// --- Déplacer la vue en survol : flèches ou ZQSD / WASD, ou Maj + glisser ---
const held = new Set();
const PAN_KEYS = { ArrowUp: [0, 1], KeyW: [0, 1], ArrowDown: [0, -1], KeyS: [0, -1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0] };
function panOrbit(right, forward) {
  const f = orbit.target.subtract(orbit.position);
  f.y = 0;
  if (f.lengthSquared() < 1e-6) f.set(0, 0, 1); // vue plongeante : le haut de l'écran pointe vers le sud
  f.normalize();
  orbit.target.addInPlaceFromFloats(-f.z * right + f.x * forward, 0, f.x * right + f.z * forward);
}
window.addEventListener('keydown', (e) => {
  if (scene.activeCamera !== orbit || !PAN_KEYS[e.code] || e.target.tagName === 'INPUT') return;
  held.add(e.code);
  e.preventDefault();
});
window.addEventListener('keyup', (e) => held.delete(e.code));
window.addEventListener('blur', () => held.clear());
scene.onBeforeRenderObservable.add(() => {
  if (scene.activeCamera !== orbit || !held.size) return;
  const step = orbit.radius * 0.35 * (engine.getDeltaTime() / 1000);
  for (const code of held) panOrbit(PAN_KEYS[code][0] * step, PAN_KEYS[code][1] * step);
});
if (MOBILE) {
  touchControls({
    scene, canvas, walk, orbit, pad: $('stick'), pace: PACE,
    pan: (dx, dy) => panOrbit(-dx * orbit.radius * 0.0016, dy * orbit.radius * 0.0016),
  });
}
let drag = null;
canvas.addEventListener('pointerdown', (e) => {
  if (scene.activeCamera !== orbit || !e.shiftKey || e.button !== 0) return;
  drag = { x: e.clientX, y: e.clientY };
  orbit.detachControl(); // pas de rotation pendant qu'on déplace
  canvas.setPointerCapture(e.pointerId);
}, true);
canvas.addEventListener('pointermove', (e) => {
  if (!drag) return;
  const k = orbit.radius * 0.0016;
  panOrbit(-(e.clientX - drag.x) * k, (e.clientY - drag.y) * k);
  drag = { x: e.clientX, y: e.clientY };
});
const endDrag = () => {
  if (!drag) return;
  drag = null;
  if (scene.activeCamera === orbit) orbit.attachControl(canvas, true);
};
canvas.addEventListener('pointerup', endDrag);
canvas.addEventListener('pointercancel', endDrag);
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

// --- Gravité du mode marche : on redescend vers le sol sous les pieds, sans jamais repousser en arrière sur une pente ---
const EYE = 1.74; // hauteur des yeux au-dessus du sol
const down = new B.Ray(V3.Zero(), new V3(0, -1, 0), 60);
scene.onBeforeRenderObservable.add(() => {
  if (scene.activeCamera !== walk) return;
  down.origin.copyFrom(walk.position);
  const hit = scene.pickWithRay(down, (m) => m.checkCollisions && m.isEnabled());
  if (!hit || !hit.hit) return;
  const gap = hit.distance - EYE;
  if (gap > 0.01) walk.position.y -= Math.min(gap, 7 * Math.min(engine.getDeltaTime(), 50) / 1000);
});

// --- Regard à la souris en mode marche : un clic dans la scène capture le pointeur, Échap le libère ---
// Déclarée en fonction, donc utilisable dès le chargement : une adresse directe vers une vue à pied (…/#roofC)
// appelle goWalk() plus haut dans ce fichier, avant cette ligne.
function locked() {
  return document.pointerLockElement === canvas;
}
function walkHint() {
  if (MOBILE) return void ($('hint').textContent = 'Manette pour marcher · glisser sur l\'image pour regarder');
  $('hint').textContent = locked()
    ? 'Bougez la souris pour regarder · flèches ou ZQSD pour marcher · Maj pour courir · Échap pour libérer la souris'
    : 'Cliquez dans la scène pour regarder à la souris · flèches ou ZQSD pour marcher · Maj pour courir';
}
canvas.addEventListener('click', () => {
  if (!MOBILE && scene.activeCamera === walk && !locked() && canvas.requestPointerLock) {
    const p = canvas.requestPointerLock();
    if (p && p.catch) p.catch(() => {}); // refusé par le navigateur : le glisser au clic gauche reste disponible
  }
});
// Pointeur capturé : on oriente le regard nous-mêmes (celui du moteur saute par à-coups), d'où sa sensibilité neutralisée.
let lockedAt = 0;
document.addEventListener('pointerlockchange', () => {
  walk.angularSensibility = locked() ? 1e9 : 2500;
  lockedAt = performance.now();
  if (scene.activeCamera === walk) walkHint();
});
document.addEventListener('mousemove', (e) => {
  if (!locked() || scene.activeCamera !== walk || performance.now() - lockedAt < 150) return;
  const clamp = (v) => Math.max(-120, Math.min(120, v)); // certains navigateurs envoient un écart aberrant de temps en temps
  walk.rotation.y -= clamp(e.movementX) / 700; // repère main droite : souris à droite = angle qui diminue
  walk.rotation.x = Math.max(-1.4, Math.min(1.4, walk.rotation.x + clamp(e.movementY) / 700));
});

// Maj maintenue : courir.
window.addEventListener('keydown', (e) => { if (e.key === 'Shift') walk.speed = RUN; });
window.addEventListener('keyup', (e) => { if (e.key === 'Shift') walk.speed = PACE; });
window.addEventListener('blur', () => { walk.speed = PACE; });

// Filet de sécurité : si le marcheur passe sous le terrain, on le ramène à son point de départ.
scene.onBeforeRenderObservable.add(() => {
  if (scene.activeCamera === walk && walk.position.y < -6 && lastStart) goWalk(lastStart);
});
// Modèles 3D (tables bistrot, plantes) : chargés après coup, puis rattachés à leur groupe pour suivre l'affichage des toits.
const propsReady = loadProps(scene, PROFILE.props ? k.props : [], shadows, (m, group) => {
  (groups[group] = groups[group] || []).push(m);
  if (group === 'roofs' || group === 'top') m.setEnabled(roofsOn);
});
// Une fois tout envoyé à la carte graphique, la copie des volumes en mémoire vive ne sert plus qu'à arrêter le
// marcheur : on la libère partout ailleurs. La géométrie est partagée par les copies d'un même modèle.
propsReady.then(() => scene.executeWhenReady(() => {
  const kept = new Set(scene.meshes.filter((m) => m.checkCollisions).map((m) => m.geometry));
  for (const g of new Set(scene.meshes.map((m) => m.geometry))) {
    if (!g || kept.has(g)) continue;
    // Pas g.clearCachedData() : il vide aussi les index, dont le moteur a besoin pour trier les pièces transparentes.
    for (const kind of g.getVerticesDataKinds()) g.getVertexBuffer(kind)._buffer._data = null;
  }
}));
if (import.meta.env.DEV) window.__propsReady = propsReady;
engine.runRenderLoop(() => scene.render());
window.addEventListener('resize', () => {
  engine.resize();
  setWalkFov();
});
