/**
 * Définition des héros "Battlefront" côté serveur.
 * Gardé simple : uniquement coût et métadonnées d'affichage.
 */

export const HEROES_ROSTER = [
  { id: 'gojo', name: 'Satoru Gojo', cost: 2500, color: '#4FC3F7' },
  { id: 'sukuna', name: 'Sukuna', cost: 2600, color: '#F06292' },
  { id: 'toji', name: 'Toji Fushiguro', cost: 2300, color: '#A5D6A7' },
  { id: 'jotaro', name: 'Jotaro', cost: 2400, color: '#90CAF9' },
  { id: 'dio', name: 'Dio', cost: 2600, color: '#FFEE58' },
  { id: 'naruto', name: 'Naruto', cost: 2200, color: '#FFB74D' },
  { id: 'itachi', name: 'Itachi', cost: 2500, color: '#CE93D8' },
  { id: 'goku', name: 'Goku', cost: 2800, color: '#FF8A65' },
  { id: 'killua', name: 'Killua', cost: 2400, color: '#81D4FA' },
  { id: 'luffy', name: 'Luffy', cost: 2300, color: '#FFAB91' }
];

export function getHero(heroId) {
  return HEROES_ROSTER.find((h) => h.id === heroId) || null;
}

