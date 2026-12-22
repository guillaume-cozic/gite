import * as B from './babylon.js';
import { GLTFFileLoader } from '@babylonjs/loaders/glTF/glTFFileLoader.js';
import '@babylonjs/loaders/glTF/2.0/glTFLoader.js';
import { ASSETS, IMAGES, REDUCED } from './materials.js';
import { isMinorImage } from './profile.js';

// La forme des modèles est commune aux deux versions ; seules leurs images changent.
B.SceneLoader.OnPluginActivatedObservable.add((loader) => {
  if (loader instanceof GLTFFileLoader) {
    loader.preprocessUrlAsync = async (url) => (url.endsWith('.jpg') ? url.replace(ASSETS, isMinorImage(url) ? REDUCED : IMAGES) : url);
  }
});

// Modèles 3D, rangés dans public/assets/models/<dossier>/ (origine et licences : public/assets/SOURCES.md).
// - variants : le fichier contient plusieurs plantes posées côte à côte ; chacune devient une variante, recentrée ;
// - skip : pièces écartées (la terre du pot compte à elle seule 54 000 triangles) ;
// - file : nom du fichier s'il ne suit pas la règle <dossier>.gltf ;
// - wood : modèle livré sans texture, fondu en une seule pièce et habillé du matériau bois nommé ;
//   unit = mètres par unité du fichier, turn = quart de tour pour que les pieds pointent vers le sud.
const MODELS = {
  bistro: { dir: 'outdoor_table_chair_set_01' },
  potted: { dir: 'potted_plant_02', skip: ['potted_plant_02_dirt'], soil: [0.2, 0.3] },
  fern: { dir: 'fern_02', variants: true },
  anthurium: { dir: 'anthurium_botany_01', variants: true },
  transat: { dir: 'garden_lounger', file: 'garden_lounger.glb', wood: 'teak', unit: 0.0254, turn: Math.PI / 2 },
};

// Le plus grand des trois nombres porte le signe : deux faces dos à dos reçoivent ainsi la même texture.
const canon = (v) => {
  const a = [v.x, v.y, v.z], i = a.reduce((best, x, j) => (Math.abs(x) > Math.abs(a[best]) ? j : best), 0);
  return a[i] < 0 ? v.scale(-1) : v;
};

// Coordonnées de texture d'un modèle en bois livré sans texture : chaque face est habillée à plat, à l'échelle
// réelle, le fil du bois dans le sens de la pièce. Le sens d'une pièce est donné par le deuxième côté de chacun de
// ses triangles, classés par longueur : le plus long est la diagonale de la face, le suivant son grand côté.
function woodGrain(mesh, tile) {
  mesh.convertToUnIndexedMesh();
  const pos = mesh.getVerticesData(B.VertexBuffer.PositionKind);
  const uv = new Float32Array((pos.length / 3) * 2);
  const P = (i) => new B.Vector3(pos[3 * i], pos[3 * i + 1], pos[3 * i + 2]);
  for (let t = 0; t < pos.length / 9; t++) {
    const p = [P(3 * t), P(3 * t + 1), P(3 * t + 2)];
    const e = [p[1].subtract(p[0]), p[2].subtract(p[1]), p[0].subtract(p[2])].sort((a, b) => b.lengthSquared() - a.lengthSquared());
    const n = B.Vector3.Cross(e[0], e[1]);
    if (n.lengthSquared() < 1e-14) continue; // triangle aplati : rien à habiller
    const along = canon(e[1].normalize());
    const across = canon(B.Vector3.Cross(n, along).normalize());
    for (let c = 0; c < 3; c++) {
      uv[2 * (3 * t + c)] = B.Vector3.Dot(p[c], across) / tile;
      uv[2 * (3 * t + c) + 1] = B.Vector3.Dot(p[c], along) / tile;
    }
  }
  mesh.setVerticesData(B.VertexBuffer.UVKind, uv);
}

async function load(scene, key) {
  const def = MODELS[key];
  const res = await B.SceneLoader.ImportMeshAsync('', `${ASSETS}models/${def.dir}/`, def.file || `${def.dir}.gltf`, scene);
  const root = res.meshes[0];
  const variants = [];
  const all = [];
  for (const node of root.getChildren()) {
    if ((def.skip || []).includes(node.name)) continue;
    if (def.variants) node.position.set(0, 0, 0); // chaque plante revient sur son propre pied
    const parts = [node, ...node.getDescendants()].filter((m) => m.getTotalVertices && m.getTotalVertices() > 0);
    if (def.variants) variants.push(parts);
    else all.push(...parts);
  }
  if (!def.variants) variants.push(all);
  for (const parts of variants) {
    for (const m of parts) {
      m.computeWorldMatrix(true);
      m.setParent(null);
      m.bakeCurrentTransformIntoVertices();
      m.isVisible = false; // le modèle sert de moule : seules ses copies sont affichées
      m.isPickable = false;
      m.receiveShadows = true;
    }
  }
  root.dispose();
  if (def.wood) {
    // Une seule pièce, posée au sol et centrée, en mètres, pieds vers le sud.
    const one = B.Mesh.MergeMeshes(variants[0], true, true);
    const { minimum: lo, maximum: hi } = one.getBoundingInfo().boundingBox;
    one.bakeTransformIntoVertices(
      B.Matrix.Translation(-(lo.x + hi.x) / 2, -lo.y, -(lo.z + hi.z) / 2)
        .multiply(B.Matrix.Scaling(def.unit, def.unit, def.unit))
        .multiply(B.Matrix.RotationY(def.turn || 0)),
    );
    one.material = scene.getMaterialByName(def.wood);
    woodGrain(one, one.material.metadata.tile);
    one.isVisible = false;
    one.isPickable = false;
    one.receiveShadows = true;
    variants[0] = [one];
  }
  if (def.soil) {
    // Terre du pot : un simple disque sombre à la place des milliers de grains du modèle.
    const disc = B.MeshBuilder.CreateDisc('soil', { radius: def.soil[0], tessellation: 16 }, scene);
    disc.rotation.x = Math.PI / 2;
    disc.position.y = def.soil[1];
    disc.bakeCurrentTransformIntoVertices();
    const mat = new B.PBRMaterial('soil', scene);
    mat.albedoColor = new B.Color3(0.05, 0.035, 0.025);
    mat.metallic = 0;
    mat.roughness = 1;
    mat.backFaceCulling = false;
    disc.material = mat;
    disc.isVisible = false;
    disc.isPickable = false;
    variants[0].push(disc);
  }
  return variants;
}

// Pose les modèles demandés pendant la construction (Kit.prop). Chaque fichier n'est chargé qu'une fois, puis copié.
// place(copie, groupe) est appelé pour chaque copie posée, afin de la rattacher à son groupe (toits masquables…).
export async function loadProps(scene, props, shadows, place) {
  const keys = [...new Set(props.map((p) => p.model))];
  await Promise.all(
    keys.map(async (key) => {
      let variants;
      try {
        variants = await load(scene, key);
      } catch (e) {
        console.warn(`Modèle 3D « ${key} » non chargé :`, e);
        return;
      }
      props.filter((p) => p.model === key).forEach((p, i) => {
        for (const src of variants[i % variants.length]) {
          const m = src.createInstance(key);
          m.position.set(p.x, p.y, p.z);
          m.rotation.y = p.rot;
          m.scaling.setAll(p.s);
          m.isPickable = false;
          shadows.addShadowCaster(m);
          place(m, p.group);
        }
      });
    }),
  );
}
