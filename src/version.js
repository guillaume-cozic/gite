// Deux aménagements des rooftops à la même adresse : « classique » par défaut, « cocooning » avec ?version=cocooning.
export const VERSIONS = [
  { id: 'classique', name: 'Classique' },
  { id: 'cocooning', name: 'Rooftop cocooning' },
];
const wanted = new URLSearchParams(location.search).get('version');
export const VERSION = VERSIONS.some((v) => v.id === wanted) ? wanted : 'classique';
export const COCOONING = VERSION === 'cocooning';

// Recharge la visite dans l'autre version, sur la même vue et avec les mêmes autres réglages d'adresse.
export function openVersion(id, view) {
  const url = new URL(location.href);
  if (id === 'classique') url.searchParams.delete('version');
  else url.searchParams.set('version', id);
  // Les vues propres au rooftop cocooning n'existent pas en classique : on revient au rooftop du même logement.
  url.hash = id === 'classique' ? view.replace(/^(jacuzzi|bar|repas)(?=[A-Z])/, 'roof')
    : view.replace(/^haut([A-Z])2$/, 'jacuzzi$1'); // la seconde chambre haute y laisse place au jacuzzi
  location.assign(url);
}
