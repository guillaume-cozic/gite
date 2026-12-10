import * as B from '@babylonjs/core';
import '@babylonjs/loaders/glTF';
import { ASSETS } from './materials.js';

// Modèles 3D photographiés (Poly Haven, licence CC0), rangés dans public/assets/models/<dossier>/.
// - variants : le fichier contient plusieurs plantes posées côte à côte ; chacune devient une variante, recentrée ;
// - skip : pièces écartées (la terre du pot compte à elle seule 54 000 triangles) ;
// - scale : mise à l'échelle de base (l'aloès est un modèle de table, agrandi en pot de terrasse).
const MODELS = {
  bistro: { dir: 'outdoor_table_chair_set_01' },
  potted: { dir: 'potted_plant_02', skip: ['potted_plant_02_dirt'], soil: [0.2, 0.3] },
  fern: { dir: 'fern_02', variants: true },
  anthurium: { dir: 'anthurium_botany_01', variants: true },
};

async function load(scene, key) {
  const def = MODELS[key];
  const res = await B.SceneLoader.ImportMeshAsync('', `${ASSETS}models/${def.dir}/`, `${def.dir}.gltf`, scene);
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
