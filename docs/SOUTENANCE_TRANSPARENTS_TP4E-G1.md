# Transparentes de soutenance — Zero Strike

**Groupe :** TP4E-G1  
**Échéance de remise :** mercredi 15 avril 2026, 23:59  
**Support :** ce fichier sert de **script et maquette textuelle** des diapositives. Exportez vers PowerPoint / Google Slides / Impress en respectant la charte graphique ci-dessous. Chaque slide indique un **pied de page obligatoire** : le nom de la personne qui **parle** sur cette slide (à adapter avant envoi).

---

## Charte graphique (cohérence écrite et visuelle)

Objectif : **3 points** sur « cohérence graphique et stylistique » et « qualité de l’expression écrite ».

| Élément | Règle |
|--------|--------|
| **Police** | Une seule famille : titres en **gras** (ex. Montserrat Bold / Calibri Bold), corps en **regular** (même famille). Taille corps ≥ 24 pt en salle. |
| **Couleurs** | Palette restreinte : fond sombre (#0d1117) ou clair (#f6f8fa), accent unique (ex. orange #f97316 ou bleu #2563eb), texte fort contraste. |
| **Titres** | H1 slide : une ligne, 36–44 pt. Sous-titres : 28–32 pt. Pas de titre en capitales intégrales sur plus de trois mots. |
| **Corps** | 3 à **6 puces max** par slide ; phrases courtes (pas de paragraphes). Chiffres clés en **gras**. |
| **Images** | Même cadre (coins arrondis ou pas), même ombre si ombre ; captures **16:9** (hub, display, mobile). Logo ou nom **Zero Strike** identique partout. |
| **Pied de page** | Ligne fine : `Zero Strike · BUT 2 · TP4E-G1 · **Présentateur : Prénom NOM**` (le nom change selon qui parle). Numéro de slide à droite si l’outil le gère. |
| **Orthographe** | Relire ensemble : accords, « diapositive », « cohérence », « originalité », « Search & Destroy », « Socket.io ». |

---

## Timing global et oral (alignement grille)

| Phase | Durée cible | Critères visés |
|--------|-------------|----------------|
| Bloc 1 — Game design (GDD) | **~2 min** | Structure + originalité |
| Bloc 2 — Planification | **~2 min** | Partage du travail, problèmes techniques et humains |
| Transition + intro démo | **~30 s – 1 min** | Un transparent d’introduction à la démo |
| **Démo en direct** | Selon consignes enseignant | Hors transparents ou slide « Démo » affichée pendant le jeu |

**Oral :** viser **~5 minutes** de parole totale hors démo, répartie **équitablement** (environ **1 min à 1 min 15 s** par membre si vous êtes 4–5). Évitez les **répétitions** entre intervenants : chacun annonce son périmètre une seule fois.

---

## Bloc 1 — Game Design Document (~2 minutes)

*Reprendre les éléments du GDD : concept, boucle de jeu, modes, public cible, originalité.*

---

### Slide 1 — Titre

**Zero Strike**  
Jeu de tir tactique multijoueur sur **LAN** — jusqu’à **40 joueurs**

- Un **grand écran** = l’arène (Phaser 3)  
- Un **smartphone** = une manette (joystick + actions)  
- **Remise / soutenance** — Groupe **TP4E-G1**

_Pied de page : Présentateur : **Prénom NOM**_

---

### Slide 2 — Pitch & public

- **Pitch :** affrontement tactique temps réel, pensé **salle de cours**, LAN party, démonstration jury.  
- **Objectif joueur :** gagner la manche (SND) ou dominer au score (DM).  
- **Public :** joueurs casual à compétitifs, configuration **1 PC serveur + téléphones** sur le même réseau.

_Pied de page : Présentateur : **Prénom NOM**_

---

### Slide 3 — Modes de jeu (extrait GDD)

- **Search & Destroy (SND)** : équipes attaque / défense, **plantage / désamorçage** de bombe, sites A/B/C, **économie** entre les manches.  
- **Deathmatch (DM)** : victoire par **limite de frag** configurable.  
- **Lobby** : choix d’équipe, **vote de carte**, prêt / lancement par l’hôte display.

_Pied de page : Présentateur : **Prénom NOM**_

---

### Slide 4 — Boucle d’une manche

1. **Lobby** — paramètres, vote map, connexion mobile  
2. **Buy phase** — achats, héros selon preset  
3. **Action** — déplacements, tirs, objectif bombe (SND)  
4. **Fin de round** — score, argent, manche suivante

_Pied de page : Présentateur : **Prénom NOM**_

---

### Slide 5 — **Originalité** du projet (à mettre en valeur)

- **Architecture « spectacle »** : séparation stricte **affichage public** / **entrée joueur** sur mobile — peu courant dans les TPs solo.  
- **Serveur autoritaire** (~60 TPS) : vérité gameplay côté serveur ; les clients envoient des **intentions**, pas des positions falsifiables.  
- **Cartes** : pipeline **Tiled** (`.tmj`, grille **80×45**, tuiles 24 px) + **repli** sur cartes ASCII — robustesse et itération design.  
- **Persistance** : classement **SQLite** (`sql.js`) + API REST ; **CI** (tests, e2e Playwright) et **déploiement** (Docker, Render).

_Pied de page : Présentateur : **Prénom NOM**_

---

### Slide 6 — Stack (synthèse vulgarisée)

| Rôle | Technologie |
|------|-------------|
| Serveur | Node.js 20+, Express, **Socket.io** |
| Display | **Phaser 3**, Vite |
| Mobile | HTML5, **Nipple.js**, Vite |
| Données | sql.js, endpoints `/api/*` |

_Pied de page : Présentateur : **Prénom NOM**_

---

## Bloc 2 — Planification de projet (~2 minutes)

*Documents de planification : jalons, répartition, risques, retours d’expérience.*

---

### Slide 7 — Organisation du groupe **TP4E-G1**

> **À compléter avant la remise** avec les prénoms réels. Une ligne = une responsabilité principale (évite le flou « on a tous fait un peu »).

| Domaine | Responsable principal |
|---------|------------------------|
| Serveur, gameplay, Socket.io, domaine / GameEngine | **Prénom NOM** |
| Client **display** Phaser (HUD, lobby, rendu) | **Prénom NOM** |
| Client **mobile** (UX manette, shop, sync) | **Prénom NOM** |
| Maps **Tiled**, assets, intégration cartes | **Prénom NOM** |
| **DevOps** (Docker, Render, build) | **Prénom NOM** |
| Tests, documentation, audit / sécurité HTTP | **Prénom NOM** |

_Pied de page : Présentateur : **Prénom NOM**_

---

### Slide 8 — Planning (jalons)

- **Jalon 1** : socle HTTP + Socket.io + lobby minimal synchronisé.  
- **Jalon 2** : display + mobile joignables ; déplacements et collisions serveur.  
- **Jalon 3** : armes, projectiles, SND (bombe, économie), scoreboard.  
- **Jalon 4** : intégration Tiled, presets, polish UX, déploiement, stabilisation avant soutenance.

_Pied de page : Présentateur : **Prénom NOM**_

---

### Slide 9 — Problèmes **techniques** rencontrés

- **Build / prod** : chemins d’assets (`maps/` vs dossiers servis) ; dépendances front (ex. polices) bloquant le build Vite.  
- **Gameplay** : spawns sur obstacles ; conventions d’axes joystick ; **alignement** des règles économie / prix entre mobile et serveur.  
- **Réseau / perf** : charge sur free tier ; logs de ticks ; limites d’objets graphiques Phaser (fuites visuelles si non nettoyées).  
- **Mitigation** : revue avant push, `npm run build` systématique, documentation dans le dépôt (`docs/`, audit).

_Pied de page : Présentateur : **Prénom NOM**_

---

### Slide 10 — Problèmes **humains** et organisation

- Coordination sur **branches** et déploiement continu (Render sur `main`).  
- Arbitrage du temps entre **gameplay**, **UI** et **maps**.  
- **Solutions** : messages de commit clairs, paire programming sur les zones sensibles (socket + display), checklist « build + test + démo locale » avant intégration.

_Pied de page : Présentateur : **Prénom NOM**_

---

### Slide 11 — Qualité & architecture (rappel pour le jury)

- Découpage **MVC / couches** : contrôleurs socket, application, **domaine pur** (`GameEngine`), effets déclaratifs.  
- **Sécurité by design** (vulgarisation) : pas de confiance aveugle dans le client ; validation côté serveur ; headers HTTP documentés dans `docs/`.  
- **Tests** : Node + Playwright pour les parcours critiques.

_Pied de page : Présentateur : **Prénom NOM**_

---

## Bloc 3 — Introduction à la démo

---

### Slide 12 — Démo : ce que vous allez voir

**Démonstration Zero Strike**

- **Configuration :** 1 navigateur **Display** (`/display`) + **plusieurs** sessions **Mobile** (`/mobile`) sur le **même réseau** (IP machine ou URL déployée).  
- **Scénario :** connexion → vote de carte → **buy phase** → **action** (tirs, objectif bombe si SND) → fin de manche.  
- *Nous lançons la partie maintenant.*

_Pied de page : Présentateur : **Prénom NOM** (souvent celui qui pilote la machine de démo)_

---

### Slide 13 (optionnelle) — Scénario démo pas à pas

| Étape | Action |
|-------|--------|
| 1 | Ouvrir le hub ou directement `/display` (hôte) |
| 2 | Chaque joueur : `/mobile` |
| 3 | Vote map → lancement par l’hôte |
| 4 | Achat + 1 interaction combat + bombe ou fin timer |

_Pied de page : Présentateur : **Prénom NOM**_

---

## Annexe — Check-list veille de soutenance

- [ ] Tous les pieds de page avec le **bon** prénom pour **chaque** slide parlée.  
- [ ] Durée totale **répétée** avec chronomètre (objectif : pas ±6 min d’écart vs consigne enseignant).  
- [ ] `npm install` → `npm run build` → `npm start` testés sur la machine de démo.  
- [ ] Wi-Fi stable ; batterie téléphones ; onglet **display** unique pour l’hôte.  
- [ ] PDF ou PPTX exporté + dépôt sur la plateforme cours avant **23:59** le 15/04/2026.

---

## Annexe — Commandes démo rapide

```bash
cd ZeroStrike
npm install
npm run build
npm start
```

- Display : `http://localhost:3000/display` (ou `http://<IP_LAN>:3000/display`)  
- Mobile : `http://<IP_LAN>:3000/mobile`  
- Santé : `http://<IP_LAN>:3000/health`

---

*Document généré pour le dépôt Zero Strike — à personnaliser (noms, captures d’écran) avant remise.*
