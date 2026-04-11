# Références radar (optionnel)

Place ici des captures **vue du dessus** des maps officielles pour caler les itérations de grille :

| Fichier suggéré | Carte ZeroStrike | Référence |
|-----------------|------------------|-----------|
| `haven.png` | Maven | Haven (Valorant) |
| `dust2.png` | Dist2 | Dust II (CS:GO) |
| `vertigo.png` | Chadigo | Vertigo (CS:GO) |
| `ascent.png` | Ascension | Ascent (Valorant) |

Les grilles logiques (`server/models/*GridBuilder.js`) sont conçues pour **évoquer** ces radars sur une grille **80×45** ; ce dossier sert de **moodboard** pour les prochains ajustements ou pour l’export Tiled (`docs/TILED_MAPS_KENNEY.md`).

**Packs Kenney par carte (visuel cible)** :

- Maven → `Kenney/kenney_top-down-shooter/`
- Dist2 → `Kenney/kenney_tower-defense-top-down/`
- Chadigo → `Kenney/kenney_rpg-urban-pack/`
- Ascension → `Kenney/kenney_scribble-dungeons/`

Le client display charge aujourd’hui surtout des tuiles **scribble-dungeons** via `public/tiles/` ; un branchement **par `mapId`** reste à faire pour respecter strictement un pack par carte à l’écran.
