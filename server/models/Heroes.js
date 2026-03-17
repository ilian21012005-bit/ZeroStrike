/**
 * Définition des héros "Battlefront" côté serveur.
 * Gardé simple : uniquement coût et métadonnées d'affichage.
 */

export const HEROES_ROSTER = [
  { id: 'gojo',   name: 'Satoru Gojo',     cost: 2000, color: '#4FC3F7' },
  { id: 'sukuna', name: 'Sukuna',           cost: 2200, color: '#F06292' },
  { id: 'megumi', name: 'Megumi Fushiguro', cost: 2100, color: '#5C6BC0' },
  { id: 'mahito', name: 'Mahito',           cost: 2300, color: '#8D6E63' },
  { id: 'jogo',   name: 'Jogo',             cost: 2300, color: '#FF9800' },
  { id: 'hakari', name: 'Hakari',           cost: 2400, color: '#FDD835' },
  { id: 'higuruma', name: 'Higuruma',       cost: 2200, color: '#795548' },
  { id: 'yuta',   name: 'Yuta Okkotsu',     cost: 2500, color: '#9E9E9E' },
  { id: 'tanjiro', name: 'Tanjiro',         cost: 2000, color: '#FF6F00' },
  { id: 'zoro',   name: 'Roronoa Zoro',     cost: 2100, color: '#4CAF50' },
  { id: 'ichigo', name: 'Ichigo Kurosaki',  cost: 2300, color: '#9C27B0' },
  { id: 'toji',   name: 'Toji Fushiguro',  cost: 1800, color: '#A5D6A7' },
  { id: 'jotaro', name: 'Jotaro',          cost: 1900, color: '#90CAF9' },
  { id: 'dio',    name: 'Dio',             cost: 2200, color: '#FFEE58' },
  { id: 'naruto', name: 'Naruto',          cost: 1800, color: '#FFB74D' },
  { id: 'itachi', name: 'Itachi',          cost: 2000, color: '#CE93D8' },
  { id: 'goku',   name: 'Goku',            cost: 2500, color: '#FF8A65' },
  { id: 'killua', name: 'Killua',          cost: 1900, color: '#81D4FA' },
  { id: 'luffy',  name: 'Luffy',           cost: 1800, color: '#FFAB91' }
];

export function getHero(heroId) {
  return HEROES_ROSTER.find((h) => h.id === heroId) || null;
}

