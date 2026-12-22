// Deux versions de la visite à la même adresse. Le choix est fait par le petit script en tête d'index.html, avant
// le premier affichage : écran tactile sans souris → version mobile. L'adresse peut le forcer : ?mobile=1 ou ?mobile=0.
export const MOBILE = document.documentElement.classList.contains('mobile');

export const PROFILE = MOBILE
  ? {
      assets: 'assets/mobile/', // images réduites de moitié, voir scripts/mobile-assets.py
      envSize: 128,
      skyMipmaps: false,
      anisotropy: 4,
      shadowMap: 1024,
      cascades: 2,
      shadowFar: { walk: 70, orbit: 260 },
      effects: false, // ni occlusion ambiante, ni halo : pas d'image intermédiaire en haute dynamique
      pixelRatio: 1.5,
      freeGeometry: true,
    }
  : {
      assets: 'assets/',
      envSize: 256,
      skyMipmaps: true,
      anisotropy: 8,
      shadowMap: 2048,
      cascades: 4,
      shadowFar: { walk: 140, orbit: 900 },
      effects: true,
      pixelRatio: 1,
      freeGeometry: false,
    };
