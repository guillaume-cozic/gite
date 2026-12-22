// Toutes les cotes du projet, en mètres. Repère : x vers l'est, y vers le haut, z vers le sud (lagon).
// La parcelle 1A (66 x 21 m) est centrée sur l'origine. Modifier ce fichier suffit à recaler la maquette.

export const PARCEL = { x0: -33, x1: 33, z0: -10.5, z1: 10.5 };

// Trois plateformes en gradins, de l'ouest (rivière, point bas) vers l'est (arrivée, point haut).
export const PLATFORMS = {
  ouest: { x0: -33, x1: -9.5, level: -2 },
  milieu: { x0: -9.5, x1: 9.2, level: 0 },
  est: { x0: 9.2, x1: 33, level: 2 },
};

export const UNIT = { depth: 7, height: 3, zNorth: -7.2 };

// Bâtiments : x0 = façade ouest. mirror inverse le plan (l'escalier du rooftop passe du pignon est au pignon ouest).
export const BUILDINGS = [
  { id: 'A', name: 'Unité A', plan: 'grand', x0: 10, width: 14.3, level: 2, mirror: false }, // 14,3 × 7 m = 100 m² au sol
  { id: 'B1', name: 'B1 + studio', plan: 'duo', x0: -6, width: 6, level: 0, mirror: true },
  { id: 'B2', name: 'B2 + studio', plan: 'duo', x0: 0, width: 6, level: 0, mirror: false },
  { id: 'C', name: 'Unité C', plan: 'grand', x0: -26.8, width: 14.3, level: -2, mirror: true },
];

// Bassin de 12 × 4,35 m, poussé au sud : le bac de débordement s'appuie contre le mur de soutènement du chemin du bas.
export const POOL = { x0: -6, x1: 6, z0: 4.9, z1: 9.25, depth: 1.4, troughZ1: 10.1 };

// Escalier entre la terrasse de C et la plage nord du bassin : volée perpendiculaire au mur de soutènement, de
// z0 à z1. Elle est décalée au sud de la façade de C (z = -0,2) : entre le pignon et la première jardinière, un
// passage de 1,60 m relie le côté du bâtiment à sa terrasse.
export const STAIR_C = { z0: 2, z1: 3.4 };

export const SEA_LEVEL = -48;
export const SLOPE_X = 0.085; // pente moyenne le long de la parcelle (hypothèse)
export const ROAD = { z0: 10.5, z1: 14.5, x0: -34, x1: 37 }; // chemins de sortie de 4 m, au nord et au sud

export const levelAt = (x) => (x < PLATFORMS.milieu.x0 ? -2 : x < PLATFORMS.milieu.x1 ? 0 : 2);
export const roadH = (x) => SLOPE_X * x;

// Chemin du bas (au sud, côté lagon) : il passe en contrebas des logements, retenu par un mur de pierre en limite
// de parcelle. Le mur fait au moins 1,20 m partout. Le chemin monte en pente régulière alors que les plateformes
// sont à plat : le mur est donc au plus bas (1,20 m) à l'extrémité est d'une plateforme et plus haut vers l'ouest.
export const SOUTH = { wallMin: 1.2, slope: 0.094 };
const southDrop = Math.max(...Object.values(PLATFORMS).map((p) => SOUTH.slope * p.x1 - p.level)) + SOUTH.wallMin;
export const southH = (x) => SOUTH.slope * x - southDrop;
// Part du terrain abaissée au niveau du chemin du bas : 0 jusqu'à z = 2, puis talus doux, 1 à partir de la limite sud.
const lowered = (z) => Math.min(1, Math.max(0, (z - 2) / (ROAD.z0 - 2)));
// Raccord à l'est : à plat jusqu'à la servitude, puis en rampe vers le chemin du bas.
export const linkH = (z) => roadH(35) + (southH(35) - roadH(35)) * lowered(z);

// Terrain naturel (hypothèse) : pente vers l'ouest, descente vers le lagon au sud, colline au nord, ravine de la rivière.
export function nat(x, z) {
  let h = SLOPE_X * x;
  const xc = Math.min(40, Math.max(-40, x));
  h += (southH(xc) - SLOPE_X * xc) * lowered(z);
  if (z > ROAD.z1) h -= 0.14 * (z - ROAD.z1);
  if (z < -ROAD.z1) h += 0.1 * (-z - ROAD.z1);
  h -= 5 * Math.exp(-(((x + 43) / 7) ** 2));
  const far = Math.min(1, Math.max(0, (Math.abs(z) - 20) / 25));
  h += far * 1.1 * Math.sin(x * 0.045 + 1) * Math.sin(z * 0.05);
  return h;
}

// Terrain modelé : creusé sous les plateformes, réglé sous les chemins.
export function groundH(x, z) {
  if (x >= -34 && x <= 34 && Math.abs(z) <= 10.7) {
    let h = Math.min(nat(x, z), levelAt(x) - 0.6);
    if (z > 8) h = Math.min(h, southH(x) - 0.15); // au pied du mur de pierre, jamais plus haut que le chemin
    // Sous le bassin et son bac, le terrain passe nettement sous le fond (marge d'une maille autour de l'emprise),
    // sinon l'herbe du relief apparaît dans l'eau.
    if (x > POOL.x0 - 2.6 && x < POOL.x1 + 2.6 && z > POOL.z0 - 2.6) h = Math.min(h, -POOL.depth - 2.5);
    return h;
  }
  if (x >= ROAD.x0 && x <= ROAD.x1 + 1 && Math.abs(z) <= ROAD.z1 + 0.1) {
    if (x > 34) return linkH(z) - 0.12;
    return (z > 0 ? southH(x) : roadH(x)) - 0.12;
  }
  return nat(x, z);
}

// Générateur pseudo-aléatoire à graine fixe : la scène est identique à chaque chargement.
let seed = 11;
export function rnd() {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
}
