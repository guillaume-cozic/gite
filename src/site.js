import { PLATFORMS as P, POOL, PARCEL, BUILDINGS, UNIT, ROAD, STAIR_C, southH } from './config.js';
import * as F from './furniture.js';

// Aménagement de la parcelle : plateformes et soutènements, piscine, decks, desserte, parking, haies, jardin.
export function buildSite(k, M) {
  const plat = (x0, x1, z0, z1, top) => k.slab(x0, x1, top - 14, top, z0, z1, M.stone, { collide: true });
  const lawn = (x0, x1, z0, z1, L) => k.slab(x0, x1, L, L + 0.03, z0, z1, M.lawn, { shadow: false });
  const { z0: N, z1: S } = PARCEL;

  // Plateformes ouest et est : un bloc chacune.
  for (const p of [P.ouest, P.est]) {
    plat(p.x0, p.x1, N, S, p.level);
    lawn(p.x0, p.x1, N, S, p.level);
  }

  // Plateforme du milieu, évidée pour le bassin et le bac de débordement.
  const m = P.milieu, pl = POOL;
  plat(m.x0, m.x1, N, pl.z0, 0);
  plat(m.x0, pl.x0, pl.z0, S, 0);
  plat(pl.x1, m.x1, pl.z0, S, 0);
  plat(pl.x0, pl.x1, pl.troughZ1, S, -0.9); // corps du mur de soutènement, juste derrière le bac : rien ne dépasse entre l'eau et le lagon
  k.slab(pl.x0, pl.x1, -0.9, -0.5, pl.troughZ1 - 0.15, pl.troughZ1, M.stone);
  plat(pl.x0, pl.x1, pl.z0, pl.z1, -pl.depth);
  plat(pl.x0, pl.x1, pl.z1 + 0.15, pl.troughZ1, -0.75);
  k.slab(pl.x0, pl.x1, -pl.depth, -0.07, pl.z1, pl.z1 + 0.15, M.poolTile); // seuil de débordement
  lawn(m.x0, m.x1, N, -0.15, 0);
  lawn(m.x0, -8.5, -0.15, S, 0);
  lawn(8, m.x1, -0.15, S, 0);
  lawn(-8.5, pl.x0, pl.troughZ1, S, 0);
  lawn(pl.x1, 8, pl.troughZ1, S, 0);
  lawn(pl.x0, pl.x1, pl.troughZ1, S, -0.9);

  // Bassin : carrelage, marches immergées, eau, lame d'eau qui tombe dans le bac.
  const t = 0.03;
  k.slab(pl.x0, pl.x1, -pl.depth, -pl.depth + t, pl.z0, pl.z1, M.poolTile, { shadow: false });
  k.slab(pl.x0, pl.x1, -pl.depth, 0, pl.z0, pl.z0 + t, M.poolTile, { shadow: false });
  k.slab(pl.x0, pl.x0 + t, -pl.depth, 0, pl.z0, pl.z1, M.poolTile, { shadow: false });
  k.slab(pl.x1 - t, pl.x1, -pl.depth, 0, pl.z0, pl.z1, M.poolTile, { shadow: false });
  for (let i = 0; i < 4; i++) k.slab(pl.x0 + t, pl.x0 + 2.2, -pl.depth, -0.3 - i * 0.28, pl.z0 + t, pl.z0 + 0.4 + i * 0.35, M.poolTile);
  k.slab(pl.x0, pl.x1, -0.08, -0.05, pl.z0, pl.z1 + 0.15, M.pool, { shadow: false });
  k.slab(pl.x0, pl.x1, -0.6, -0.06, pl.z1 + 0.15, pl.z1 + 0.18, M.pool, { shadow: false });
  k.slab(pl.x0, pl.x1, -0.62, -0.58, pl.z1 + 0.15, pl.troughZ1, M.pool, { shadow: false });
  k.collider(pl.x0, pl.x1, -0.4, -0.02, pl.z0, pl.troughZ1); // on marche sur l'eau plutôt que de tomber au fond

  // Margelle et deck bois autour du bassin.
  const dk = { shadow: false };
  k.slab(pl.x0 - 0.35, pl.x1 + 0.35, 0, 0.05, pl.z0 - 0.35, pl.z0, M.coping, dk);
  k.slab(pl.x0 - 0.35, pl.x0, 0, 0.05, pl.z0, pl.troughZ1, M.coping, dk);
  k.slab(pl.x1, pl.x1 + 0.35, 0, 0.05, pl.z0, pl.troughZ1, M.coping, dk);
  k.slab(-8.5, 8, 0, 0.05, -0.2, pl.z0 - 0.35, M.deck, dk);
  const deckS = Math.min(pl.troughZ1, S - 0.95); // les plages latérales s'arrêtent à la haie de limite
  k.slab(-8.5, pl.x0 - 0.35, 0, 0.05, pl.z0 - 0.35, deckS, M.deck, dk);
  k.slab(pl.x1 + 0.35, 8, 0, 0.05, pl.z0 - 0.35, deckS, M.deck, dk);
  // Pas de garde-corps devant le débordement : des murs invisibles empêchent de tomber sur la terrasse basse.
  k.collider(pl.x0, pl.x1, -0.4, 1.4, pl.troughZ1, pl.troughZ1 + 0.1);
  k.collider(pl.x0 - 0.1, pl.x0, -0.9, 1.4, pl.troughZ1, S);
  k.collider(pl.x1, pl.x1 + 0.1, -0.9, 1.4, pl.troughZ1, S);

  // Transats et parasols de part et d'autre du bassin : sur chaque plage latérale, deux transats côte à côte,
  // tournés vers le lagon, et le parasol juste derrière les dossiers. Ils se tiennent au sud des plages, qui ne
  // mènent nulle part : le passage depuis la plage nord reste libre.
  for (const [a, b] of [[-8.5, pl.x0 - 0.35], [pl.x1 + 0.35, 8]]) {
    const c = (a + b) / 2, d = Math.min(0.52, (b - a) / 2 - 0.39); // demi-écart ; au moins 10 cm jusqu'au bord du deck
    const z = deckS - 1.65; // 80 cm entre les pieds et la haie de limite
    F.transat(k, M, c - d, 0.05, z, 'S');
    F.transat(k, M, c + d, 0.05, z, 'S');
    F.parasol(k, M, c, 0.05, z - 1.5); // le socle (1 m de diamètre) passe à 15 cm des dossiers
  }
  // Terrasses de B1 et B2 : séparation et tables bistrot.
  k.slab(-0.1, 0.1, 0, 2, -0.2, Math.min(pl.z0 - 0.4, 2), M.plaster, { collide: true });
  F.bistro(k, M, -3.2, 0.05, 0.85);
  F.bistro(k, M, 3.2, 0.05, 0.85);
  F.planter(k, M, -7.6, 0.05, 0.2, 1.4);

  // Terrasses privatives et jardins des unités A et C.
  for (const b of BUILDINGS.filter((u) => u.plan === 'grand')) {
    const L = b.level, x0 = b.x0, x1 = b.x0 + b.width, cx = (x0 + x1) / 2;
    k.slab(x0, x1, L + 0.03, L + 0.08, -0.2, 3.4, M.deck, dk);
    F.dining(k, M, cx - 3, L + 0.08, 1.6, 1.8, 0.9, 'x', 6);
    F.transat(k, M, cx + 2.2, L + 0.08, 1.7, 'S');
    F.transat(k, M, cx + 3.5, L + 0.08, 1.7, 'S');
    F.parasol(k, M, cx + 2.85, L + 0.08, 0.5);
    F.planter(k, M, x0 + 0.9, L + 0.08, 3.1, 1.6);
    for (let i = 0; i < 5; i++) k.sphere(1.1 + (i % 3) * 0.3, x0 + 1 + i * 2.6, L + 0.4, 5.2 + (i % 2) * 1.6, M.leaf, { scale: [1, 0.8, 1] });
  }

  // Palmiers regroupés aux deux extrémités de la parcelle : l'axe de vue vers le lagon reste dégagé.
  for (const [x, z, h] of [[27.5, 4.5, 6], [30.5, 7, 7], [25.6, 8.2, 5.5], [-30.5, -4.5, 6.5], [-28.8, 2.5, 5.5], [-31, 7.5, 7]]) {
    F.palm(k, M, x, x > 0 ? P.est.level : P.ouest.level, z, h);
  }

  // Desserte piétonne au nord, haie de limite, bornes lumineuses.
  for (const p of Object.values(P)) {
    const L = p.level;
    k.slab(p.x0, p.x1, L + 0.03, L + 0.06, -9.7, -8.2, M.gravel, dk);
    const gate = p === P.est ? [27, 31] : null;
    if (gate) {
      k.slab(p.x0, gate[0], L, L + 1.3, N + 0.05, N + 0.5, M.leaf);
      k.slab(gate[1], p.x1, L, L + 1.3, N + 0.05, N + 0.5, M.leaf);
      for (const gx of gate) k.slab(gx - 0.25, gx + 0.25, L, L + 1.9, N, N + 0.5, M.stone);
    } else {
      k.slab(p.x0, p.x1, L, L + 1.3, N + 0.05, N + 0.5, M.leaf);
    }
    // Limite sud : mur de soutènement en pierre au-dessus du chemin du bas (1,20 m plus bas en moyenne). Le parement
    // est la face sud des plateformes ; on pose dessus la tête de mur (40 cm) et son couronnement, la haie derrière.
    const head = (x0, x1, y, h = 0.14) => {
      k.slab(x0, x1, y - 0.02, y + h, S - 0.4, S + 0.006, M.stone); // recouvre la tranche de la pelouse
      k.slab(x0, x1, y + h, y + h + 0.05, S - 0.44, S + 0.04, M.coping);
    };
    const hedge = (x0, x1) => k.slab(x0, x1, L, L + 0.7, S - 0.95, S - 0.5, M.leaf);
    if (p === P.milieu) {
      hedge(p.x0, pl.x0);
      hedge(pl.x1, p.x1);
      head(p.x0, pl.x0, L);
      head(pl.x1, p.x1, L);
      head(pl.x0, pl.x1, -0.9, 0.45); // devant la piscine : la tête de mur retient le bac et reste sous le niveau de l'eau (vue libre)
    } else {
      hedge(p.x0, p.x1);
      head(p.x0, p.x1, L);
    }
    for (let x = p.x0 + 2; x < p.x1 - 1; x += 5.5) {
      k.cyl(0.1, 0.1, 0.6, x, L + 0.3, -8, M.steel);
      k.cyl(0.13, 0.13, 0.08, x, L + 0.64, -8, M.lamp, { shadow: false });
    }
  }
  k.slab(PARCEL.x0 + 0.05, PARCEL.x0 + 0.5, -2, -0.7, N, S, M.leaf);
  k.slab(PARCEL.x1 - 0.5, PARCEL.x1 - 0.05, 2, 3.3, N + 0.5, S, M.leaf);

  // Allées d'entrée : de la desserte à chaque porte.
  for (const b of BUILDINGS) {
    const u = b.plan === 'grand' ? b.width - 5.65 : 2.42; // axe de la porte d'entrée
    const x = b.mirror ? b.x0 + b.width - u : b.x0 + u;
    k.slab(x - 0.6, x + 0.6, b.level + 0.03, b.level + 0.06, -8.2, UNIT.zNorth, M.gravel, dk);
  }

  // Escaliers entre plateformes, sur la desserte : marches, rampe invisible, main courante.
  const stairs = (xLow, base) => {
    for (let i = 0; i < 10; i++) k.slab(xLow + i * 0.3, xLow + (i + 1) * 0.3, base, base + (i + 1) * 0.2, -9.7, -8.2, M.concrete);
    k.ramp([xLow, base, -9.7], [xLow + 3, base + 2, -9.7], [xLow, base, -8.2], [xLow + 3, base + 2, -8.2]);
    k.tube([[xLow, base + 1, -8.2], [xLow + 3, base + 3, -8.2]], 0.03, M.steel);
    for (const d of [0, 1.5, 3]) k.tube([[xLow + d, base + (d * 2) / 3, -8.2], [xLow + d, base + (d * 2) / 3 + 1, -8.2]], 0.02, M.steel);
  };
  stairs(P.milieu.x0 - 3, -2);
  stairs(P.milieu.x1 - 3, 0);

  // --- Murs décoratifs entre les niveaux, avec un escalier de chaque côté pour rejoindre la piscine ---
  // Chaque soutènement de 2 m est habillé côté bas : jardinière en gradin au pied du mur (1 m de haut), appliques
  // sur le parement en pierre, couronnement clair. En tête : bordure plantée côté C (il y a la place), garde-corps
  // vitré côté A (le passage le long du pignon ne fait que 80 cm).
  const zA = -8.1, zB = S - 0.95; // du sud de la desserte à la haie de limite
  const bed = (x0, x1, base, h, z0, z1, d = 0.9) => {
    k.slab(x0, x1, base, base + h, z0, z1, M.stone, { collide: true });
    k.slab(x0 - 0.03, x1 + 0.03, base + h, base + h + 0.05, z0 - 0.03, z1 + 0.03, M.coping);
    k.slab(x0 + 0.08, x1 - 0.08, base + h + 0.05, base + h + 0.1, z0 + 0.08, z1 - 0.08, M.leaf, { shadow: false });
    const n = Math.max(1, Math.round((z1 - z0) / 1.15));
    for (let i = 0; i < n; i++) {
      k.sphere(d - (i % 3) * 0.1, (x0 + x1) / 2, base + h + 0.28, z0 + ((i + 0.5) * (z1 - z0)) / n, M.leaf, { scale: [1, 0.8, 1] });
      // Entre deux arbustes : une fougère ou un anthurium, à l'échelle de la largeur de la jardinière.
      if (i) k.prop(i % 2 ? 'fern' : 'anthurium', (x0 + x1) / 2, base + h + 0.08, z0 + (i * (z1 - z0)) / n, { rot: i * 2.4, s: Math.min(1.1, (x1 - x0) / 0.65) });
    }
  };
  const lamps = (x, y, z0, z1) => {
    for (let z = z0 + 1.1; z < z1 - 0.5; z += 2.3) k.slab(x - 0.05, x, y, y + 0.2, z - 0.06, z + 0.06, M.lamp, { shadow: false });
  };
  const post = (x, y, z) => k.tube([[x, y, z], [x, y + 0.9, z]], 0.02, M.steel);

  // Mur ouest (C ↔ piscine) : volée droite de 10 marches depuis le bord de la terrasse de C, entre deux
  // jardinières en cascade ; elle arrive sur la plage nord du bassin. Elle se tient au sud du pignon de C pour
  // laisser le passage entre le côté du bâtiment et sa terrasse (voir STAIR_C).
  const wx = P.milieu.x0, [ws0, ws1] = [STAIR_C.z0, STAIR_C.z1];
  for (let i = 0; i < 10; i++) {
    const xa = wx - 3 + i * 0.3, h = -2 + (i + 1) * 0.2;
    k.slab(xa, xa + 0.3, -2, h - 0.04, ws0, ws1, M.stone);
    k.slab(xa - 0.02, xa + 0.3, h - 0.04, h, ws0, ws1, M.coping); // giron clair, nez de 2 cm
  }
  k.ramp([wx - 3, -2, ws0], [wx, 0, ws0], [wx - 3, -2, ws1], [wx, 0, ws1]);
  for (const [za, zb] of [[ws0 - 0.6, ws0], [ws1, ws1 + 0.6]]) {
    for (let j = 0; j < 3; j++) bed(wx - 3 + j, wx - 2 + j, -2, ((j + 1) * 2) / 3 + 0.45, za, zb, 0.6);
  }
  k.tube([[wx - 3, -1.1, ws0 + 0.07], [wx, 0.9, ws0 + 0.07]], 0.025, M.steel);
  for (const d of [0, 1.5, 3]) post(wx - 3 + d, -2 + (d * 2) / 3, ws0 + 0.07);
  bed(wx - 0.7, wx, -2, 1, zA, ws0 - 0.6);
  bed(wx - 0.7, wx, -2, 1, ws1 + 0.6, zB);
  lamps(wx, -0.55, zA, ws0 - 0.6);
  lamps(wx, -0.55, ws1 + 0.6, zB);
  bed(wx, wx + 0.45, 0, 0.45, zA, ws0, 0.65); // bordure plantée en tête de mur, ouverte au droit de l'escalier
  bed(wx, wx + 0.45, 0, 0.45, ws1, zB, 0.65);
  k.slab(wx, -8.5, 0, 0.05, ws0, ws1, M.deck, dk); // raccord entre l'arrivée de l'escalier et le deck

  // Mur est (piscine ↔ A) : palier au niveau de A, au droit de sa terrasse, puis volée de 10 marches le long du
  // mur, qui descend vers le sud et arrive à l'angle nord-est du bassin.
  const ex = P.milieu.x1, ex0 = ex - 1.3, [lz0, lz1, fz] = [-0.2, 1, 4];
  const ax = BUILDINGS.find((b) => b.level === P.est.level).x0;
  k.slab(ex0, ex, 0, 2, lz0, lz1, M.stone, { collide: true });
  k.slab(ex0 - 0.02, ex, 2, 2.02, lz0 - 0.02, lz1, M.coping, dk);
  k.slab(ex, ax, 2.03, 2.08, lz0, lz1, M.deck, dk); // raccord avec la terrasse de A
  for (let i = 0; i < 10; i++) {
    const zb = fz - i * 0.3, h = (i + 1) * 0.2;
    k.slab(ex0, ex, 0, h - 0.04, zb - 0.3, zb, M.stone);
    k.slab(ex0 - 0.02, ex, h - 0.04, h, zb - 0.3, zb + 0.02, M.coping);
  }
  k.ramp([ex0, 0, fz], [ex0, 2, fz - 3], [ex, 0, fz], [ex, 2, fz - 3]);
  k.tube([[ex0 + 0.07, 0.9, fz], [ex0 + 0.07, 2.9, fz - 3]], 0.025, M.steel);
  for (const d of [0, 1.5, 3]) post(ex0 + 0.07, (d * 2) / 3, fz - d);
  k.slab(ex0, ex0 + 0.02, 2.06, 3, lz0, lz1, M.glassRail, { shadow: false }); // garde-corps du palier
  k.slab(ex0, ex, 2.06, 3, lz0, lz0 + 0.02, M.glassRail, { shadow: false });
  k.tube([[ex0 + 0.01, 3.02, lz1], [ex0 + 0.01, 3.02, lz0 + 0.01], [ex, 3.02, lz0 + 0.01]], 0.025, M.steel);
  k.collider(ex0 - 0.1, ex0, 0, 3.3, lz0 - 0.1, fz); // on ne tombe ni du palier ni du côté ouvert de la volée
  k.collider(ex0 - 0.1, ex, 0, 3.3, lz0 - 0.1, lz0);
  bed(ex - 0.7, ex, 0, 1, zA, lz0);
  bed(ex - 0.7, ex, 0, 1, fz + 1.2, zB);
  lamps(ex, 1.45, zA, lz0);
  lamps(ex, 1.45, fz + 1.2, zB);
  for (const [za, zb] of [[zA, lz0], [lz1, zB]]) {
    k.slab(ex, ex + 0.16, 2, 2.08, za, zb, M.coping);
    k.slab(ex + 0.07, ex + 0.09, 2.08, 3, za, zb, M.glassRail, { shadow: false });
    k.tube([[ex + 0.08, 3.02, za], [ex + 0.08, 3.02, zb]], 0.025, M.steel);
    k.collider(ex - 0.1, ex, 2, 3.3, za, zb);
  }

  // Parking à l'arrivée : gravier, marquage, abri, deux voitures.
  const L = P.est.level;
  k.slab(26.3, 32.4, L + 0.03, L + 0.06, -9.9, 1.9, M.gravel, dk);
  for (let i = 0; i <= 4; i++) k.slab(26.6, 32, L + 0.06, L + 0.065, -7.7 + i * 2.35 - 0.04, -7.7 + i * 2.35 + 0.04, M.white, dk);
  for (const x of [26.7, 32]) for (const z of [-7.6, -2.9]) k.slab(x - 0.06, x + 0.06, L, L + 2.4, z - 0.06, z + 0.06, M.wood);
  for (const z of [-7.6, -2.9]) k.slab(26.5, 32.2, L + 2.4, L + 2.52, z - 0.05, z + 0.05, M.wood);
  for (let x = 26.6; x <= 32.1; x += 0.3) k.slab(x - 0.03, x + 0.03, L + 2.52, L + 2.6, -7.9, -2.6, M.wood);
  F.car(k, M, 29.5, L + 0.06, -6.5, M.carRed);
  F.car(k, M, 29.5, L + 0.06, -4.1, M.carWhite);

  // Murs invisibles en limite de parcelle : le marcheur ne quitte pas le terrain.
  k.collider(PARCEL.x0, PARCEL.x1, -8, 10, N - 0.3, N);
  k.collider(PARCEL.x0, PARCEL.x1, -8, 10, S, S + 0.3);
  k.collider(PARCEL.x0 - 0.3, PARCEL.x0, -8, 10, N, S);
  k.collider(PARCEL.x1, PARCEL.x1 + 0.3, -8, 10, N, S);

  // Chemin du bas : sol porteur en pente pour s'y promener au pied du mur, bordé de murs invisibles.
  const [rx0, rx1, rz0, rz1] = [ROAD.x0, PARCEL.x1, S + 0.3, ROAD.z1];
  k.ramp([rx0, southH(rx0) + 0.03, rz0], [rx1, southH(rx1) + 0.03, rz0], [rx0, southH(rx0) + 0.03, rz1], [rx1, southH(rx1) + 0.03, rz1]);
  k.collider(rx0, rx1, -8, 10, rz1, rz1 + 0.3);
  k.collider(rx0 - 0.3, rx0, -8, 10, S, rz1 + 0.3);
  k.collider(rx1, rx1 + 0.3, -8, 10, S, rz1 + 0.3);
}
