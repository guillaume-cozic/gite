import { UNIT } from './config.js';
import * as F from './furniture.js';
import { COCOONING } from './version.js';
import { grandTerrace, studioTerrace } from './cocoon.js';

// Un bâtiment est décrit dans un repère local : u de 0 à width (ouest → est), v de 0 à 7 (nord → sud, vers le lagon).
// Le pignon « escalier » est le côté u = width. mirror retourne le plan en u, sans rien changer d'autre.

const H = UNIT.height;
const ROOF = H + 0.25; // dessus de la dalle de toit

export function building(k, M, cfg) {
  const { x0, width: W, level: L, mirror, plan } = cfg;
  const D = UNIT.depth;
  const X = (u) => (mirror ? x0 + W - u : x0 + u);
  const Z = (v) => UNIT.zNorth + v;
  const face = (f) => (mirror ? { E: 'W', W: 'E' }[f] || f : f);
  const S = (u0, u1, y0, y1, v0, v1, mat, o) => k.slab(X(u0), X(u1), L + y0, L + y1, Z(v0), Z(v1), mat, o);
  const R = { group: 'roofs' };

  // Vitrage ou panneau mince dans le plan d'un mur.
  const pane = (axis, at, a, b, y0, y1, mat, th = 0.02, off = 0, o) =>
    axis === 'u' ? S(a, b, y0, y1, at + off - th / 2, at + off + th / 2, mat, o) : S(at + off - th / 2, at + off + th / 2, y0, y1, a, b, mat, o);

  // Niveau en cours de construction : altitude du plancher, hauteur sous dalle, options des pièces posées.
  let lv = { y: 0, h: H, o: {} };

  function opening(axis, at, o) {
    const fr = 0.05;
    const P = (a, b, y0, y1, mat, th, off = 0, extra) => pane(axis, at, a, b, lv.y + y0, lv.y + y1, mat, th, off, { ...extra, ...lv.o });
    if (o.type === 'window' || o.type === 'slider') {
      P(o.a, o.b, o.head - fr, o.head, M.alu, 0.08);
      // Au sol, le rail forme un seuil qui dépasse du revêtement (carrelage à 5 ou 6 cm) : à la même hauteur que
      // lui, les deux surfaces se disputaient l'affichage et le rail apparaissait haché.
      P(o.a, o.b, o.sill, o.sill + (o.sill < 0.1 ? 0.08 : fr), M.alu, 0.08);
      P(o.a, o.a + fr, o.sill, o.head, M.alu, 0.08);
      P(o.b - fr, o.b, o.sill, o.head, M.alu, 0.08);
    }
    if (o.type === 'window') {
      P(o.a, o.b, o.sill, o.head, M.glass, 0.02, 0, { collide: true });
      P((o.a + o.b) / 2 - 0.02, (o.a + o.b) / 2 + 0.02, o.sill, o.head, M.alu, 0.06);
    } else if (o.type === 'slider') {
      // Baie coulissante ouverte : les deux vantaux sont rangés sur la première moitié.
      const mid = (o.a + o.b) / 2;
      P(o.a, mid, o.sill, o.head, M.glass, 0.02, -0.03, { collide: true });
      P(o.a + 0.12, mid + 0.12, o.sill, o.head, M.glass, 0.02, 0.03);
      P(mid - 0.03, mid + 0.03, o.sill, o.head, M.alu, 0.05, -0.03);
      P(mid + 0.09, mid + 0.15, o.sill, o.head, M.alu, 0.05, 0.03);
    } else if (o.type === 'door') {
      // Porte ouverte à 90° : le vantail est perpendiculaire au mur.
      const w = o.b - o.a, s = o.swing || 1;
      if (axis === 'u') S(o.a, o.a + 0.04, lv.y, lv.y + o.head, at, at + s * w, M.woodLight, lv.o);
      else S(at, at + s * w, lv.y, lv.y + o.head, o.a, o.a + 0.04, M.woodLight, lv.o);
    }
  }

  // Mur droit de a à b le long de l'axe, percé d'ouvertures { a, b, sill, head, type }.
  function wall(axis, at, a, b, t, ops = []) {
    const seg = (p, q, y0, y1) => {
      if (q - p < 0.01 || y1 - y0 < 0.01) return;
      const o = { collide: true, ...lv.o };
      if (axis === 'u') S(p, q, lv.y + y0, lv.y + y1, at - t / 2, at + t / 2, M.plaster, o);
      else S(at - t / 2, at + t / 2, lv.y + y0, lv.y + y1, p, q, M.plaster, o);
    };
    let cur = a;
    ops.slice().sort((m, n) => m.a - n.a).forEach((o) => {
      o.sill = o.sill || 0;
      seg(cur, o.a, 0, lv.h);
      seg(o.a, o.b, 0, o.sill);
      seg(o.a, o.b, o.head, lv.h);
      opening(axis, at, o);
      cur = o.b;
    });
    seg(cur, b, 0, lv.h);
  }

  const win = (a, b, sill = 0.9, head = 2.2) => ({ a, b, sill, head, type: 'window' });
  const slider = (a, b) => ({ a, b, sill: 0, head: 2.3, type: 'slider' });
  const door = (a, b, swing = 1) => ({ a, b, sill: 0, head: 2.1, type: 'door', swing });
  const put = (fn, u, v, f, ...rest) => fn(k, M, X(u), L + 0.05, Z(v), face(f), ...rest);

  S(0, W, 0, 0.05, 0, D, M.floor, { shadow: false });
  const anchors = { rooms: [] };
  // Pièce déclarée pour l'affichage des surfaces : rectangle intérieur (nu des murs), niveau du sol, silhouette d'échelle.
  const room = (name, u0, u1, v0, v1, o = {}) => anchors.rooms.push({
    name, x0: Math.min(X(u0), X(u1)), x1: Math.max(X(u0), X(u1)), z0: Z(v0), z1: Z(v1),
    y: L + (o.roof ? ROOF + 0.06 : 0.05), roof: !!o.roof, man: o.man ? [X(o.man[0]), Z(o.man[1])] : null,
  });

  if (plan === 'grand') {
    // 100 m² (14,3 × 7 m) : séjour-cuisine traversant au centre, où donne la porte d'entrée (pas de couloir),
    // et une suite ouverte à chaque bout : une seule pièce, le lit face au lagon adossé à une fine cloison,
    // la salle d'eau et le rangement derrière cette cloison, sans porte.
    const E0 = W - 4.75; // cloison entre le séjour et la suite est
    const kc = 5.55; // axe du linéaire de cuisine, calé contre la suite ouest pour dégager l'entrée
    wall('u', 0.1, 0, W, 0.2, [win(0.4, 1.1, 1.5, 2.1), win(kc - 1, kc + 1, 1.1, 2.1), door(E0 - 1.35, E0 - 0.45), win(W - 1.2, W - 0.5, 1.5, 2.1)]);
    wall('u', D - 0.1, 0, W, 0.2, [slider(0.6, 3.2), slider(4.1, E0 - 0.45), slider(E0 + 0.85, E0 + 4.05)]);
    wall('v', 0.1, 0.2, D - 0.2, 0.2, [win(4.6, 6.2)]);
    wall('v', W - 0.1, 0.2, D - 0.2, 0.2);
    // Les portes des suites s'ouvrent vers le séjour pour ne pas barrer le passage vers la salle d'eau.
    wall('v', E0, 0.2, D - 0.2, 0.1, [door(3.15, 4, -1)]);
    wall('v', 3.65, 0.2, D - 0.2, 0.1, [door(3.15, 4)]);
    // Fines cloisons (6 cm, 2,20 m de haut, sans porte) : tête de lit d'un côté, vasque de l'autre.
    const screen = (u0, u1) => S(u0, u1, 0, 2.2, 2.9, 2.96, M.plaster, { collide: true });
    screen(E0 + 0.95, E0 + 3.65); // suite est : un passage de 90 cm de chaque côté
    screen(0.2, 2.75); // suite ouest : un passage de 85 cm côté séjour

    put(F.kitchen, kc, 0.52, 'S', 3.6);
    put(F.island, kc, 2.45, 'S', 2, 0.9);
    F.dining(k, M, X(E0 - 1.4), L + 0.05, Z(4.9), 1.6, 0.9, 'z', 4);
    F.rug(k, M, X(5.2), L + 0.05, Z(5.45), 2.4, 2.8);
    put(F.sofa, 4.2, 5.45, 'E', 2.4);
    put(F.coffeeTable, 5.4, 5.45, 'E');
    F.plant(k, M, X(E0 - 0.4), L + 0.05, Z(6.4), 1.3);
    // Suite est.
    put(F.bed, E0 + 2.3, 4.05, 'S', 1.6, 2);
    F.rug(k, M, X(E0 + 2.3), L + 0.05, Z(5.7), 2.4, 1.2);
    put(F.vanity, E0 + 2.3, 2.62, 'N', 1.6);
    put(F.wardrobe, E0 + 2.2, 0.5, 'S', 2.2);
    put(F.shower, W - 0.7, 0.85, 'W', 0.9, 1.2);
    put(F.toilet, E0 + 0.45, 0.55, 'S');
    // Suite ouest.
    put(F.bed, 1.53, 4.05, 'S', 1.6, 2);
    put(F.vanity, 1.5, 2.62, 'N', 1.4);
    put(F.wardrobe, 2, 0.5, 'S', 1.4);
    put(F.shower, 0.75, 0.85, 'E', 0.9, 1.2);
    put(F.toilet, 3.2, 0.55, 'S');

    room('Séjour-cuisine', 3.7, E0 - 0.05, 0.2, D - 0.2, { man: [7.75, 1.4] });
    room('Chambre 2', 0.2, 3.6, 3, D - 0.2, { man: [3.1, 6.2] });
    room('Salle d\'eau ouverte 2', 0.2, 3.6, 0.2, 2.9);
    room('Chambre 1', E0 + 0.05, W - 0.2, 3, D - 0.2, { man: [E0 + 0.6, 6.1] });
    room('Salle d\'eau ouverte 1', E0 + 0.05, W - 0.2, 0.2, 2.9);
    anchors.sejour = [X(5), L + 1.8, Z(3.5)];
    anchors.chambre = [X(E0 + 3.9), L + 1.8, Z(5.4)];
    anchors.chambre2 = [X(3.1), L + 1.8, Z(4.7)];
    anchors.look2 = [X(2.6), L + 1.5, Z(12)];
    anchors.look = [X(6.5), L + 1.5, Z(12)];
  } else {
    // 42 m² : séjour-cuisine côté lagon, chambre, entrée et salle d'eau au nord. Mur mitoyen en u = 0.
    wall('u', 0.1, 0, W, 0.2, [win(0.7, 1.4, 1.5, 2.1), door(2, 2.85), win(3.7, 5.3)]);
    wall('u', D - 0.1, 0, W, 0.2, [slider(0.7, 5.3)]);
    wall('v', 0.1, 0.2, D - 0.2, 0.2);
    wall('v', W - 0.1, 0.2, D - 0.2, 0.2);
    wall('v', 1.85, 0.2, 2.7, 0.1, [door(1, 1.8, -1)]);
    wall('u', 2.75, 0.2, 1.9, 0.1);
    wall('v', 2.95, 0.2, 3.5, 0.1, [door(1.5, 2.3)]);
    wall('u', 3.55, 2.9, W - 0.2, 0.1);

    put(F.shower, 0.7, 0.85, 'E', 0.9, 1.2);
    put(F.vanity, 1.2, 2.45, 'N', 0.8);
    put(F.toilet, 1.5, 0.6, 'S');
    put(F.bed, 4.8, 2.3, 'W', 1.4, 1.9);
    put(F.kitchen, 0.52, 4.3, 'E', 2.6);
    F.dining(k, M, X(2.3), L + 0.05, Z(5.75), 0.9, 0.8, 'x', 2);
    put(F.sofa, 4.35, 4.3, 'S', 1.9);
    put(F.coffeeTable, 4.35, 5.4, 'S', 0.9, 0.5);
    F.rug(k, M, X(4.35), L + 0.05, Z(5.1), 2.4, 2);
    F.plant(k, M, X(5.45), L + 0.05, Z(6.35), 1.1);

    room('Salle d\'eau', 0.2, 1.8, 0.2, 2.7);
    room('Entrée', 1.9, 2.9, 0.2, 3.5);
    room('Chambre', 3, W - 0.2, 0.2, 3.5, { man: [5.35, 0.8] });
    room('Séjour-cuisine', 0.2, W - 0.2, 3.6, D - 0.2, { man: [2.95, 3.95] });
    anchors.sejour = [X(2.6), L + 1.8, Z(4.4)];
    anchors.chambre = [X(3.8), L + 1.8, Z(1.2)];
    anchors.look = [X(3), L + 1.5, Z(12)];
  }

  // --- Toit-terrasse (groupe « roofs », masquable pour voir le rez-de-chaussée) ---
  const party = plan === 'duo'; // côté u = 0 mitoyen
  const over = 0.2;
  S(party ? 0 : -over, W + over, H, ROOF, -over, D + over, M.concrete, { ...R, collide: true });
  S(0.2, W - 0.2, ROOF, ROOF + 0.04, 0.2, D - 0.2, M.deck, { ...R, shadow: false });

  // Garde-corps vitré : verre, poteaux et main courante.
  function rail(axis, at, a, b) {
    const o = { ...R, collide: true };
    pane(axis, at, a, b, ROOF + 0.08, ROOF + 1, M.glassRail, 0.02, 0, o);
    pane(axis, at, a, b, ROOF + 1, ROOF + 1.05, M.steel, 0.06, 0, R);
    const n = Math.max(1, Math.round((b - a) / 1.8));
    for (let i = 0; i <= n; i++) {
      const p = a + (i * (b - a)) / n;
      pane(axis, at, p - 0.025, p + 0.025, ROOF, ROOF + 1, M.steel, 0.05, 0, R);
    }
  }
  // Pergola : quatre poteaux, deux poutres, des lames.
  function pergola(a, b, c, d) {
    for (const u of [a, b]) for (const v of [c, d]) S(u - 0.06, u + 0.06, ROOF, ROOF + 2.35, v - 0.06, v + 0.06, M.wood, R);
    for (const v of [c, d]) S(a - 0.2, b + 0.2, ROOF + 2.35, ROOF + 2.5, v - 0.05, v + 0.05, M.wood, R);
    for (let u = a - 0.1; u <= b + 0.1; u += 0.28) S(u - 0.03, u + 0.03, ROOF + 2.5, ROOF + 2.6, c - 0.3, d + 0.3, M.wood, R);
  }
  const roofY = L + ROOF + 0.04;
  const terrace = { k, M, X, Z, y0: roofY, o: R }; // repère des aménagements « cocooning » (cocoon.js)
  let top = ROOF; // point le plus haut du bâtiment, pour placer l'étiquette

  if (plan === 'grand') {
    // Étage partiel côté nord, 4 m de profondeur : deux chambres qui ouvrent sur le rooftop, lit face au lagon,
    // et au centre un couloir qui dessert les deux chambres, le rooftop et la salle d'eau (une seule porte).
    // La baie de la chambre 1 est décalée vers le centre : devant elle le
    // rooftop reste libre, la cuisine d'extérieur est adossée à la partie pleine de la façade.
    // Version cocooning : la chambre 2 disparaît, l'étage s'arrête en U après la salle d'eau et le rooftop le contourne.
    const E = 4, H2 = 2.6, c = W / 2, U = COCOONING ? c + 1.9 : W;
    top = ROOF + H2;
    lv = { y: ROOF, h: H2, o: R };
    wall('u', 0.1, 0, U, 0.2, [win(1.1, 2.5), win(3.1, 4.9, 1.5, 2.1), win(c - 0.4, c + 0.4, 1.5, 2.1), ...(COCOONING ? [] : [win(W - 3.4, W - 1.6, 1.5, 2.1)])]); // bandeaux hauts au-dessus des têtes de lit
    wall('u', E - 0.1, 0, U, 0.2, [slider(2.9, 5.1), door(c - 0.45, c + 0.45, -1), ...(COCOONING ? [] : [slider(W - 5, W - 0.7)])]);
    wall('v', 0.1, 0.2, E - 0.2, 0.2);
    wall('v', U - 0.1, 0.2, E - 0.2, 0.2, COCOONING ? [door(2.8, 3.6, -1)] : []); // cocooning : le couloir s'ouvre aussi côté jacuzzi
    // Bloc central de 3,4 m : couloir au sud (portes vers les deux chambres et vers le rooftop),
    // salle d'eau de 8 m² au nord (3,4 × 2,35 m).
    const h = 1.7; // demi-largeur intérieure du bloc central
    wall('v', c - h - 0.05, 0.2, E - 0.2, 0.1, [door(2.8, 3.6, -1)]);
    if (!COCOONING) wall('v', c + h + 0.05, 0.2, E - 0.2, 0.1, [door(2.8, 3.6)]);
    wall('u', 2.6, c - h, c + h, 0.1, [door(c - 0.4, c + 0.4, -1)]);
    lv = { y: 0, h: H, o: {} };
    S(0.2, U - 0.2, ROOF + 0.04, ROOF + 0.06, 0.2, E - 0.2, M.floor, { ...R, shadow: false });
    // Dalle haute, en débord au sud pour ombrager les baies des chambres (groupe « top »).
    S(-over, U + over, ROOF + H2, ROOF + H2 + 0.2, -over, E + 1, M.concrete, { group: 'top' });

    const fy = roofY + 0.02;
    F.bed(k, M, X(4), fy, Z(1.3), 'S', 1.6, 2, R); // tête au nord, pieds vers le lagon, dans l'axe de la baie
    F.wardrobe(k, M, X(0.5), fy, Z(1.6), face('E'), 2.2, R);
    F.sofa(k, M, X(1.9), fy, Z(3.3), 'N', 1.2, undefined, R);
    if (!COCOONING) {
      F.bed(k, M, X(W - 2.5), fy, Z(1.3), 'S', 1.6, 2, R);
      F.wardrobe(k, M, X(c + h + 0.4), fy, Z(1.1), face('E'), 1.4, R);
    }
    F.shower(k, M, X(c - h + 0.5), fy, Z(0.85), 'S', 0.9, 1.2, R);
    F.vanity(k, M, X(c + 0.9), fy, Z(0.45), 'S', 1.2, R);
    F.toilet(k, M, X(c + h - 0.4), fy, Z(1.9), face('W'), R);

    // Terrasse du rooftop, au sud des chambres : cuisine d'extérieur sous pergola à un bout, table au centre devant
    // la salle d'eau, bains de soleil bas devant la baie de la chambre 2. Rien de haut devant les lits.
    rail('u', D + 0.1, -0.1, W + 0.1);
    rail('v', -0.1, E, D + 0.1);
    rail('v', W + 0.1, COCOONING ? 0 : E, 4.2);
    rail('v', W + 0.1, 5.3, D + 0.1);
    if (COCOONING) {
      grandTerrace(terrace, W, U);
    } else {
      pergola(0.3, 2.7, E + 0.25, 6.8);
      F.outdoorKitchen(k, M, X(0.6), roofY, Z(5.5), face('E'), 2.6, R);
      F.dining(k, M, X(c + 1.45), roofY, Z(5.5), 1.8, 0.9, 'z', 6, R); // à côté de la porte du couloir, pas devant
      F.lounger(k, M, X(W - 3.6), roofY, Z(5.7), 'S', R);
      F.lounger(k, M, X(W - 2.4), roofY, Z(5.7), 'S', R);
    }

    anchors.roof = [X(4.5), L + ROOF + 1.8, Z(5.2)];
    room('Chambre haute 1', 0.2, c - h - 0.1, 0.2, E - 0.2, { roof: true, man: [1.5, 1.5] });
    room('Salle d\'eau', c - h, c + h, 0.2, 2.55, { roof: true });
    room('Couloir', c - h, c + h, 2.65, E - 0.2, { roof: true });
    if (!COCOONING) room('Chambre haute 2', c + h + 0.1, W - 0.2, 0.2, E - 0.2, { roof: true, man: [W - 4.3, 3.3] });
    if (COCOONING) {
      room('Bar', 0, 2.75, E, D, { roof: true });
      room('Salon du rooftop', 2.75, 8.1, E, D, { roof: true, man: [7.1, 5.9] });
      room('Repas et repos', 8.1, W, E, D, { roof: true });
      room('Jacuzzi', U, W, 0, E, { roof: true });
      // Points de vue propres à cette version : position, puis point regardé.
      anchors.roof = [X(7.15), L + ROOF + 1.8, Z(4.5)];
      anchors.spots = [
        { id: 'bar', name: 'Bar et salon', pos: [X(7.1), L + ROOF + 1.8, Z(6.1)], look: [X(2), L + ROOF + 0.9, Z(5.85)] },
        { id: 'jacuzzi', name: 'Jacuzzi', pos: [X(9.5), L + ROOF + 1.8, Z(4.5)], look: [X(12.3), L + ROOF + 0.6, Z(1.7)] },
        { id: 'repas', name: 'Coin repas', pos: [X(13.6), L + ROOF + 1.8, Z(4.6)], look: [X(9.6), L + ROOF + 0.7, Z(6)] },
      ];
    } else room('Terrasse du rooftop', 0, W, E, D, { roof: true, man: [5, 6.2] });
    anchors.haut1 = [X(4.5), L + ROOF + 1.8, Z(3.2)]; // au pied du lit, face au vantail ouvert de la baie
    if (!COCOONING) anchors.haut2 = [X(W - 1.9), L + ROOF + 1.8, Z(3.1)];
  } else {
    // Studio indépendant posé sur le toit, côté nord (6 × 4 m) : on y accède par l'escalier extérieur du pignon.
    // Pièce avec lit face au lagon, salle d'eau le long du mur mitoyen, kitchenette dehors sur la terrasse.
    const E = 4, H2 = 2.6;
    top = ROOF + H2;
    lv = { y: ROOF, h: H2, o: R };
    wall('u', 0.1, 0, W, 0.2, [win(0.5, 1.2, 1.5, 2.1), win(3.1, 4.9, 1.5, 2.1)]);
    wall('u', E - 0.1, 0, W, 0.2, [slider(2.4, 5.6)]);
    wall('v', 0.1, 0.2, E - 0.2, 0.2);
    wall('v', W - 0.1, 0.2, E - 0.2, 0.2);
    wall('v', 1.75, 0.2, E - 0.2, 0.1, [door(2.6, 3.4, -1)]);
    lv = { y: 0, h: H, o: {} };
    S(0.2, W - 0.2, ROOF + 0.04, ROOF + 0.06, 0.2, E - 0.2, M.floor, { ...R, shadow: false });
    S(0, W + over, ROOF + H2, ROOF + H2 + 0.2, -over, E + 1, M.concrete, { group: 'top' });

    const fy = roofY + 0.02;
    F.bed(k, M, X(4), fy, Z(1.3), 'S', 1.6, 2, R); // tête au nord, pieds vers le lagon
    F.wardrobe(k, M, X(2.1), fy, Z(1.2), face('E'), 1.6, R);
    F.shower(k, M, X(0.65), fy, Z(0.85), 'S', 0.9, 1.2, R);
    F.vanity(k, M, X(0.45), fy, Z(2), face('E'), 0.7, R);
    F.toilet(k, M, X(0.95), fy, Z(3.4), 'N', R);

    // Terrasse du studio (6 × 3 m) : kitchenette contre le claustra sous une petite pergola, table bistrot,
    // deux bains de soleil bas devant la baie.
    rail('u', D + 0.1, 0, W + 0.1);
    rail('v', W + 0.1, E, 4.2);
    rail('v', W + 0.1, 5.3, D + 0.1);
    // Claustra bois entre les deux terrasses mitoyennes.
    S(0, 0.06, ROOF, ROOF + 1.8, E, D + 0.1, M.wood, { ...R, collide: true });
    pergola(0.3, 1.9, E + 0.25, 6.7);
    if (COCOONING) studioTerrace(terrace, W);
    else {
      F.kitchenette(k, M, X(0.45), roofY, Z(5.3), face('E'), 1.8, R);
      F.bistro(k, M, X(2.2), roofY, Z(6.3), R);
      F.lounger(k, M, X(4), roofY, Z(5.95), 'S', R); // un passage d'un mètre reste libre le long de la baie
      F.lounger(k, M, X(5), roofY, Z(5.95), 'S', R);
    }

    room('Studio', 1.8, W - 0.2, 0.2, E - 0.2, { roof: true, man: [5.3, 3.3] });
    room('Salle d\'eau', 0.2, 1.7, 0.2, E - 0.2, { roof: true });
    room('Terrasse du studio', 0, W, E, D, { roof: true });
    anchors.roof = [X(5.4), L + ROOF + 1.8, Z(4.4)];
    if (COCOONING) anchors.spots = [{ id: 'bar', name: 'Bar et salon', pos: [X(5.5), L + ROOF + 1.8, Z(4.5)], look: [X(1.8), L + ROOF + 0.8, Z(5.9)] }];
    anchors.studio = [X(4.6), L + ROOF + 1.8, Z(3.1)];
  }

  // --- Escalier extérieur du rooftop, le long du pignon u = width ---
  const a = W + 0.1, b = W + 1.1, run = 4.2, n = 15;
  for (let i = 0; i < n; i++) {
    const y = ((i + 1) * ROOF) / n;
    S(a, b, y - 0.05, y, (i * run) / n, ((i + 1) * run) / n + 0.02, M.wood);
  }
  S(a, b, ROOF - 0.08, ROOF, run, 5.3, M.wood, { collide: true });
  for (const u of [a + 0.06, b - 0.06]) k.tube([[X(u), L, Z(0)], [X(u), L + ROOF - 0.1, Z(run)]], 0.05, M.steel);
  S(b - 0.1, b, 0, ROOF - 0.08, 5.2, 5.3, M.steel);
  // Main courante côté extérieur, puis autour du palier.
  const hb = b - 0.03;
  k.tube([[X(hb), L + 1, Z(0)], [X(hb), L + ROOF + 1, Z(run)], [X(hb), L + ROOF + 1, Z(5.3)], [X(a), L + ROOF + 1, Z(5.3)]], 0.03, M.steel);
  for (let i = 0; i <= 5; i++) {
    const v = (i * run) / 5, y = (i * ROOF) / 5;
    k.tube([[X(hb), L + y, Z(v)], [X(hb), L + y + 1, Z(v)]], 0.02, M.steel);
  }
  k.tube([[X(hb), L + ROOF, Z(5.3)], [X(hb), L + ROOF + 1, Z(5.3)]], 0.02, M.steel);
  k.ramp([X(a), L, Z(0)], [X(a), L + ROOF, Z(run)], [X(b), L, Z(0)], [X(b), L + ROOF, Z(run)]);
  k.collider(X(b), X(b + 0.05), L + ROOF, L + ROOF + 1, Z(run), Z(5.3));
  k.collider(X(a), X(b), L + ROOF, L + ROOF + 1, Z(5.3), Z(5.35));

  anchors.label = [X(W / 2), L + top + 2.6, Z(D / 2)];
  anchors.entry = [X(plan === 'grand' ? W - 5.65 : 2.4), L + 1.8, Z(-0.9)];
  return anchors;
}
