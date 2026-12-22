import * as B from './babylon.js';

// Petite boîte à outils de modélisation : on pose des volumes simples, puis finalize() les fusionne
// par groupe et par matériau pour que la scène reste fluide malgré des milliers de pièces.
// Tirage pseudo-aléatoire propre au feuillage : il ne décale pas celui du paysage (config.rnd).
function mulberry(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Ajoute un carré (bouquet de feuilles) : centre c, demi-axes ax et ay, normale d'éclairage n.
function quad(g, c, ax, ay, n, flip) {
  const base = g.positions.length / 3;
  for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    g.positions.push(c[0] + sx * ax[0] + sy * ay[0], c[1] + sx * ax[1] + sy * ay[1], c[2] + sx * ax[2] + sy * ay[2]);
    g.normals.push(n[0], n[1], n[2]);
  }
  g.uvs.push(...(flip ? [1, 0, 0, 0, 0, 1, 1, 1] : [0, 0, 1, 0, 1, 1, 0, 1]));
  g.indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
}
const norm = (v) => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

// Carré orienté selon la direction dir (à peu près), tourné au hasard dans son plan.
export function leafQuad(g, rand, c, dir, size, n) {
  const d = norm([dir[0] + (rand() - 0.5) * 0.9, dir[1] + (rand() - 0.5) * 0.9, dir[2] + (rand() - 0.5) * 0.9]);
  let ax = norm(cross(d, Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]));
  let ay = cross(d, ax);
  const a = rand() * 6.2832, ca = Math.cos(a), sa = Math.sin(a), h = size / 2;
  const bx = [ax[0] * ca + ay[0] * sa, ax[1] * ca + ay[1] * sa, ax[2] * ca + ay[2] * sa];
  const by = [ay[0] * ca - ax[0] * sa, ay[1] * ca - ax[1] * sa, ay[2] * ca - ax[2] * sa];
  quad(g, c, bx.map((v) => v * h), by.map((v) => v * h * (0.8 + 0.4 * rand())), n, rand() < 0.5);
}

export class Kit {
  constructor(scene) {
    this.scene = scene;
    // Atelier : une scène sans carte graphique, où les pièces sont façonnées avant d'être fusionnées. Façonnées dans la
    // vraie scène, elles ouvriraient plus de 8 000 tampons graphiques d'un coup : Safari sur iPhone ferme l'onglet.
    this.shopEngine = new B.NullEngine();
    this.shop = new B.Scene(this.shopEngine);
    this.shop.useRightHandedSystem = scene.useRightHandedSystem;
    B.EngineStore._LastCreatedScene = scene; // la vraie scène reste celle que le moteur prend par défaut
    this.items = [];
    this.props = []; // modèles 3D à poser une fois chargés (voir props.js)
    this.n = 0;
    this.rand = mulberry(20261);
  }

  // Range la forme de la pièce, mise en place, et jette le maillage provisoire.
  _reg(mesh, mat, o = {}) {
    if (o.rot) mesh.rotation.set(o.rot[0], o.rot[1], o.rot[2]);
    if (o.scale) mesh.scaling.set(o.scale[0], o.scale[1], o.scale[2]);
    const data = B.VertexData.ExtractFromMesh(mesh, true, true);
    data.transform(mesh.computeWorldMatrix(true));
    mesh.dispose();
    this.items.push({
      positions: Float32Array.from(data.positions),
      normals: Float32Array.from(data.normals),
      uvs: Float32Array.from(data.uvs),
      indices: Uint32Array.from(data.indices),
      mat,
      group: o.group || 'site',
      collide: !!o.collide,
      shadow: o.shadow !== false && !(mat.alpha < 1),
    });
  }

  // Boîte centrée. Les matériaux texturés portent metadata.tile (mètres par répétition) : la texture garde
  // sa taille réelle sur chaque face, quelles que soient les dimensions de la boîte.
  box(w, h, d, x, y, z, mat, o) {
    const m = B.MeshBuilder.CreateBox('b' + this.n++, { width: w, height: h, depth: d }, this.shop);
    const t = mat.metadata && mat.metadata.tile;
    if (t) {
      // Le moteur numérote les faces ±z, ±x, ±y ; sur les faces ±x, ses axes u et v sont couchés (u suit la hauteur) :
      // on les redresse pour que les assises de pierre et les lames restent horizontales.
      const uv = m.getVerticesData(B.VertexBuffer.UVKind);
      const size = [[w, h, false], [w, h, false], [d, h, true], [d, h, true], [d, w, false], [d, w, false]];
      for (let f = 0; f < 6; f++) {
        const [du, dv, lying] = size[f];
        // Bois : le fil (axe v de la texture) suit la plus grande dimension de la face.
        const turn = mat.metadata.grain && du > dv;
        for (let i = f * 8; i < f * 8 + 8; i += 2) {
          const u = (lying ? uv[i + 1] : uv[i]) * (du / t), v = (lying ? uv[i] : uv[i + 1]) * (dv / t);
          uv[i] = turn ? v : u;
          uv[i + 1] = turn ? u : v;
        }
      }
      m.setVerticesData(B.VertexBuffer.UVKind, uv);
    }
    m.position.set(x, y, z);
    if (mat.metadata && mat.metadata.cardMat && h > 0.3) this._hedgeCards(w, h, d, x, y, z, mat.metadata.cardMat, o);
    return this._reg(m, mat, o);
  }

  // Maillage libre : { positions, indices, normals, uvs }, fusionné comme le reste.
  mesh(g, mat, o) {
    const m = new B.Mesh('m' + this.n++, this.shop);
    const vd = new B.VertexData();
    vd.positions = g.positions;
    vd.indices = g.indices;
    vd.normals = g.normals;
    vd.uvs = g.uvs;
    vd.applyToMesh(m);
    return this._reg(m, mat, o);
  }

  // Modèle 3D à poser (table, plante en pot…) : chargé plus tard, sans bloquer l'affichage.
  prop(model, x, y, z, o = {}) {
    this.props.push({ model, x, y, z, rot: o.rot || 0, s: o.s || 1, group: o.group || 'site' });
  }

  // Bouquets de feuilles découpées sur une haie taillée : le dessus et les quatre faces.
  _hedgeCards(w, h, d, x, y, z, cardMat, o = {}) {
    const g = { positions: [], indices: [], normals: [], uvs: [] }, r = this.rand;
    const faces = [
      [[0, 1, 0], w, d, (a, b) => [a, h / 2, b]],
      [[0, 0, 1], w, h, (a, b) => [a, b, d / 2]],
      [[0, 0, -1], w, h, (a, b) => [a, b, -d / 2]],
      [[1, 0, 0], d, h, (a, b) => [w / 2, b, a]],
      [[-1, 0, 0], d, h, (a, b) => [-w / 2, b, a]],
    ];
    for (const [nrm, fa, fb, at] of faces) {
      const count = Math.round(fa * fb * 7);
      const light = norm([nrm[0], nrm[1] + 0.6, nrm[2]]);
      for (let i = 0; i < count; i++) {
        const p = at((r() - 0.5) * fa, (r() - 0.5) * fb * 0.94);
        const out = 0.02 + r() * 0.07;
        leafQuad(g, r, [x + p[0] + nrm[0] * out, y + p[1] + nrm[1] * out, z + p[2] + nrm[2] * out], nrm, 0.3 + r() * 0.16, light);
      }
    }
    if (g.indices.length) this.mesh(g, cardMat, { group: o.group });
  }

  // Bouquets de feuilles autour d'un arbuste (ellipsoïde de rayons rx, ry, rz).
  _bushCards(x, y, z, rx, ry, rz, cardMat, o = {}) {
    const g = { positions: [], indices: [], normals: [], uvs: [] }, r = this.rand;
    const size = Math.min(0.5, Math.max(0.24, 0.85 * Math.min(rx, ry, rz)));
    const count = Math.max(14, Math.min(90, Math.round((4.2 * (rx * ry + rx * rz + ry * rz)) / (size * size * 0.4))));
    for (let i = 0; i < count; i++) {
      const cy = -0.35 + 1.35 * r(), a = r() * 6.2832, cr = Math.sqrt(Math.max(0, 1 - cy * cy));
      const dir = [cr * Math.cos(a), cy, cr * Math.sin(a)];
      const k = 0.9 + 0.16 * r();
      leafQuad(g, r, [x + dir[0] * rx * k, y + dir[1] * ry * k, z + dir[2] * rz * k], dir, size * (0.8 + 0.4 * r()), norm([dir[0], dir[1] + 0.35, dir[2]]));
    }
    this.mesh(g, cardMat, { group: o.group });
  }

  // Boîte donnée par ses deux coins opposés.
  slab(x0, x1, y0, y1, z0, z1, mat, o) {
    return this.box(Math.abs(x1 - x0), y1 - y0, Math.abs(z1 - z0), (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, mat, o);
  }

  cyl(dTop, dBottom, h, x, y, z, mat, o = {}) {
    const m = B.MeshBuilder.CreateCylinder(
      'c' + this.n++,
      { height: h, diameterTop: dTop, diameterBottom: dBottom, tessellation: o.tess || 12 },
      this.shop,
    );
    m.position.set(x, y, z);
    return this._reg(m, mat, o);
  }

  sphere(d, x, y, z, mat, o = {}) {
    const m = B.MeshBuilder.CreateSphere('s' + this.n++, { diameter: d, segments: o.seg || 8 }, this.shop);
    m.position.set(x, y, z);
    const t = mat.metadata && mat.metadata.tile;
    if (t) {
      // Texture à l'échelle : répétée selon le tour et la hauteur réels de la boule.
      const sc = o.scale || [1, 1, 1], uv = m.getVerticesData(B.VertexBuffer.UVKind);
      const ku = (Math.PI * d * Math.max(sc[0], sc[2])) / t, kv = (1.57 * d * sc[1]) / t;
      for (let i = 0; i < uv.length; i += 2) {
        uv[i] *= ku;
        uv[i + 1] *= kv;
      }
      m.setVerticesData(B.VertexBuffer.UVKind, uv);
    }
    if (mat.metadata && mat.metadata.cardMat) {
      const sc = o.scale || [1, 1, 1];
      this._bushCards(x, y, z, (d / 2) * sc[0], (d / 2) * sc[1], (d / 2) * sc[2], mat.metadata.cardMat, o);
    }
    return this._reg(m, mat, o);
  }

  // Barre ronde passant par une suite de points [x, y, z].
  tube(points, r, mat, o) {
    const m = B.MeshBuilder.CreateTube(
      't' + this.n++,
      { path: points.map((p) => new B.Vector3(p[0], p[1], p[2])), radius: r, tessellation: 8, cap: B.Mesh.CAP_ALL },
      this.shop,
    );
    return this._reg(m, mat, o);
  }

  // Volume invisible qui arrête le marcheur.
  collider(x0, x1, y0, y1, z0, z1) {
    const m = B.MeshBuilder.CreateBox(
      'col' + this.n++,
      { width: Math.abs(x1 - x0), height: y1 - y0, depth: Math.abs(z1 - z0) },
      this.scene,
    );
    m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    m.isVisible = false;
    m.isPickable = false;
    m.checkCollisions = true;
    return m;
  }

  // Rampe invisible entre deux bords (a0→a1 et b0→b1) : fait monter le marcheur le long d'un escalier.
  ramp(a0, a1, b0, b1) {
    // Une seule face, tournée vers le haut : une face double pousserait le marcheur à travers le sol.
    const m = new B.Mesh('ramp' + this.n++, this.scene);
    const vd = new B.VertexData();
    vd.positions = [...a0, ...a1, ...b0, ...b1];
    // Sens des triangles choisi d'après la géométrie, pour que la face porteuse soit toujours celle du dessus
    // (dans ce repère main droite, c'est le sens dont le produit vectoriel pointe vers le bas).
    const e1 = [a1[0] - a0[0], a1[1] - a0[1], a1[2] - a0[2]];
    const e2 = [b0[0] - a0[0], b0[1] - a0[1], b0[2] - a0[2]];
    const crossY = e1[2] * e2[0] - e1[0] * e2[2];
    vd.indices = crossY > 0 ? [0, 2, 1, 2, 3, 1] : [0, 1, 2, 2, 1, 3];
    vd.normals = [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0];
    vd.applyToMesh(m);
    m.isVisible = false;
    m.isPickable = false;
    m.checkCollisions = true;
    return m;
  }

  // Fusionne les pièces. Renvoie { groupe: [maillages] } pour pouvoir masquer un groupe entier.
  finalize(shadows) {
    const buckets = new Map();
    for (const it of this.items) {
      const key = `${it.group}|${it.mat.uniqueId}|${it.collide ? 1 : 0}|${it.shadow ? 1 : 0}`;
      if (!buckets.has(key)) buckets.set(key, { ...it, parts: [] });
      buckets.get(key).parts.push(it);
    }
    const groups = {};
    for (const b of buckets.values()) {
      const join = (kind, Type) => {
        const out = new Type(b.parts.reduce((n, p) => n + p[kind].length, 0));
        let at = 0;
        for (const p of b.parts) {
          out.set(p[kind], at);
          at += p[kind].length;
        }
        return out;
      };
      const vd = new B.VertexData();
      vd.positions = join('positions', Float32Array);
      vd.normals = join('normals', Float32Array);
      vd.uvs = join('uvs', Float32Array);
      vd.indices = join('indices', Uint32Array);
      let at = 0, first = 0;
      for (const p of b.parts) {
        for (let i = 0; i < p.indices.length; i++) vd.indices[at++] += first;
        first += p.positions.length / 3;
      }
      const merged = new B.Mesh('piece' + this.n++, this.scene);
      vd.applyToMesh(merged);
      merged.material = b.mat;
      merged.isPickable = false;
      merged.checkCollisions = b.collide;
      merged.receiveShadows = true;
      if (b.shadow && shadows) shadows.addShadowCaster(merged);
      (groups[b.group] = groups[b.group] || []).push(merged);
    }
    this.items = [];
    this.shopEngine.dispose(); // l'atelier ferme, avec sa scène
    B.EngineStore._LastCreatedScene = this.scene;
    return groups;
  }
}
