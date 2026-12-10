import * as B from '@babylonjs/core';

// Petite boîte à outils de modélisation : on pose des volumes simples, puis finalize() les fusionne
// par groupe et par matériau pour que la scène reste fluide malgré des milliers de pièces.
export class Kit {
  constructor(scene) {
    this.scene = scene;
    this.items = [];
    this.n = 0;
  }

  _reg(mesh, mat, o = {}) {
    mesh.material = mat;
    mesh.isPickable = false;
    if (o.rot) mesh.rotation.set(o.rot[0], o.rot[1], o.rot[2]);
    if (o.scale) mesh.scaling.set(o.scale[0], o.scale[1], o.scale[2]);
    this.items.push({
      mesh,
      mat,
      group: o.group || 'site',
      collide: !!o.collide,
      shadow: o.shadow !== false && !(mat.alpha < 1),
    });
    return mesh;
  }

  // Boîte centrée. Les matériaux texturés portent metadata.tile (mètres par répétition).
  box(w, h, d, x, y, z, mat, o) {
    const opt = { width: w, height: h, depth: d };
    const t = mat.metadata && mat.metadata.tile;
    if (t) {
      const f = (a, b) => new B.Vector4(0, 0, a / t, b / t);
      opt.faceUV = [f(w, h), f(w, h), f(d, h), f(d, h), f(w, d), f(w, d)];
    }
    const m = B.MeshBuilder.CreateBox('b' + this.n++, opt, this.scene);
    m.position.set(x, y, z);
    return this._reg(m, mat, o);
  }

  // Boîte donnée par ses deux coins opposés.
  slab(x0, x1, y0, y1, z0, z1, mat, o) {
    return this.box(Math.abs(x1 - x0), y1 - y0, Math.abs(z1 - z0), (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, mat, o);
  }

  cyl(dTop, dBottom, h, x, y, z, mat, o = {}) {
    const m = B.MeshBuilder.CreateCylinder(
      'c' + this.n++,
      { height: h, diameterTop: dTop, diameterBottom: dBottom, tessellation: o.tess || 12 },
      this.scene,
    );
    m.position.set(x, y, z);
    return this._reg(m, mat, o);
  }

  sphere(d, x, y, z, mat, o = {}) {
    const m = B.MeshBuilder.CreateSphere('s' + this.n++, { diameter: d, segments: o.seg || 8 }, this.scene);
    m.position.set(x, y, z);
    return this._reg(m, mat, o);
  }

  // Barre ronde passant par une suite de points [x, y, z].
  tube(points, r, mat, o) {
    const m = B.MeshBuilder.CreateTube(
      't' + this.n++,
      { path: points.map((p) => new B.Vector3(p[0], p[1], p[2])), radius: r, tessellation: 8, cap: B.Mesh.CAP_ALL },
      this.scene,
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
      if (!buckets.has(key)) buckets.set(key, { ...it, meshes: [] });
      buckets.get(key).meshes.push(it.mesh);
    }
    const groups = {};
    for (const b of buckets.values()) {
      b.meshes.forEach((m) => m.computeWorldMatrix(true));
      const merged = b.meshes.length > 1 ? B.Mesh.MergeMeshes(b.meshes, true, true) : b.meshes[0];
      if (!merged) continue;
      merged.material = b.mat;
      merged.isPickable = false;
      merged.checkCollisions = b.collide;
      merged.receiveShadows = true;
      if (b.shadow && shadows) shadows.addShadowCaster(merged);
      (groups[b.group] = groups[b.group] || []).push(merged);
    }
    this.items = [];
    return groups;
  }
}
