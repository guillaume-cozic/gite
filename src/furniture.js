// Mobilier en volumes simples. Chaque meuble est posé par son centre (cx, cz), son sol (y) et la
// direction vers laquelle il regarde : 'N', 'S', 'E' ou 'W'. Dans le repère local, +z est l'avant.

function frame(k, cx, y, cz, facing, o) {
  return (lx, ly, lz, w, h, d, mat) => {
    let x, z, W = w, D = d;
    if (facing === 'S') { x = cx + lx; z = cz + lz; }
    else if (facing === 'N') { x = cx - lx; z = cz - lz; }
    else if (facing === 'E') { x = cx + lz; z = cz - lx; W = d; D = w; }
    else { x = cx - lz; z = cz + lx; W = d; D = w; }
    return k.box(W, h, D, x, y + ly, z, mat, o);
  };
}

const legs = (b, w, d, h, mat, t = 0.05) => {
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b(sx * (w / 2 - t), h / 2, sz * (d / 2 - t), t, h, t, mat);
};

export function bed(k, M, cx, y, cz, facing, w = 1.6, l = 2, o) {
  const b = frame(k, cx, y, cz, facing, o);
  b(0, 0.16, 0, w + 0.06, 0.32, l + 0.04, M.wood);
  b(0, 0.44, 0.02, w, 0.24, l - 0.06, M.linen);
  b(0, 0.62, -l / 2 - 0.02, w + 0.2, 1.24, 0.07, M.woodLight);
  b(-w / 4, 0.62, -l / 2 + 0.3, w / 2 - 0.12, 0.12, 0.4, M.white);
  b(w / 4, 0.62, -l / 2 + 0.3, w / 2 - 0.12, 0.12, 0.4, M.white);
  b(0, 0.575, l / 2 - 0.42, w + 0.02, 0.03, 0.72, M.teal);
  for (const s of [-1, 1]) {
    b(s * (w / 2 + 0.3), 0.24, -l / 2 + 0.24, 0.42, 0.48, 0.4, M.woodLight);
    b(s * (w / 2 + 0.3), 0.62, -l / 2 + 0.24, 0.14, 0.26, 0.14, M.lamp);
  }
}

export function sofa(k, M, cx, y, cz, facing, w = 2.2, fabric, o) {
  const f = fabric || M.fabric;
  const b = frame(k, cx, y, cz, facing, o);
  b(0, 0.2, 0, w, 0.4, 0.9, f);
  b(0, 0.6, -0.36, w, 0.42, 0.18, f);
  b(-(w / 2 - 0.09), 0.5, 0.05, 0.18, 0.24, 0.8, f);
  b(w / 2 - 0.09, 0.5, 0.05, 0.18, 0.24, 0.8, f);
  b(-w / 4, 0.55, -0.2, 0.42, 0.34, 0.12, M.teal);
  b(w / 4, 0.55, -0.2, 0.42, 0.34, 0.12, M.terracotta);
}

export function coffeeTable(k, M, cx, y, cz, facing, w = 1, d = 0.55, o) {
  const b = frame(k, cx, y, cz, facing, o);
  b(0, 0.37, 0, w, 0.05, d, M.woodLight);
  legs(b, w, d, 0.35, M.steel, 0.04);
}

export function chair(k, M, cx, y, cz, facing, o) {
  const b = frame(k, cx, y, cz, facing, o);
  b(0, 0.45, 0, 0.44, 0.05, 0.44, M.woodLight);
  b(0, 0.72, -0.2, 0.44, 0.48, 0.04, M.woodLight);
  legs(b, 0.44, 0.44, 0.43, M.steel, 0.035);
}

// Table et chaises. along = 'x' : le grand côté de la table est orienté est-ouest.
export function dining(k, M, cx, y, cz, w = 1.6, d = 0.9, along = 'x', seats = 4, o) {
  const f = along === 'x' ? 'S' : 'E';
  const b = frame(k, cx, y, cz, f, o);
  b(0, 0.74, 0, w, 0.05, d, M.woodLight);
  legs(b, w, d, 0.72, M.steel, 0.05);
  const per = seats / 2;
  for (let i = 0; i < per; i++) {
    const t = per === 1 ? 0 : -w / 2 + 0.4 + (i * (w - 0.8)) / (per - 1);
    const off = d / 2 + 0.25;
    if (along === 'x') {
      chair(k, M, cx + t, y, cz - off, 'S', o);
      chair(k, M, cx + t, y, cz + off, 'N', o);
    } else {
      chair(k, M, cx - off, y, cz + t, 'E', o);
      chair(k, M, cx + off, y, cz + t, 'W', o);
    }
  }
}

// Linéaire de cuisine adossé à un mur : frigo à une extrémité, évier et plaque sur le plan de travail.
export function kitchen(k, M, cx, y, cz, facing, len = 3.6, o) {
  const b = frame(k, cx, y, cz, facing, o);
  b(0.35, 0.44, 0, len - 0.7, 0.88, 0.6, M.lacquer);
  b(0.35, 0.9, 0.01, len - 0.68, 0.04, 0.63, M.worktop);
  b(-len / 2 + 0.34, 1, 0, 0.66, 2, 0.62, M.inox);
  b(0.2, 0.925, 0, 0.55, 0.012, 0.42, M.inox);
  b(len / 2 - 0.6, 0.925, 0, 0.58, 0.012, 0.5, M.black);
  b(0.35, 1.85, -0.14, len - 0.7, 0.04, 0.3, M.woodLight);
  for (let i = 0; i < 4; i++) b(-0.5 + i * 0.5, 1.94, -0.14, 0.12, 0.14, 0.12, i % 2 ? M.terracotta : M.white);
}

export function island(k, M, cx, y, cz, facing, w = 2, d = 0.9, o) {
  const b = frame(k, cx, y, cz, facing, o);
  b(0, 0.44, 0, w - 0.1, 0.88, d - 0.2, M.lacquer);
  b(0, 0.9, 0, w, 0.04, d, M.worktop);
  for (const s of [-0.5, 0.5]) {
    b(s, 0.66, d / 2 + 0.28, 0.36, 0.04, 0.36, M.woodLight);
    legs((lx, ly, lz, ww, h, dd, m) => b(s + lx, ly, d / 2 + 0.28 + lz, ww, h, dd, m), 0.34, 0.34, 0.64, M.steel, 0.03);
  }
}

export function wardrobe(k, M, cx, y, cz, facing, w = 2, o) {
  const b = frame(k, cx, y, cz, facing, o);
  b(0, 1.1, 0, w, 2.2, 0.55, M.woodLight);
  for (let i = 1; i < Math.round(w / 0.6); i++) b(-w / 2 + (i * w) / Math.round(w / 0.6), 1.1, 0.28, 0.012, 2.1, 0.01, M.wood);
}

export function shower(k, M, cx, y, cz, facing, w = 0.9, d = 1.2, o) {
  const b = frame(k, cx, y, cz, facing, o);
  b(0, 0.04, 0, w, 0.08, d, M.white);
  b(-w / 2 + 0.01, 1.05, 0, 0.02, 2, d, M.glass);
  b(0, 1.05, d / 2 - 0.01, w, 2, 0.02, M.glass);
  b(w / 2 - 0.1, 1.2, -d / 2 + 0.12, 0.03, 2.1, 0.03, M.inox);
  b(w / 2 - 0.22, 2.22, -d / 2 + 0.12, 0.26, 0.03, 0.2, M.inox);
}

export function toilet(k, M, cx, y, cz, facing, o) {
  const b = frame(k, cx, y, cz, facing, o);
  b(0, 0.2, 0.06, 0.38, 0.4, 0.5, M.white);
  b(0, 0.6, -0.22, 0.4, 0.42, 0.16, M.white);
}

export function vanity(k, M, cx, y, cz, facing, w = 1, o) {
  const b = frame(k, cx, y, cz, facing, o);
  b(0, 0.6, 0, w, 0.46, 0.46, M.woodLight);
  b(0, 0.86, 0.02, 0.5, 0.07, 0.34, M.white);
  b(0, 1.02, -0.14, 0.03, 0.26, 0.03, M.inox);
  b(0, 1.55, -0.225, w - 0.1, 0.8, 0.02, M.mirror);
}

export function rug(k, M, cx, y, cz, w, d, o) {
  k.box(w, 0.015, d, cx, y + 0.012, cz, M.rug, { ...o, shadow: false });
}

// Plante en pot : modèle 3D photographié (voir props.js), mis à l'échelle de la hauteur voulue.
export function plant(k, M, cx, y, cz, h = 1.1, o = {}) {
  k.prop('potted', cx, y, cz, { ...o, s: h / 0.85, rot: k.rand() * 6.2832 });
}

export function planter(k, M, cx, y, cz, w = 1.2, o) {
  k.box(w, 0.5, 0.5, cx, y + 0.25, cz, M.concrete, o);
  const n = Math.max(2, Math.round(w / 0.45));
  for (let i = 0; i < n; i++) {
    k.sphere(0.55, cx - w / 2 + 0.25 + (i * (w - 0.5)) / (n - 1), y + 0.68, cz, M.leaf, { ...o, scale: [1, 0.9 + 0.3 * (i % 2), 1] });
  }
}

// Bain de soleil bas à matelas : il reste sous le regard, devant les baies des rooftops.
export function lounger(k, M, cx, y, cz, facing, o) {
  const b = frame(k, cx, y, cz, facing, o);
  b(0, 0.26, 0.1, 0.7, 0.06, 1.5, M.woodLight);
  b(0, 0.33, 0.12, 0.64, 0.08, 1.4, M.fabricOut);
  b(0, 0.46, -0.78, 0.7, 0.06, 0.5, M.woodLight);
  b(0, 0.53, -0.76, 0.64, 0.08, 0.46, M.fabricOut);
  b(0, 0.6, -0.86, 0.4, 0.08, 0.22, M.teal);
  legs((lx, ly, lz, w, h, d, m) => b(lx, ly, lz - 0.1, w, h, d, m), 0.7, 1.9, 0.24, M.wood, 0.05);
}

// Transat en bois à lattes : modèle 3D (1,70 m de long, 58 cm de large, dossier à 1,05 m), pieds vers « facing ».
export function transat(k, M, cx, y, cz, facing = 'S', o = {}) {
  k.prop('transat', cx, y, cz, { ...o, rot: { S: 0, E: Math.PI / 2, N: Math.PI, W: -Math.PI / 2 }[facing] });
}

export function parasol(k, M, cx, y, cz, o) {
  k.cyl(0.05, 0.05, 2.5, cx, y + 1.25, cz, M.steel, o);
  k.cyl(0.5, 0.5, 0.08, cx, y + 0.04, cz, M.concrete, o);
  k.cyl(0.12, 2.8, 0.55, cx, y + 2.4, cz, M.fabricOut, { ...o, tess: 8 });
}

// Table bistrot et ses deux chaises pliantes : modèle 3D, chaises de part et d'autre selon l'axe est-ouest.
export function bistro(k, M, cx, y, cz, o = {}) {
  k.prop('bistro', cx, y, cz, { ...o, rot: Math.PI / 2 });
}

// Une palme : nervure qui s'arque sous son poids, folioles retombant de chaque côté.
// az = direction, e0 = angle de départ au-dessus de l'horizontale, L = longueur, droop = courbure.
function frond(g, ox, oy, oz, az, e0, L, droop) {
  const seg = 9, dx = Math.cos(az), dz = Math.sin(az), sx = -dz, sz = dx;
  const base = g.positions.length / 3, hw = L / 4, sag = 0.4 * hw;
  let px = 0, py = 0;
  const angle = (s) => Math.max(-1.75, e0 - droop * Math.pow(s, 1.4));
  for (let i = 0; i <= seg; i++) {
    const s = i / seg, e = angle(s);
    if (i > 0) {
      const em = angle((i - 0.5) / seg);
      px += (Math.cos(em) * L) / seg;
      py += (Math.sin(em) * L) / seg;
    }
    const cx = ox + dx * px, cy = oy + py, cz = oz + dz * px;
    const nx = -Math.sin(e) * dx, ny = Math.cos(e), nz = -Math.sin(e) * dz; // dessus de la palme
    const w = hw * (0.55 + 0.45 * Math.sin(Math.PI * Math.min(1, s * 1.15 + 0.12)));
    for (const side of [-1, 0, 1]) {
      const d = Math.abs(side) * sag;
      g.positions.push(cx + sx * w * side - nx * d, cy - ny * d, cz + sz * w * side - nz * d);
      const l = Math.hypot(nx + sx * side * 0.45, ny, nz + sz * side * 0.45);
      g.normals.push((nx + sx * side * 0.45) / l, ny / l, (nz + sz * side * 0.45) / l);
      g.uvs.push(0.02 + 0.97 * s, 0.5 + (0.5 * side * w) / hw);
    }
  }
  for (let i = 0; i < seg; i++) {
    for (let j = 0; j < 2; j++) {
      const a = base + i * 3 + j, b = a + 3;
      g.indices.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
}

// Cocotier : stipe annelé au pied évasé, légèrement penché, couronne d'une vingtaine de palmes et noix.
export function palm(k, M, x, y, z, h = 6, o) {
  const r = k.rand;
  const la = r() * 6.2832, lean = 0.35 + r() * 0.55;
  const lx = Math.cos(la) * lean, lz = Math.sin(la) * lean;
  const rings = 12, seg = 10, tile = M.palmTrunk.metadata.tile;
  const g = { positions: [], indices: [], normals: [], uvs: [] };
  for (let i = 0; i <= rings; i++) {
    const t = i / rings, bend = t * t;
    const rad = 0.13 + 0.06 * (1 - t) + 0.1 * Math.exp(-t * 14);
    for (let j = 0; j <= seg; j++) {
      const a = (j / seg) * 6.2832, nx = Math.cos(a), nz = Math.sin(a);
      g.positions.push(x + lx * bend + nx * rad, y - 0.1 + (h + 0.1) * t, z + lz * bend + nz * rad);
      g.normals.push(nx * 0.99, 0.12, nz * 0.99);
      g.uvs.push(j / seg, (h * t) / tile);
    }
  }
  for (let i = 0; i < rings; i++) {
    for (let j = 0; j < seg; j++) {
      const a = i * (seg + 1) + j, b = a + seg + 1;
      g.indices.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  k.mesh(g, M.palmTrunk, o);

  const tx = x + lx, ty = y + h, tz = z + lz;
  const f = { positions: [], indices: [], normals: [], uvs: [] }, n = 21;
  for (let i = 0; i < n; i++) {
    const tier = i / (n - 1); // 0 = jeunes palmes dressées au cœur, 1 = vieilles palmes qui pendent
    const L = (2.9 + 1.1 * Math.sin(Math.PI * (0.2 + 0.65 * tier))) * (0.9 + 0.2 * r()) * Math.min(1.15, h / 6);
    frond(f, tx, ty + 0.15 - 0.25 * tier, tz, i * 2.39996 + r() * 0.4, 1.2 - 1.55 * tier + (r() - 0.5) * 0.25, L, 1.0 + 0.7 * r());
  }
  k.mesh(f, M.frond, o);
  k.sphere(0.44, tx, ty - 0.05, tz, M.palmTrunk, { ...o, scale: [1, 1.25, 1] });
  for (let i = 0; i < 5; i++) {
    const a = i * 1.2566 + r();
    k.sphere(0.2, tx + Math.cos(a) * 0.24, ty - 0.32 - 0.08 * (i % 2), tz + Math.sin(a) * 0.24, M.trunk, { ...o, scale: [1, 1.15, 1] });
  }
  // Touffes tropicales au pied
  for (let i = 0; i < 3; i++) {
    const a = r() * 6.2832, d = 0.55 + r() * 0.5;
    k.prop(i ? 'anthurium' : 'fern', x + Math.cos(a) * d, y + 0.03, z + Math.sin(a) * d, { rot: r() * 6.2832, s: 1.1 + 0.5 * r() });
  }
}

export function car(k, M, x, y, z, paint, o) {
  k.box(4.2, 0.65, 1.8, x, y + 0.62, z, paint, o);
  k.box(2.3, 0.55, 1.62, x - 0.2, y + 1.2, z, M.glassCar, o);
  k.box(2.1, 0.04, 1.6, x - 0.2, y + 1.49, z, paint, o);
  for (const sx of [-1.35, 1.35]) for (const sz of [-0.86, 0.86]) {
    k.cyl(0.66, 0.66, 0.22, x + sx, y + 0.33, z + sz, M.tyre, { ...o, rot: [Math.PI / 2, 0, 0], tess: 16 });
  }
}

// Cuisine d'extérieur : linéaire maçonné avec plancha et évier, et un bar avec tabourets côté terrasse.
export function outdoorKitchen(k, M, cx, y, cz, facing, len = 2.6, o) {
  const b = frame(k, cx, y, cz, facing, o);
  b(0, 0.45, 0, len, 0.9, 0.65, M.concrete);
  b(0, 0.925, 0, len + 0.04, 0.05, 0.7, M.worktop);
  b(-len / 2 + 0.55, 1.01, 0.02, 0.8, 0.12, 0.5, M.black);
  b(-len / 2 + 0.55, 1.14, -0.2, 0.8, 0.16, 0.1, M.inox);
  b(len / 2 - 0.5, 0.955, 0, 0.45, 0.012, 0.4, M.inox);
  b(len / 2 - 0.5, 1.1, -0.22, 0.03, 0.3, 0.03, M.inox);
  b(0.1, 0.45, 0.33, 0.6, 0.7, 0.012, M.inox);
  b(0, 1.06, 1.3, len, 0.05, 0.42, M.woodLight);
  for (const s of [-1, 1]) b(s * (len / 2 - 0.08), 0.52, 1.3, 0.08, 1.04, 0.36, M.concrete);
  for (const s of [-0.8, 0, 0.8]) {
    b(s, 0.74, 1.78, 0.34, 0.04, 0.34, M.woodLight);
    b(s, 0.36, 1.78, 0.05, 0.72, 0.05, M.steel);
  }
}

// Kitchenette d'extérieur : linéaire compact avec deux feux, petit évier et réfrigérateur sous plan.
export function kitchenette(k, M, cx, y, cz, facing, len = 1.8, o) {
  const b = frame(k, cx, y, cz, facing, o);
  b(0, 0.45, 0, len, 0.9, 0.6, M.concrete);
  b(0, 0.925, 0, len + 0.04, 0.05, 0.65, M.worktop);
  b(-len / 2 + 0.45, 0.96, 0.02, 0.6, 0.02, 0.4, M.black);
  b(len / 2 - 0.4, 0.955, 0, 0.4, 0.012, 0.36, M.inox);
  b(len / 2 - 0.4, 1.1, -0.2, 0.03, 0.3, 0.03, M.inox);
  b(0.05, 0.45, 0.305, 0.55, 0.78, 0.012, M.inox);
  b(0, 1.5, -0.28, len, 0.04, 0.2, M.woodLight); // étagère
}
