import * as F from './furniture.js';

// Rooftop « cocooning » : jacuzzi, bar, salon bas autour d'un brasero, voilages et guirlandes.
// Tout est écrit dans le repère du bâtiment (u d'ouest en est, v du nord au sud, y depuis le plancher de la
// terrasse) : le plan retourné (mirror) suit tout seul. ctx = { k, M, X, Z, y0, o }.
function tools({ k, M, X, Z, y0, o }) {
  const box = (u0, u1, a, b, v0, v1, mat, extra) => k.slab(X(u0), X(u1), y0 + a, y0 + b, Z(v0), Z(v1), mat, { ...o, ...extra });
  const cyl = (dTop, dBottom, h, u, y, v, mat, extra) => k.cyl(dTop, dBottom, h, X(u), y0 + y + h / 2, Z(v), mat, { ...o, ...extra });
  const ball = (u, y, v, su, sy, sv, mat, extra) => k.sphere(1, X(u), y0 + y, Z(v), mat, { ...o, seg: 6, scale: [su, sy, sv], ...extra });
  // Volume qui arrête le marcheur : un seul bloc simple par meuble.
  const block = (u0, u1, h, v0, v1) => k.collider(Math.min(X(u0), X(u1)), Math.max(X(u0), X(u1)), y0, y0 + h, Z(v0), Z(v1));

  // Oreiller : contour carré aux coins arrondis, bombé au centre, pincé au bord. thin = axe de l'épaisseur.
  // lean = inclinaison vers le dossier (le haut recule vers u ou v décroissant).
  const pillow = (u, y, v, w, h, th, thin, mat, lean = 0) => {
    const g = { positions: [], indices: [], normals: [], uvs: [] }, n = 8;
    const flip = X(1) > X(0) ? 1 : -1;
    for (const side of [1, -1]) {
      const base = g.positions.length / 3;
      const f = (a, b) => (Math.max(0, 1 - Math.abs(a) ** 3.2) * Math.max(0, 1 - Math.abs(b) ** 3.2)) ** 0.42;
      for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
        const a = Math.sin(((i / n) * 2 - 1) * 1.5708), b = Math.sin(((j / n) * 2 - 1) * 1.5708), e = 0.02;
        const pinch = 1 - 0.07 * (1 - f(a * 0.96, b * 0.96)); // côtés légèrement creusés
        const p = (a * w * pinch) / 2, q = (b * h * pinch) / 2, d = (side * f(a, b) * th) / 2 - lean * q;
        const ga = (f(Math.min(1, a + e), b) - f(Math.max(-1, a - e), b)) / (2 * e), gb = (f(a, Math.min(1, b + e)) - f(a, Math.max(-1, b - e))) / (2 * e);
        let na = (-Math.max(-4, Math.min(4, ga)) * th) / w, nb = (-Math.max(-4, Math.min(4, gb)) * th) / h;
        const l = Math.hypot(na, nb, 1), nd = side / l;
        na /= l;
        nb /= l;
        if (thin === 'v') {
          g.positions.push(X(u + p), y0 + y + q, Z(v + d));
          g.normals.push(flip * na, nb, nd);
        } else {
          g.positions.push(X(u + d), y0 + y + q, Z(v + p));
          g.normals.push(flip * nd, nb, na);
        }
        g.uvs.push(i / n, j / n);
      }
      // Sens des faces : celui dont la normale géométrique sort du coussin, dans le repère du moteur (main droite).
      const out = side * (thin === 'v' ? flip : -flip) > 0;
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
        const a = base + j * (n + 1) + i, b = a + n + 1;
        g.indices.push(...(out ? [a, b, a + 1, a + 1, b, b + 1] : [a, a + 1, b, a + 1, b + 1, b]));
      }
    }
    k.mesh(g, mat, o);
  };

  // Banquette basse : socle bois, assise épaisse, dossier du côté « back » (N ou O dans le plan non retourné).
  const banquette = (u0, u1, v0, v1, back) => {
    box(u0, u1, 0.06, 0.2, v0, v1, M.wood);
    box(u0 + 0.02, u1 - 0.02, 0.2, 0.42, v0 + 0.02, v1 - 0.02, M.fabric);
    // Dossier : panneau de bois ajouré et coussins dodus, un tous les 70 cm.
    const wide = back === 'N' ? u1 - u0 : v1 - v0, n = Math.round(wide / 0.7), w = wide / n;
    if (back === 'N') for (const y of [0.42, 0.56]) box(u0, u1, y, y + 0.1, v0, v0 + 0.03, M.wood);
    else for (const y of [0.42, 0.56]) box(u0, u0 + 0.03, y, y + 0.1, v0, v1, M.wood);
    for (let i = 0; i < n; i++) {
      if (back === 'N') pillow(u0 + (i + 0.5) * w, 0.58, v0 + 0.14, w * 0.98, 0.34, 0.2, 'v', M.fabric);
      else pillow(u0 + 0.14, 0.58, v0 + (i + 0.5) * w, w * 0.98, 0.34, 0.2, 'u', M.fabric);
    }
    block(u0, u1, 0.74, v0, v1);
  };
  // Coussin moelleux posé contre un dossier ; thin = 'v' (dossier au nord) ou 'u' (dossier à l'ouest).
  const cushion = (u, v, thin, mat, s = 0.44) => pillow(u, 0.42 + s * 0.47, v, s, s, 0.17, thin, mat, 0.3);

  const stool = (u, v) => {
    cyl(0.36, 0.34, 0.06, u, 0.72, v, M.woodLight);
    cyl(0.04, 0.04, 0.72, u, 0, v, M.steel);
    cyl(0.32, 0.34, 0.02, u, 0, v, M.steel);
  };
  const bottle = (u, y, v, mat, h = 0.26) => {
    cyl(0.075, 0.075, h * 0.65, u, y, v, mat, { tess: 8 });
    cyl(0.025, 0.04, h * 0.35, u, y + h * 0.65, v, mat, { tess: 6 });
  };
  // Lanterne : cage de métal, bougie lumineuse.
  const lantern = (u, v, h = 0.42, y = 0) => {
    const r = h * 0.28;
    box(u - r, u + r, y, y + 0.02, v - r, v + r, M.black);
    box(u - r, u + r, y + h - 0.03, y + h, v - r, v + r, M.black);
    for (const a of [-1, 1]) for (const b of [-1, 1]) box(u + a * r - 0.01, u + a * r + 0.01, y, y + h, v + b * r - 0.01, v + b * r + 0.01, M.black);
    cyl(r * 0.8, r * 0.8, h * 0.45, u, y + 0.02, v, M.linen, { tess: 8 });
    ball(u, y + h * 0.58, v, 0.035, 0.08, 0.035, M.bulb, { shadow: false });
  };
  // Guirlande : câble qui pend entre deux points [u, y, v], une ampoule tous les 45 cm.
  const garland = (a, b, sag = 0.22) => {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.max(3, Math.round(len / 0.45));
    const at = (t) => [0, 1, 2].map((i) => a[i] + (b[i] - a[i]) * t - (i === 1 ? 4 * sag * t * (1 - t) : 0));
    const pts = [];
    for (let i = 0; i <= n; i++) {
      const p = at(i / n);
      pts.push([X(p[0]), y0 + p[1], Z(p[2])]);
      if (i === n) continue;
      const q = at((i + 0.5) / n);
      cyl(0.03, 0.03, 0.05, q[0], q[1] - 0.05, q[2], M.black, { tess: 6, shadow: false });
      ball(q[0], q[1] - 0.085, q[2], 0.075, 0.09, 0.075, M.bulb, { seg: 4, shadow: false });
    }
    k.tube(pts, 0.007, M.black, { ...o, shadow: false });
  };
  const roll = (u, y, v, d, len, mat) => k.cyl(d, d, len, X(u), y0 + y, Z(v), mat, { ...o, tess: 14, rot: [0, 0, Math.PI / 2] }); // serviette roulée
  const mast = (u, v, h = 2.45) => cyl(0.05, 0.05, h, u, 0, v, M.steel, { tess: 8 });
  // Voilage retenu contre un poteau : plis serrés, taille pincée par une embrasse. dir = sens où il s'étale en u.
  const curtain = (u, v, dir, top = 2.34, wide = 0.55) => {
    const g = { positions: [], indices: [], normals: [], uvs: [] }, nu = 24, nv = 10;
    for (let j = 0; j <= nv; j++) {
      const t = j / nv, y = 0.05 + (top - 0.05) * t;
      const w = wide * (0.36 + 0.64 * Math.min(1, Math.abs(t - 0.42) / 0.5) ** 1.3);
      for (let i = 0; i <= nu; i++) {
        const s = i / nu, ph = s * Math.PI * 10, amp = 0.035;
        g.positions.push(X(u + dir * s * w), y0 + y, Z(v + amp * Math.sin(ph)));
        const nx = -Math.cos(ph) * 0.75 * (X(1) > X(0) ? dir : -dir), l = Math.hypot(nx, 1);
        g.normals.push(nx / l, 0, 1 / l);
        g.uvs.push(s, t);
      }
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = j * (nu + 1) + i, b = a + nu + 1;
      g.indices.push(a, b, a + 1, a + 1, b, b + 1);
    }
    k.mesh(g, M.voile, o);
    const mid = 0.05 + (top - 0.05) * 0.42;
    box(u - 0.01, u + dir * wide * 0.38, mid - 0.025, mid + 0.025, v - 0.05, v + 0.05, M.terracotta);
  };
  const brazier = (u, v) => {
    cyl(0.34, 0.46, 0.2, u, 0, v, M.concrete, { tess: 20 });
    cyl(0.8, 0.5, 0.18, u, 0.2, v, M.black, { tess: 24 });
    cyl(0.42, 0.42, 0.02, u, 0.375, v, M.ember, { tess: 20, shadow: false });
    for (let i = 0; i < 16; i++) ball(u + Math.cos(i * 2.4) * (0.2 + 0.09 * (i % 2)), 0.39, v + Math.sin(i * 2.4) * (0.2 + 0.09 * (i % 2)), 0.13, 0.09, 0.12, M.tyre, { seg: 3 }); // pierres de lave
    for (let i = 0; i < 4; i++) {
      const a = i * 1.571 + 0.4;
      k.cyl(0.07, 0.07, 0.42, X(u + Math.cos(a) * 0.1), y0 + 0.43, Z(v + Math.sin(a) * 0.1), M.trunk, { ...o, tess: 7, rot: [1.2, a, 0] });
      cyl(0, 0.1, 0.2 + 0.07 * (i % 2), u + Math.cos(a + 0.8) * 0.09, 0.42, v + Math.sin(a + 0.8) * 0.09, M.flame, { tess: 7, shadow: false });
    }
    block(u - 0.4, u + 0.4, 0.6, v - 0.4, v + 0.4);
  };
  const pouf = (u, v, mat) => {
    cyl(0.5, 0.56, 0.14, u, 0.02, v, mat, { tess: 24 });
    cyl(0.56, 0.5, 0.02, u, 0.16, v, M.wood, { tess: 24 });
    cyl(0.54, 0.56, 0.16, u, 0.18, v, mat, { tess: 24 });
    ball(u, 0.34, v, 0.54, 0.12, 0.54, mat, { seg: 10 });
    block(u - 0.25, u + 0.25, 0.4, v - 0.25, v + 0.25);
  };
  const rug = (u0, u1, v0, v1, mat = M.rug) => {
    box(u0, u1, 0.002, 0.018, v0, v1, mat, { shadow: false });
    for (const e of [v0 + 0.1, v1 - 0.16]) box(u0 + 0.08, u1 - 0.08, 0.018, 0.021, e, e + 0.06, M.terracotta, { shadow: false });
  };
  const plant = (u, v, h) => {
    F.plant(k, M, X(u), y0, Z(v), h, o);
    block(u - 0.18, u + 0.18, 0.7, v - 0.18, v + 0.18);
  };
  return { roll, box, cyl, ball, block, banquette, cushion, stool, bottle, lantern, garland, mast, curtain, brazier, pouf, rug, plant };
}

// Bar adossé au bord ouest : arrière-bar avec étagères, passage du barman, comptoir et tabourets.
function bar(t, M, v0, v1) {
  const m = (v0 + v1) / 2;
  t.box(0.08, 0.5, 0, 0.88, v0, v1, M.wood);
  t.box(0.06, 0.54, 0.88, 0.93, v0 - 0.02, v1 + 0.02, M.worktop);
  t.box(0.5, 0.512, 0.1, 0.84, m - 0.3, m + 0.3, M.inox); // réfrigérateur à boissons
  for (const v of [v0 + 0.03, v1 - 0.03]) t.box(0.1, 0.16, 0.93, 1.9, v - 0.03, v + 0.03, M.black);
  for (const [y, n] of [[1.3, 6], [1.68, 5]]) {
    t.box(0.08, 0.34, y, y + 0.035, v0, v1, M.woodLight);
    t.box(0.1, 0.12, y - 0.02, y, v0 + 0.08, v1 - 0.08, M.bulb, { shadow: false }); // réglette lumineuse
    for (let i = 0; i < n; i++) t.bottle(0.21, y + 0.035, v0 + 0.2 + (i * (v1 - v0 - 0.4)) / (n - 1), [M.teal, M.terracotta, M.white, M.black][(i + n) % 4], 0.22 + 0.05 * (i % 2));
  }
  t.cyl(0.3, 0.2, 0.08, 0.3, 0.93, m, M.inox); // seau à glace
  t.block(0.05, 0.54, 1.9, v0, v1);
  // Comptoir : façade en lames de bois, plateau débordant.
  t.box(1.32, 1.62, 0, 1.04, v0, v1, M.concrete);
  for (let v = v0 + 0.05; v < v1 - 0.03; v += 0.13) t.box(1.62, 1.645, 0.05, 1, v, v + 0.09, M.woodLight);
  t.box(1.26, 1.86, 1.04, 1.1, v0 - 0.05, v1 + 0.05, M.woodLight);
  t.box(1.64, 1.66, 1.015, 1.035, v0 + 0.05, v1 - 0.05, M.bulb, { shadow: false });
  for (const [u, v] of [[1.5, m - 0.55], [1.58, m - 0.4], [1.5, m + 0.45]]) t.cyl(0.075, 0.05, 0.13, u, 1.1, v, M.glass, { tess: 10 });
  t.bottle(1.42, 1.1, m + 0.1, M.teal, 0.3);
  t.block(1.28, 1.8, 1.1, v0, v1);
}

// Jacuzzi encastré dans une estrade de bois, avec sa marche côté couloir (u croissant = vers l'escalier).
function jacuzzi(t, M, u0, u1, v0, v1) {
  const top = 0.6, a = u0 + 0.5, b = u1 - 0.25, c = v0 + 0.25, d = v1 - 0.25; // bord intérieur du bassin
  t.box(u0, a, 0, top, v0, v1, M.deck);
  t.box(b, u1, 0, top, v0, v1, M.deck);
  t.box(a, b, 0, top, v0, c, M.deck);
  t.box(a, b, 0, top, d, v1, M.deck);
  t.box(u0 - 0.34, u0, 0, 0.3, v0 + 0.15, v1 - 0.15, M.deck); // marche
  t.box(u0 - 0.345, u0 - 0.34, 0.22, 0.24, v0 + 0.2, v1 - 0.2, M.bulb, { shadow: false });
  // Coque : margelle claire, fond et assises immergées.
  for (const r of [[a - 0.07, a + 0.05, c - 0.07, d + 0.07], [b - 0.05, b + 0.07, c - 0.07, d + 0.07], [a, b, c - 0.07, c + 0.05], [a, b, d - 0.05, d + 0.07]]) t.box(r[0], r[1], 0.05, top + 0.05, r[2], r[3], M.lacquer);
  t.box(a, b, 0.02, 0.06, c, d, M.poolTile);
  t.box(a + 0.05, b - 0.05, 0.06, 0.3, c + 0.05, c + 0.36, M.lacquer);
  t.box(b - 0.4, b - 0.05, 0.06, 0.3, c + 0.36, d - 0.05, M.lacquer);
  t.box(a + 0.04, b - 0.04, 0.5, 0.56, c + 0.04, d - 0.04, M.pool, { shadow: false });
  // Remous : l'écume se rassemble au-dessus des buses.
  for (let i = 0; i < 90; i++) {
    const q = i * 2.39996, r = Math.sqrt((i + 0.5) / 90), s = 0.018 + 0.03 * ((i * 7) % 5) / 4;
    const [cu, cv] = i % 2 ? [a + 0.45, c + 0.45] : [b - 0.5, d - 0.45];
    t.ball(cu + Math.cos(q) * r * 0.3, 0.562, cv + Math.sin(q) * r * 0.27, s, 0.012, s, M.foam, { seg: 2, shadow: false });
  }
  for (const u of [a + 0.55, (a + b) / 2, b - 0.55]) t.ball(u, top + 0.09, c + 0.02, 0.34, 0.14, 0.16, M.linen); // repose-tête au nord : on regarde le lagon
  // Serviettes roulées, plateau et bougie sur l'estrade.
  for (const [dv, dy, m] of [[0, 0, M.white], [0.15, 0, M.teal], [0.075, 0.125, M.white]]) t.roll(u0 + 0.23, top + 0.07 + dy, v0 + 0.32 + dv, 0.14, 0.3, m);
  t.lantern(u0 + 0.22, v1 - 0.28, 0.34, top);
  t.block(u0, u1, 1.2, v0, v1);
  t.block(u0 - 0.34, u0, 0.3, v0 + 0.15, v1 - 0.15);
}

// Terrasse des grandes unités, en L (environ 64 m²). Côté lagon, d'ouest en est : bar, salon autour du brasero, passage
// face à la porte du couloir, coin repas, lit de repos. Au nord-est, à la place d'une chambre (u > U) : le jacuzzi,
// abrité du chemin par un claustra et des jardinières. Le long des baies, une bande de 90 cm reste libre d'un bout à l'autre ; devant
// les lits, rien ne dépasse 75 cm hormis deux poteaux.
export function grandTerrace(ctx, W, U) {
  const { M } = ctx, t = tools(ctx);
  bar(t, M, 4.95, 6.85);
  for (const v of [5.25, 5.9, 6.55]) t.stool(2.2, v);
  t.block(2.05, 2.35, 0.75, 5.1, 6.7);

  t.rug(3.2, 6.1, 5.2, 6.95);
  t.banquette(3, 5.8, 5, 5.8, 'N');
  t.banquette(3, 3.8, 5.8, 6.95, 'W');
  for (const [u, m, s] of [[3.45, M.terracotta], [3.9, M.linen, 0.38], [4.75, M.teal], [5.15, M.linen, 0.5], [5.55, M.terracotta, 0.38]]) t.cushion(u, 5.3, 'v', m, s);
  for (const [v, m, s] of [[6.1, M.linen, 0.48], [6.6, M.teal, 0.42]]) t.cushion(3.31, v, 'u', m, s);
  // Plaid jeté en travers de l'assise.
  t.box(4.1, 4.55, 0.42, 0.435, 5.2, 5.815, M.terracotta);
  t.box(4.1, 4.55, 0.25, 0.435, 5.8, 5.815, M.terracotta);
  t.brazier(4.75, 6.4);
  t.pouf(5.75, 6.55, M.linen);
  t.lantern(6.05, 5.25, 0.5);
  t.lantern(6.25, 5.5, 0.32);

  jacuzzi(t, M, 10.4, 13.7, 0.7, 3.3);
  // Claustra côté chemin : poteaux et lames horizontales, sur toute la largeur ouverte.
  for (let i = 0; i <= 3; i++) {
    const u = U + 0.05 + (i * (W + 0.05 - U)) / 3;
    t.box(u - 0.04, u + 0.04, 0, 2, -0.12, -0.04, M.wood);
  }
  for (let y = 0.08; y < 1.95; y += 0.16) t.box(U, W + 0.12, y, y + 0.12, -0.04, -0.01, M.woodLight);
  t.block(U, W + 0.12, 2, -0.12, 0);
  for (const u of [10.15, 12, 13.6]) F.planter(ctx.k, M, ctx.X(u), ctx.y0, ctx.Z(0.33), 1.4, ctx.o);
  t.block(9.45, 14.3, 1, 0.08, 0.58);
  t.plant(9.45, 1.1, 1.2);
  t.lantern(9.35, 2.45, 0.5);

  // Coin repas pour six, face au lagon.
  F.dining(ctx.k, M, ctx.X(9.75), ctx.y0, ctx.Z(5.95), 1.8, 0.9, 'x', 6, ctx.o);
  t.block(8.85, 10.65, 0.8, 5.02, 6.88); // table et chaises
  t.lantern(9.75, 5.95, 0.3, 0.77);
  t.plant(7.85, 6.7, 0.95);

  // Lit de repos à deux places, bas, à côté du coin repas ; l'arrivée de l'escalier reste dégagée.
  t.box(11.75, 13.75, 0.06, 0.24, 5.65, 6.9, M.wood);
  t.box(11.78, 13.72, 0.24, 0.42, 5.68, 6.87, M.fabricOut);
  t.block(11.75, 13.75, 0.5, 5.65, 6.9);
  for (const [v, m] of [[6, M.linen], [6.5, M.teal]]) t.cushion(13.52, v, 'u', m, 0.46);
  t.box(12.1, 12.65, 0.42, 0.435, 5.66, 6.89, M.terracotta);
  for (const v of [5.635, 6.89]) t.box(12.1, 12.65, 0.2, 0.435, v, v + 0.015, M.terracotta);
  t.plant(14.02, 6.75, 1);
  t.lantern(11.48, 6.7, 0.42);

  // Pergola au-dessus du bar et du salon, voilages retenus aux poteaux, guirlandes en zigzag puis jusqu'à l'escalier.
  const c = 5.12, d = 6.98, P = [0.2, 2.75, 6.4];
  for (const u of P) for (const v of [c, d]) t.box(u - 0.05, u + 0.05, 0, 2.31, v - 0.05, v + 0.05, M.wood);
  for (const v of [c, d]) t.box(0, 6.6, 2.31, 2.44, v - 0.05, v + 0.05, M.wood);
  for (let u = 0.1; u < 6.55; u += 0.32) t.box(u - 0.025, u + 0.025, 2.44, 2.53, 5.02, d + 0.2, M.wood);
  t.curtain(2.82, d, 1);
  t.curtain(6.33, d, -1);
  t.curtain(0.27, d, 1);
  const h = 2.27;
  t.garland([0.2, h, c + 0.06], [2.75, h, d - 0.06]);
  t.garland([2.75, h, d - 0.06], [6.4, h, c + 0.06]);
  t.garland([2.75, h, c + 0.06], [6.4, h, d - 0.06]);
  t.mast(11.4, 6.98);
  t.mast(W - 0.12, 6.98);
  t.garland([6.45, 2.36, d], [11.4, 2.42, 6.98], 0.3);
  t.garland([11.4, 2.42, 6.98], [W - 0.12, 2.42, 6.98], 0.2);
  // Au-dessus du jacuzzi : trois guirlandes en éventail depuis le mur de l'étage.
  t.mast(W - 0.12, 0.15);
  t.mast(W - 0.12, 3.75);
  t.garland([U + 0.02, 2.42, 0.4], [W - 0.12, 2.42, 0.15], 0.25);
  t.garland([U + 0.02, 2.42, 3.75], [W - 0.12, 2.42, 0.15], 0.3);
  t.garland([U + 0.02, 2.42, 3.75], [W - 0.12, 2.42, 3.75], 0.25);
}

// Terrasse des studios (6 × 3 m) : petit bar contre le claustra, banquette et table basse, guirlande.
export function studioTerrace(ctx, W) {
  const { M } = ctx, t = tools(ctx);
  // Bar : comptoir compact et étagères sur le claustra, deux tabourets.
  t.box(0.08, 0.55, 0, 1, 4.75, 6.25, M.concrete);
  for (let v = 4.8; v < 6.2; v += 0.13) t.box(0.55, 0.575, 0.05, 0.96, v, v + 0.09, M.woodLight);
  t.box(0.07, 0.75, 1, 1.05, 4.7, 6.3, M.woodLight);
  t.box(0.57, 0.59, 0.975, 0.995, 4.8, 6.2, M.bulb, { shadow: false });
  t.box(0.07, 0.28, 1.45, 1.485, 4.8, 6.2, M.woodLight);
  for (let i = 0; i < 5; i++) t.bottle(0.17, 1.485, 4.95 + i * 0.27, [M.teal, M.white, M.terracotta][i % 3], 0.22 + 0.04 * (i % 2));
  t.cyl(0.26, 0.18, 0.08, 0.3, 1.05, 5.9, M.inox);
  for (const v of [5.1, 5.3]) t.cyl(0.075, 0.05, 0.13, 0.5, 1.05, v, M.glass, { tess: 10 });
  t.block(0.07, 0.7, 1.5, 4.75, 6.25);
  for (const v of [5.1, 5.85]) t.stool(1.05, v);
  t.block(0.95, 1.2, 0.75, 4.95, 6);

  t.rug(1.9, 4.5, 5.15, 6.9);
  t.banquette(2, 4.1, 5, 5.8, 'N');
  for (const [u, m, s] of [[2.4, M.terracotta], [2.85, M.linen, 0.38], [3.75, M.teal]]) t.cushion(u, 5.3, 'v', m, s);
  t.box(3.15, 3.5, 0.42, 0.435, 5.2, 5.815, M.terracotta);
  t.box(3.15, 3.5, 0.25, 0.435, 5.8, 5.815, M.terracotta);
  // Table basse ronde.
  t.cyl(0.7, 0.7, 0.04, 3.05, 0.34, 6.42, M.woodLight, { tess: 24 });
  t.cyl(0.1, 0.36, 0.34, 3.05, 0, 6.42, M.black, { tess: 16 });
  t.lantern(3.15, 6.42, 0.26, 0.38);
  t.block(2.75, 3.35, 0.5, 6.12, 6.72);
  t.pouf(4.45, 6.5, M.terracotta);
  t.lantern(5.65, 6.75, 0.42);
  t.plant(1.6, 6.7, 0.9);

  t.mast(W - 0.12, 6.98);
  t.mast(W - 0.12, 5.5);
  t.garland([1.95, 2.27, 6.75], [W - 0.12, 2.42, 6.98], 0.25);
  t.garland([1.95, 2.27, 5.05], [W - 0.12, 2.42, 5.5], 0.25);
  t.garland([0.3, 2.27, 5.05], [1.95, 2.27, 6.75], 0.15);
}
