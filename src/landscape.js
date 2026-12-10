import * as B from '@babylonjs/core';
import { nat, groundH, roadH, southH, linkH, ROAD, SEA_LEVEL, rnd } from './config.js';

// Paysage autour de la parcelle : relief, chemins, rivière, lagon, ciel, nuages, arbres, maisons voisines.
export function buildLandscape(scene, k, M) {
  // Relief
  const terrain = B.MeshBuilder.CreateGround('terrain', { width: 800, height: 700, subdivisionsX: 320, subdivisionsY: 280, updatable: true }, scene);
  const pos = terrain.getVerticesData(B.VertexBuffer.PositionKind);
  const uv = terrain.getVerticesData(B.VertexBuffer.UVKind);
  for (let i = 0, j = 0; i < pos.length; i += 3, j += 2) {
    pos[i + 2] += 160;
    pos[i + 1] = groundH(pos[i], pos[i + 2]);
    uv[j] = pos[i] / 7;
    uv[j + 1] = pos[i + 2] / 7;
  }
  terrain.updateVerticesData(B.VertexBuffer.PositionKind, pos);
  terrain.updateVerticesData(B.VertexBuffer.UVKind, uv);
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

  // Ciel : dôme dégradé de l'horizon au zénith.
  const sky = B.MeshBuilder.CreateSphere('sky', { diameter: 9000, segments: 24, sideOrientation: B.Mesh.BACKSIDE }, scene);
  const sp = sky.getVerticesData(B.VertexBuffer.PositionKind);
  const colors = [];
  const horizon = B.Color3.FromHexString('#D6ECF7'), zenith = B.Color3.FromHexString('#3F8FD6');
  for (let i = 0; i < sp.length; i += 3) {
    const t = Math.pow(Math.min(1, Math.max(0, sp[i + 1] / 4500)), 0.55);
    const c = B.Color3.Lerp(horizon, zenith, t);
    colors.push(c.r, c.g, c.b, 1);
  }
  sky.setVerticesData(B.VertexBuffer.ColorKind, colors);
  const skyMat = new B.StandardMaterial('skyMat', scene);
  skyMat.disableLighting = true;
  skyMat.emissiveColor = new B.Color3(1, 1, 1);
  skyMat.backFaceCulling = false;
  sky.material = skyMat;
  sky.infiniteDistance = true;
  sky.applyFog = false;
  sky.isPickable = false;

  // Nuages : amas de boules aplaties, loin au-dessus du lagon.
  for (let c = 0; c < 22; c++) {
    const a = rnd() * Math.PI * 2, dist = 1300 + rnd() * 2200;
    const cx = Math.cos(a) * dist, cz = Math.sin(a) * dist, cy = 420 + rnd() * 260;
    for (let i = 0; i < 5; i++) {
      const s = 130 + rnd() * 170;
      k.sphere(1, cx + (rnd() - 0.5) * 320, cy + (rnd() - 0.5) * 30, cz + (rnd() - 0.5) * 160, M.cloud, {
        group: 'sky', scale: [s * 1.7, s * 0.45, s], seg: 10, shadow: false,
      });
    }
  }

  // Arbres : un tronc et un houppier servent de modèles, répétés par instances.
  const trunk = B.MeshBuilder.CreateCylinder('trunk', { height: 1, diameterTop: 0.22, diameterBottom: 0.42, tessellation: 6 }, scene);
  trunk.material = M.trunk;
  trunk.isVisible = false;
  const crown = B.MeshBuilder.CreateSphere('crown', { diameter: 2, segments: 5 }, scene);
  crown.material = M.leaf;
  crown.isVisible = false;
  const inst = (src, x, y, z, sx, sy, sz) => {
    const m = src.createInstance('i');
    m.position.set(x, y, z);
    m.scaling.set(sx, sy, sz);
    m.isPickable = false;
  };
  const free = (x, z) =>
    !(x > -40 && x < 42 && Math.abs(z) < 18) && !(x > 36 && Math.abs(z) < 5) && Math.abs(x + 43 - 2 * Math.sin(z * 0.03)) > 4;
  for (let t = 0; t < 420; t++) {
    const south = rnd() < 0.75;
    const x = -380 + rnd() * 760, z = south ? 20 + rnd() * 300 : -150 + rnd() * 130;
    const y = nat(x, z);
    if (!free(x, z) || y < SEA_LEVEL + 1.5) continue;
    const s = 2 + rnd() * 2.8;
    if (rnd() < 0.4) {
      // Arbre élancé (type filao ou eucalyptus) : tronc haut, houppier étagé.
      const h = s * 2.6;
      inst(trunk, x, y + h / 2, z, 1, h, 1);
      for (let i = 0; i < 3; i++) inst(crown, x + (rnd() - 0.5) * s * 0.5, y + h * (0.62 + i * 0.2), z + (rnd() - 0.5) * s * 0.5, s * (0.75 - i * 0.14), s * 0.95, s * (0.75 - i * 0.14));
    } else {
      inst(trunk, x, y + s * 0.55, z, 1.3, s * 1.1, 1.3);
      inst(crown, x, y + s * 1.6, z, s * 1.15, s * 0.95, s * 1.15);
      inst(crown, x + s * 0.6, y + s * 1.35, z + s * 0.3, s * 0.7, s * 0.6, s * 0.7);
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

  return { terrain, sky, skyMat };
}
