// Deux versions de la visite à la même adresse. Le choix est fait par le petit script en tête d'index.html, avant
// le premier affichage : écran tactile sans souris → version mobile. L'adresse peut le forcer : ?mobile=1 ou ?mobile=0.
export const MOBILE = document.documentElement.classList.contains('mobile');

// Images dont la finesse ne se voit pas : occlusion et rugosité partout, plus le relief des petits modèles (plantes,
// tables). La version ordinateur prend elle aussi leur variante réduite ; les couleurs restent en pleine résolution.
export const isMinorImage = (path) => /(\/arm|_arm_1k|_rough_1k|_nor_gl_1k)\.jpg$/.test(path);

export const PROFILE = MOBILE
  ? {
      assets: 'assets/mobile/', // images réduites de moitié, voir scripts/mobile-assets.py
      envSize: 128,
      anisotropy: 4,
      shadowMap: 1024,
      cascades: 2,
      shadowFar: { walk: 70, orbit: 260 },
      effects: false, // ni occlusion ambiante, ni halo : pas d'image intermédiaire en haute dynamique
      pixelRatio: 1.5,
    }
  : {
      assets: 'assets/',
      envSize: 256,
      anisotropy: 8,
      shadowMap: 2048,
      cascades: 4,
      shadowFar: { walk: 140, orbit: 900 },
      effects: true,
      pixelRatio: 1,
    };
