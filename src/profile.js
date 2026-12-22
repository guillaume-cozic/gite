// Deux versions de la visite à la même adresse. Le choix est fait par le petit script en tête d'index.html, avant
// le premier affichage : écran tactile sans souris → version mobile. L'adresse peut le forcer : ?mobile=1 ou ?mobile=0.
export const MOBILE = document.documentElement.classList.contains('mobile');

// Images dont la finesse ne se voit pas : occlusion et rugosité partout, plus le relief des petits modèles (plantes,
// tables). La version ordinateur prend elle aussi leur variante réduite ; les couleurs restent en pleine résolution.
export const isMinorImage = (path) => /(\/arm|_arm_1k|_rough_1k|_nor_gl_1k)\.jpg$/.test(path);

// Filet de sécurité : Safari sur iPhone ferme sans prévenir un onglet trop gourmand, puis le recharge. Un témoin posé
// pendant la visite et retiré quand on la quitte normalement révèle cette fermeture : on repart alors en version
// légère, pour le reste de la session. L'adresse peut la forcer : ?leger=1, ou l'exclure : ?leger=0.
const store = {
  get: (k) => { try { return sessionStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { v === null ? sessionStorage.removeItem(k) : sessionStorage.setItem(k, v); } catch { /* navigation privée */ } },
};
const asked = new URLSearchParams(location.search).get('leger');
if (MOBILE && store.get('visite-en-cours')) store.set('visite-legere', '1');
export const LIGHT = MOBILE && asked !== '0' && (asked !== null || store.get('visite-legere') === '1');
export const fallBackToLight = () => store.set('visite-legere', '1');
if (MOBILE) {
  const mark = () => store.set('visite-en-cours', document.hidden ? null : '1');
  mark();
  document.addEventListener('visibilitychange', mark);
  window.addEventListener('pagehide', () => store.set('visite-en-cours', null));
  window.addEventListener('pageshow', mark);
}

export const PROFILE = MOBILE
  ? {
      assets: 'assets/mobile/', // images réduites de moitié, voir scripts/mobile-assets.py
      envSize: LIGHT ? 64 : 128,
      anisotropy: 4,
      shadowMap: LIGHT ? 512 : 1024,
      cascades: 2,
      shadowFar: { walk: 70, orbit: 260 },
      effects: false, // ni occlusion ambiante, ni halo : pas d'image intermédiaire en haute dynamique
      pixelRatio: LIGHT ? 1 : 1.5,
      antialias: false, // le lissage du canevas coûte à lui seul près de 200 Mo dans WebKit
      relief: !LIGHT, // cartes de relief des matières
      surface: false, // cartes d'occlusion et de rugosité
      props: !LIGHT, // modèles 3D : tables, plantes en pot, transats
      trees: LIGHT ? 0.4 : 1, // part des arbres affichés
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
      antialias: false, // la scène est lissée dans l'image intermédiaire des effets
      relief: true,
      surface: true,
      props: true,
      trees: 1,
    };
