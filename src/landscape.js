import * as B from './babylon.js';
import { nat, groundH, roadH, southH, linkH, ROAD, SEA_LEVEL, rnd } from './config.js';
import { leafQuad } from './kit.js';
import { PROFILE } from './profile.js';

// Paysage autour de la parcelle : relief, chemins, rivière, lagon, arbres, maisons voisines.
// Le ciel photographique est créé à part (sky.js). shadows : les arbres proches portent une ombre.
export function buildLandscape(scene, k, M, shadows) {
  // Relief
  const terrain = B.MeshBuilder.CreateGround('terrain', { width: 800, height: 700, subdivisionsX: 320, subdivisionsY: 280, updatable: true }, scene);
  const pos = terrain.getVerticesData(B.VertexBuffer.PositionKind);
  const uv = terrain.getVerticesData(B.VertexBuffer.UVKind);
  const tile = M.grass.metadata.tile, tint = [];
  // Bruit lissé entre -1 et 1 : des nappes irrégulières, sans motif répété.
  const hash = (i, j) => {
    const h = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
    return h - Math.floor(h);
  };
  const patch = (x, z) => {
    const i = Math.floor(x), j = Math.floor(z), fx = x - i, fz = z - j;
    const sx = fx * fx * (3 - 2 * fx), sz = fz * fz * (3 - 2 * fz);
    const a = hash(i, j) + (hash(i + 1, j) - hash(i, j)) * sx, b = hash(i, j + 1) + (hash(i + 1, j + 1) - hash(i, j + 1)) * sx;
    return 2 * (a + (b - a) * sz) - 1;
  };
  for (let i = 0, j = 0; i < pos.length; i += 3, j += 2) {
    pos[i + 2] += 160;
    pos[i + 1] = groundH(pos[i], pos[i + 2]);
    uv[j] = pos[i] / tile;
    uv[j + 1] = pos[i + 2] / tile;
    // Grandes nappes plus claires ou plus sombres : sans elles, l'herbe répétée ferait un damier vu de loin.
    const x = pos[i], z = pos[i + 2];
    const n = 0.9 * patch(x / 46, z / 46) + 0.6 * patch(x / 17 + 9, z / 17 - 4) + 0.5 * patch(x / 130 - 3, z / 130 + 7);
    const v = 0.92 + 0.11 * n;
    tint.push(v * (1 + 0.05 * n), v, v * (1 - 0.06 * n), 1);
  }
  terrain.updateVerticesData(B.VertexBuffer.PositionKind, pos);
  terrain.updateVerticesData(B.VertexBuffer.UVKind, uv);
  terrain.setVerticesData(B.VertexBuffer.ColorKind, tint);
  const normals = [];
  B.VertexData.ComputeNormals(pos, terrain.getIndices(), normals);
  let up = 0;
  for (let i = 1; i < normals.length; i += 3) up += normals[i];
  if (up < 0) for (let i = 0; i < normals.length; i++) normals[i] = -normals[i];
  terrain.updateVerticesData(B.VertexBuffer.NormalKind, normals);
  terrain.refreshBoundingInfo();
  terrain.material = M.grass;
  terrain.receiveShadows = true;
  terrain.isPickable = false;

  // Ruban posé sur le sol entre deux bords : sert aux chemins et à la rivière.
  const ribbon = (left, right, mat) => {
    const v = (p) => new B.Vector3(p[0], p[1], p[2]);
    const r = B.MeshBuilder.CreateRibbon('rib', { pathArray: [left.map(v), right.map(v)], sideOrientation: B.Mesh.DOUBLESIDE }, scene);
    // Texture à l'échelle réelle : plaquée vue de dessus, tous les « tile » mètres.
    const t = (mat.metadata && mat.metadata.tile) || 3;
    const rp = r.getVerticesData(B.VertexBuffer.PositionKind), ruv = [];
    for (let i = 0; i < rp.length; i += 3) ruv.push(rp[i] / t, rp[i + 2] / t);
    r.setVerticesData(B.VertexBuffer.UVKind, ruv);
    r.material = mat;
    r.receiveShadows = true;
    r.isPickable = false;
    return r;
  };
  const along = (a, b, step, fn) => {
    const out = [];
    for (let t = a; t <= b + 1e-6; t += step) out.push(fn(t));
    return out;
  };

  // Chemins de sortie de 4 m au nord et au sud, raccord à l'est, servitude de passage vers l'est.
  // Le chemin du bas (sud) passe 1,20 m sous les logements ; le raccord à l'est descend le rejoindre.
  for (const [s, h] of [[-1, roadH], [1, southH]]) {
    ribbon(
      along(ROAD.x0, ROAD.x1, 3, (x) => [x, h(x) + 0.03, s * ROAD.z0]),
      along(ROAD.x0, ROAD.x1, 3, (x) => [x, h(x) + 0.03, s * ROAD.z1]),
      M.gravel,
    );
  }
  ribbon(
    along(-ROAD.z1, ROAD.z1, 1, (z) => [33.2, linkH(z) + 0.04, z]),
    along(-ROAD.z1, ROAD.z1, 1, (z) => [ROAD.x1, linkH(z) + 0.04, z]),
    M.gravel,
  );
  ribbon(
    along(ROAD.x1, 220, 4, (x) => [x, Math.max(nat(x, -2), nat(x, 2)) + 0.12, -2]),
    along(ROAD.x1, 220, 4, (x) => [x, Math.max(nat(x, -2), nat(x, 2)) + 0.12, 2]),
    M.gravel,
  );

  // Rivière dans la ravine à l'ouest, qui descend vers le lagon.
  ribbon(
    along(-120, 345, 5, (z) => [-44.6 + 2 * Math.sin(z * 0.03), nat(-43, z) + 0.25, z]),
    along(-120, 345, 5, (z) => [-41.4 + 2 * Math.sin(z * 0.03), nat(-43, z) + 0.25, z]),
    M.river,
  );
  for (let i = 0; i < 40; i++) {
    const z = -100 + rnd() * 420, x = -43 + 2 * Math.sin(z * 0.03) + (rnd() - 0.5) * 5;
    k.sphere(0.6 + rnd() * 1.1, x, nat(-43, z) + 0.2, z, M.stone, { scale: [1, 0.6, 1], shadow: false });
  }

  // Lagon, îlots de sable, récif, océan.
  const flat = (w, d, x, y, z, mat) => {
    const g = B.MeshBuilder.CreateGround('sea', { width: w, height: d }, scene);
    const t = mat.metadata && mat.metadata.tile;
    if (t) {
      // Sol texturé : la texture garde sa taille réelle au lieu d'être étirée sur toute la nappe.
      const guv = g.getVerticesData(B.VertexBuffer.UVKind);
      for (let i = 0; i < guv.length; i += 2) {
        guv[i] *= w / t;
        guv[i + 1] *= d / t;
      }
      g.setVerticesData(B.VertexBuffer.UVKind, guv);
    }
    g.position.set(x, y, z);
    g.material = mat;
    g.isPickable = false;
    return g;
  };
  flat(12000, 6000, 0, SEA_LEVEL, 3200, M.lagoon);
  flat(12000, 6400, 0, SEA_LEVEL - 0.5, -2900, M.grass); // l'intérieur de l'île, au nord
  flat(12000, 6000, 0, SEA_LEVEL + 1.2, 3900, M.ocean);
  flat(12000, 16, 0, SEA_LEVEL + 1.4, 900, M.foam);
  for (const [x, z, w, d] of [[-380, 640, 420, 60], [300, 700, 520, 50], [-900, 560, 300, 40], [1100, 760, 380, 45]]) {
    k.sphere(1, x, SEA_LEVEL - 0.2, z, M.sand, { scale: [w, 4, d], seg: 16, shadow: false });
    k.sphere(1, x, SEA_LEVEL + 0.2, z, M.leaf, { scale: [w * 0.7, 6, d * 0.55], seg: 16, shadow: false });
  }

  // Arbres : un tronc, un cœur de feuillage et des houppiers en bouquets de feuilles découpées servent de modèles,
  // répétés par instances. Les houppiers existent en trois variantes, tournées au hasard.
  const trunk = B.MeshBuilder.CreateCylinder('trunk', { height: 1, diameterTop: 0.2, diameterBottom: 0.46, tessellation: 8 }, scene);
  const tuv = trunk.getVerticesData(B.VertexBuffer.UVKind);
  for (let i = 1; i < tuv.length; i += 2) tuv[i] *= 4;
  trunk.setVerticesData(B.VertexBuffer.UVKind, tuv);
  trunk.material = M.trunk;
  trunk.isVisible = false;
  const core = B.MeshBuilder.CreateSphere('core', { diameter: 2, segments: 6 }, scene);
  const cuv = core.getVerticesData(B.VertexBuffer.UVKind);
  for (let i = 0; i < cuv.length; i++) cuv[i] *= 9;
  core.setVerticesData(B.VertexBuffer.UVKind, cuv);
  core.material = M.leaf;
  core.isVisible = false;
  // Variantes 0 et 1 : petits houppiers. Variantes 2 et 3 : grands houppiers, bouquets plus petits et plus nombreux,
  // pour que les feuilles gardent à peu près la même taille quelle que soit celle de l'arbre.
  const crowns = [0, 1, 2, 3].map((v) => {
    const g = { positions: [], indices: [], normals: [], uvs: [] }, big = v > 1;
    for (let i = 0; i < (big ? 400 : 230); i++) {
      const cy = -0.5 + 1.5 * k.rand(), a = k.rand() * 6.2832, cr = Math.sqrt(Math.max(0, 1 - cy * cy));
      const dir = [cr * Math.cos(a), cy, cr * Math.sin(a)], d = 0.8 + 0.34 * k.rand();
      const l = Math.hypot(dir[0], dir[1] + 0.3, dir[2]);
      leafQuad(g, k.rand, [dir[0] * d, dir[1] * d, dir[2] * d], dir, (big ? 0.2 : 0.3) + (big ? 0.12 : 0.2) * k.rand(), [dir[0] / l, (dir[1] + 0.3) / l, dir[2] / l]);
    }
    const m = new B.Mesh('crown' + v, scene);
    const vd = new B.VertexData();
    Object.assign(vd, g);
    vd.applyToMesh(m);
    m.material = M.leafCard;
    m.isVisible = false;
    return m;
  });
  for (const m of [trunk, core, ...crowns]) m.receiveShadows = true;
  let shown = true;
  const inst = (src, x, y, z, sx, sy, sz, cast) => {
    const turn = rnd() * 6.2832; // tiré même si l'arbre est omis : le reste du paysage ne bouge pas
    if (!shown) return;
    const m = src.createInstance('i');
    m.position.set(x, y, z);
    m.scaling.set(sx, sy, sz);
    m.rotation.y = turn;
    m.isPickable = false;
    if (cast && shadows) shadows.addShadowCaster(m);
  };
  // Un houppier : cœur opaque (on ne voit pas à travers l'arbre) et bouquets de feuilles autour.
  const crown = (x, y, z, sx, sy, sz, cast) => {
    inst(core, x, y, z, sx * 0.8, sy * 0.8, sz * 0.8, cast);
    inst(crowns[(sx > 2.6 ? 2 : 0) + Math.floor(rnd() * 2)], x, y, z, sx, sy, sz, false);
  };
  const free = (x, z) =>
    !(x > -40 && x < 42 && Math.abs(z) < 18) && !(x > 36 && Math.abs(z) < 5) && Math.abs(x + 43 - 2 * Math.sin(z * 0.03)) > 4;
  for (let t = 0; t < 420; t++) {
    const south = rnd() < 0.75;
    const x = -380 + rnd() * 760, z = south ? 20 + rnd() * 300 : -150 + rnd() * 130;
    const y = nat(x, z);
    if (!free(x, z) || y < SEA_LEVEL + 1.5) continue;
    const s = 2 + rnd() * 2.8;
    shown = (t * 0.618) % 1 < PROFILE.trees;
    const cast = Math.hypot(x, z) < 130; // seuls les arbres proches portent une ombre
    if (rnd() < 0.4) {
      // Arbre élancé (type filao ou eucalyptus) : tronc haut, houppier étagé.
      const h = s * 2.6;
      inst(trunk, x, y + h / 2, z, 1, h, 1, cast);
      for (let i = 0; i < 3; i++) crown(x + (rnd() - 0.5) * s * 0.5, y + h * (0.62 + i * 0.2), z + (rnd() - 0.5) * s * 0.5, s * (0.75 - i * 0.14), s * 0.95, s * (0.75 - i * 0.14), cast);
    } else {
      // Arbre à houppier large : une masse principale et trois lobes autour, pour une silhouette irrégulière.
      inst(trunk, x, y + s * 0.55, z, 1.3, s * 1.1, 1.3, cast);
      crown(x, y + s * 1.6, z, s * 1.05, s * 0.9, s * 1.05, cast);
      const a0 = rnd() * 6.2832;
      for (let i = 0; i < 3; i++) {
        const a = a0 + i * 2.1 + rnd() * 0.6, r = s * (0.55 + 0.25 * rnd()), q = s * (0.55 + 0.2 * rnd());
        crown(x + Math.cos(a) * r, y + s * (1.3 + 0.35 * rnd()), z + Math.sin(a) * r, q, q * 0.8, q, cast);
      }
    }
  }

  // Quelques maisons voisines, pour l'échelle.
  const houses = [[118, 72, 'houseA'], [150, 60, 'houseB'], [175, 95, 'houseC'], [-110, 120, 'houseB'], [95, -60, 'houseB'], [-95, -55, 'houseC']];
  for (const [x, z, paint] of houses) {
    const y = Math.min(nat(x - 5, z - 4), nat(x + 5, z + 4), nat(x - 5, z + 4), nat(x + 5, z - 4));
    k.slab(x - 5.5, x + 5.5, y - 4, y + 0.3, z - 4.5, z + 4.5, M.concrete);
    k.slab(x - 5, x + 5, y + 0.3, y + 3.3, z - 4, z + 4, M[paint]);
    k.slab(x - 5.4, x + 5.4, y + 3.3, y + 3.55, z - 4.4, z + 4.4, M.roofTin);
    k.slab(x - 3.5, x - 1.5, y + 1.3, y + 2.5, z + 3.98, z + 4.03, M.glassCar);
    k.slab(x + 1.5, x + 3.5, y + 1.3, y + 2.5, z + 3.98, z + 4.03, M.glassCar);
  }

  return { terrain };
}
