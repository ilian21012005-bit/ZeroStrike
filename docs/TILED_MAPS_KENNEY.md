# Créer 4 cartes Zero Strike avec Tiled (Kenney)

Ce guide décrit **toutes les étapes** pour produire **4 cartes** dans [Tiled Map Editor](https://www.mapeditor.org/), avec la règle suivante :

- **Une carte = un style Kenney** : chaque des 4 cartes utilise **un pack Kenney différent** (visuel et tilesets propres à cette carte). Tu ne réutilises pas le même pack comme « thème principal » sur deux cartes — ça te donne 4 identités visuelles nettes (proche de « une map Dist2, une Ascension… » côté ressenti).

**Exemple de combinaison** (tu peux remplacer par d’autres packs *top-down* sur [kenney.nl](https://kenney.nl)) :

| Carte | Pack principal (exemple) | Lien |
| ----- | ------------------------ | ---- |
| 1 | Scribble Dungeons | [kenney.nl/assets/scribble-dungeons](https://kenney.nl/assets/scribble-dungeons) |
| 2 | Top-down Shooter | [kenney.nl/assets/top-down-shooter](https://kenney.nl/assets/top-down-shooter) |
| 3 | Tiny Dungeon | [kenney.nl/assets/tiny-dungeon](https://kenney.nl/assets/tiny-dungeon) |
| 4 | Roguelike Dungeon | [kenney.nl/assets/roguelike-dungeon](https://kenney.nl/assets/roguelike-dungeon) |

Le jeu Zero Strike utilise aujourd’hui une **grille logique 80×45** pour un monde **1920×1080** px, soit des **cellules de 24×24 px**. Toute carte Tiled destinée au même modèle doit respecter ces dimensions (ou être redimensionnée / rééchantillonnée de façon cohérente).

---

## 0. Prérequis

1. **Installer Tiled** (version récente, ex. 1.10+) : [mapeditor.org](https://www.mapeditor.org/).
2. **Télécharger les 4 packs Kenney** que tu as choisis (licence **CC0**, usage commercial OK, crédit apprécié) — **un ZIP par style de carte**.
3. **Décompresser** chaque ZIP dans un dossier stable du projet, par exemple :
   - `assets/kenney/scribble-dungeons/`
   - `assets/kenney/top-down-shooter/`
   - `assets/kenney/tiny-dungeon/`
   - `assets/kenney/roguelike-dungeon/`
   *(adapte les noms aux packs réels que tu télécharges.)*
4. **Crédits** : dans `README` ou `CREDITS.txt`, liste **chaque pack** utilisé (nom + Kenney.nl + CC0).

---

## 1. Alignement avec Zero Strike (important)

Dans `server/models/Maps.js`, la légende de grille est :

| Symbole | Signification |
| ------- | ------------- |
| `.` | sol / case libre |
| `X` | mur (collision) |
| `A`, `B` | sites de bombe (un site par lettre) |
| `C` | spawn équipe CT (défense) |
| `T` | spawn équipe T (attaque) |
| `O` | obstacle (collision, type caisse) |

**Dimensions cibles** : **80 colonnes × 45 lignes**, **24×24 px** par tuile carte.

Les packs Kenney utilisent souvent des tuiles **16×16** ou **autres tailles**. Tu as deux approches :

- **Recommandée pour la cohérence jeu** : préparer des **feuilles de tuiles redimensionnées** (ou une échelle uniforme) pour que **chaque tuile « logique » affichée** corresponde à **24×24 px** sur la carte Tiled (redimensionnement dans GIMP, Aseprite, Photoshop, ou outil en ligne de commande). La carte Tiled aura alors **Tile width / height = 24**.
- **Alternative** : garder la taille native Kenney sur la carte Tiled, mais dans ce cas les dimensions en tuiles ne seront **plus** 80×45 pour 1920×1080 — il faudra soit changer la résolution logique du jeu, soit **rééchantillonner** l’export (étape code plus lourde). Pour ce tutoriel, on part sur **carte 80×45 en 24×24 px**.

---

## 2. Organisation des dossiers (suggestion)

```text
ZeroStrike/
  assets/
    kenney/
      <pack-carte-1>/       ← un dossier par pack / style
      <pack-carte-2>/
      <pack-carte-3>/
      <pack-carte-4>/
  maps/
    tiled/
      tilesets/             ← optionnel : un .tsx par pack
      map_style_01.tmx      ← une carte = ce pack uniquement comme base visuelle
      map_style_02.tmx
      map_style_03.tmx
      map_style_04.tmx
```

Crée `maps/tiled/` (ou un nom équivalent) **avant** d’enregistrer tes cartes, pour que les chemins relatifs vers les PNG restent valides.

---

## 3. Créer un tileset dans Tiled (à refaire pour chaque pack / feuille utilisée)

1. **Fichier → Nouveau → Nouveau tileset…**
2. Type : **Basé sur une image** (tileset classique) sauf si tu préfères une **collection d’images** (objets décoratifs séparés).
3. **Source** : choisis un PNG du pack (souvent `Tilesheet/tilesheet.png` ou équivalent selon le pack).
4. Règle **Tile width** et **Tile height** selon **la grille réelle du fichier** (souvent 16×16 pour Kenney) **ou** 24×24 si tu as déjà généré une feuille à cette taille.
5. Renseigne **marge** et **espacement** si le PNG Kenney en a (beaucoup de packs : marge 0, espacement 0 ; vérifie sur la fiche du pack).
6. Enregistre le tileset en **`.tsx`** dans `maps/tiled/tilesets/` avec un nom qui rappelle le pack (ex. `scribble_dungeons.tsx`, `topdown_shooter.tsx`, …).

**Pour chaque nouvelle carte**, crée ou réutilise **uniquement les `.tsx` du pack de cette carte** — ainsi tu gardes « un style Kenney par map » sans mélanger par défaut. (Tu peux quand même ajouter un second tileset du *même* pack si une feuille PNG complète le premier.)

---

## 4. Structure recommandée d’une carte (calques)

Pour chaque carte **.tmx** :

1. **Fichier → Nouvelle carte…**
   - Orientation : **Orthogonale**.
   - **Largeur** : **80** tuiles, **Hauteur** : **45** tuiles.
   - **Largeur / hauteur de tuile** : **24 × 24** px (si tu suis l’alignement Zero Strike).

2. **Calques tile** (ordre bas → haut, à adapter) :
   - **`ground`** : sol (équivalent `.` dans la grille).
   - **`walls`** : murs visuels (équivalent `X`).
   - **`decor`** (optionnel) : détails non collision ou décor au-dessus du sol.

3. **Calque d’objets** (pour la logique jeu — **recommandé** même si l’import JSON n’est pas encore codé) :
   - **`logic`** ou plusieurs calques : `spawns`, `bomb_sites`, `obstacles`.
   - Place des **rectangles** ou **points** nommés :
     - un objet nommé `spawn_ct` (ou propriété `type = spawn_ct`) ;
     - un objet `spawn_t` ;
     - objets `site_a`, `site_b` (ou une propriété `site = A` / `B`) ;
     - obstacles : `obstacle` ou `type = O`.

   Cela permettra plus tard de générer la grille ASCII ou un JSON directement depuis Tiled sans tout redessiner à la main.

4. **Règle de cohérence** : chaque case **mur** visible sur `walls` devra correspondre à un **`X`** côté serveur ; chaque **`O`** à un obstacle. Si un mur est « décoratif » sans collision, garde-le sur un calque **sans** export collision (ou documente l’exception).

---

## 5. Procédure identique pour les 4 cartes (seul le pack change)

Pour **chaque** carte (1 à 4) :

1. **Nouvelle carte** 80×45, tuiles **24×24** px (alignement Zero Strike).
2. **Ajoute uniquement le tileset du pack prévu pour cette carte** (et éventuellement une 2ᵉ feuille du *même* pack si besoin).
3. Calques **`ground`**, **`walls`**, **`decor`** (voir section 4) : dessine un **layout S&D** jouable (mid, couloirs, couvertures, deux zones de spawn cohérentes).
4. Calque **`logic`** : **A**, **B**, **C**, **T** (snap sur la grille 24×24).
5. **N’ouvre pas** les tilesets des autres cartes si tu veux garder un rendu « pur » par style ; ça évite le mélange accidentel scribble + roguelike sur une même map.
6. **Enregistre** avec un nom stable, par ex. `map_scribble.tmx`, `map_topdown_shooter.tmx`, `map_tiny_dungeon.tmx`, `map_roguelike.tmx` (ou aligné sur tes `id` de `MAP_LIST` plus tard).

**Carte suivante** : **Fichier → Nouvelle carte…** (pas « Enregistrer sous » depuis une autre map avec un autre pack), puis refais l’étape 2 avec **l’autre** dossier Kenney — sinon tu traînes des références au mauvais tileset.

---

## 6. Vérifications avant export

- [ ] Dimensions **exactement 80 × 45** tuiles (sinon `parseGrid` ou un futur importeur devra être adapté).
- [ ] **Une** zone CT et **une** zone T identifiables sur le calque logique (le jeu actuel utilise des positions de spawn principales + zones élargies — voir `SPAWN_ZONE_RADIUS` dans `Maps.js`).
- [ ] **Deux** sites bombe distincts (A et B).
- [ ] Aucune ligne de longueur différente si tu exportes en ASCII manuellement.
- [ ] Chemins relatifs des tilesets : si tu déplaces des fichiers, rouvre les cartes et corrige les références.

---

## 7. Export JSON (Tiled)

1. **Fichier → Exporter sous…** → choisir **JSON map files (*.json)** (ou l’extension attendue par ton futur pipeline).
2. Exporter les 4 cartes (un JSON par style), par exemple :
   - `maps/tiled/map_scribble.json`
   - `maps/tiled/map_topdown_shooter.json`
   - `maps/tiled/map_tiny_dungeon.json`
   - `maps/tiled/map_roguelike.json`
3. Option utile : cocher les options qui **embarquent** ou **préservent** les chemins des tilesets selon ce que tu feras côté Node (lecture locale des PNG).

---

## 8. Lien avec le code Zero Strike (parseur serveur)

Les quatre cartes S&D sont lues **directement** depuis des fichiers **JSON Tiled** (`.tmj`) dans `public/maps/tiled/tilesets/` :

| `mapId` (jeu) | Fichier TMJ |
| ------------- | ----------- |
| `dist2` | `dist2.tmj` |
| `ascension` | `ascension.tmj` *(repli : `asension.tmj` si présent)* |
| `maven` | `maven.tmj` |
| `chadigo` | `chadigo.tmj` *(repli : `vertigotmx.tmj`)* |

La correspondance des **noms de calques** et des règles GID est centralisée dans `server/models/tiledMapSpec.js`. Le moteur appelle `getTiledGridForMapId()` (`server/models/tiledChadigoGrid.js`), puis `parseGrid()` comme pour une grille ASCII.

### Calques attendus (tuiles)

- **`ground`** : obligatoire (référence de taille ; le sol jouable est déduit des autres calques).
- **Murs** : `walls` **ou** `wall` — toute tuile non nulle = mur `X` ; sur **Chadigo** uniquement, certains GID précis = caisse `O` (voir spec).
- **`logic`** : optionnel ; s’il est absent, aucun mur supplémentaire n’est ajouté depuis ce calque.
- **`bombeA`**, **`bombeB`** : marqueurs de site ; le jeu place **A** et **B** au centroïde des tuiles marquées. Sur Chadigo, seules les tuiles bombe Kenney (GID listés) comptent ; sur les autres cartes, **toute tuile non nulle** sur ces calques compte.
- **`bombeC`** (optionnel, **Maven / Haven** uniquement dans la spec) : 3e site ; en grille interne le caractère est **`c`** (minuscule) pour ne pas entrer en conflit avec **`C`** = spawn défense.
- **Spawns défense / attaque** : un des jeux de noms suivants est accepté (ordre d’essai dans la spec) : `SpawnDefense` / `spawnDefense`, `SpawnAttaque` / `spawnAttaque` / `spawnAttaquant`. Sur Chadigo, seuls certains GID marqueur comptent ; ailleurs, **toute tuile non nulle** sur le calque devient `C` ou `T`.

Les calques **`decor`**, **`ascent`**, **`imagelayer`**, etc. sont **ignorés** par le serveur (purement visuels côté client si tu les charges ailleurs).

Variable d’environnement **`CHADIGO_SWAP_SPAWN_LAYERS=1`** : n’affecte que **Chadigo** et inverse les rôles des calques spawn DEF/ATT si ton radar Tiled est inversé par rapport au jeu.

---

## 9. Check-list rapide des 4 cartes (1 style Kenney par map)

| #   | Rôle    | Pack (exemple)    | Fichier suggéré           | Rappel                                   |
| --- | ------- | ----------------- | ------------------------- | ---------------------------------------- |
| 1   | Style A | Scribble Dungeons | `map_scribble.tmx`        | Un seul pack « maître » pour cette carte |
| 2   | Style B | Top-down Shooter  | `map_topdown_shooter.tmx` | Idem                                     |
| 3   | Style C | Tiny Dungeon      | `map_tiny_dungeon.tmx`    | Idem                                     |
| 4   | Style D | Roguelike Dungeon | `map_roguelike.tmx`       | Idem                                     |

Remplace les packs par d’autres assets Kenney **vue du dessus** si tu préfères ; garde la règle **1 pack principal = 1 carte**.

---

## Rappels sécurité / projet

- **Sources d’assets** : ne télécharge les Kenney **que** depuis [kenney.nl](https://kenney.nl) (évite les miroirs douteux).
- **Pas de secrets** dans les fichiers de carte ou chemins d’export (les `.tmx` / `.json` sont du contenu jeu, pas de configuration production).

Si tu veux, la prochaine étape dans le dépôt peut être un **petit script Node** qui lit le JSON Tiled et affiche un aperçu ASCII pour valider mur / sol / objets avant branchement serveur.
