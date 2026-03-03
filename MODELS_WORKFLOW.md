# Workflow 3D → 2D pour Zero Strike (Dead Ops Arcade)

Ce document explique comment créer et intégrer les modèles de personnages à partir de modèles 3D (Mixamo) pour Phaser 3.

## Principe

- **Pas de 3D temps réel** : Phaser affiche des sprites 2D pour garder 60 FPS avec 40 joueurs.
- **Pré-rendu** : Les modèles 3D sont rendus en sprite sheets 2D (vue du dessus).
- **Source** : Adobe Mixamo (gratuit) → Blender → PNG sprite sheets.

---

## Étape 1 : Télécharger les modèles sur Mixamo

1. Aller sur [mixamo.com](https://www.mixamo.com) (compte Adobe gratuit).
2. **Défenseurs (Bleu)** : choisir un modèle de héros top‑down (par ex. Hero DEF).
3. **Attaquants (Rouge)** : choisir un modèle de héros top‑down (par ex. Hero ATT).
4. Pour chaque modèle, choisir les animations :
   - **Run** (course)
   - **Rifle Shooting** ou **Shooting** (tir)
   - **Death** (mort)
5. Exporter en **FBX** (format compatible Blender).

---

## Étape 2 : Blender — guide détaillé (étape par étape)

Tu importes **uniquement le personnage** (héros DEF ou ATT) depuis Mixamo, avec chaque animation dans un FBX séparé. Pas d’arme ni de décor à importer à part.

---

### 2.1 Ce qu’il te faut avant de commencer

- [Blender](https://www.blender.org) installé (gratuit).
- Dossier avec tes FBX Mixamo, par exemple :
  - **Hero DEF** : `HeroDEF_Run.fbx`, `HeroDEF_Idle.fbx` (ou première frame de Run), `HeroDEF_Shooting.fbx`, `HeroDEF_Death.fbx`
  - **Hero ATT** : les mêmes pour le héros ATT.

Sur Mixamo : tu choisis le personnage (héros DEF ou ATT), tu choisis une animation, tu cliques **Download** → format **FBX for Unity** (ou FBX), puis tu recommences pour chaque animation. Chaque fichier = 1 personnage + 1 animation.

---

### 2.2 Préparer la scène Blender

1. Ouvre **Blender**.
2. Tu vois le cube, la caméra et la lumière par défaut.
3. **Supprimer le cube** : clic droit sur le cube → **Delete** (ou sélectionner puis `X` → Delete).
4. **Supprimer la caméra par défaut** : clic droit sur la caméra → **Delete**.
5. **Garder la lumière** (optionnel, on utilisera surtout l’émission du matériau).

---

### 2.3 Importer le premier FBX (ex. Hero DEF – Run)

1. Menu **File** → **Import** → **FBX** (`.fbx`).
2. Choisis ton fichier (ex. `HeroDEF_Run.fbx`) puis **Import FBX**.
3. Le personnage peut arriver très gros ou très petit :
   - Sélectionne tout : `A` (tout sélectionner) dans la vue 3D.
   - **Scale** : `S` puis tape un nombre (ex. `0.01` ou `2`) puis `Entrée` pour que le personnage ait une taille raisonnable (environ 1–2 unités Blender de haut).
4. **Centrer à l’origine** :
   - Touche **N** pour ouvrir le panneau latéral droit.
   - Onglet **Item** → **Transform** → **Location** : mets **X = 0**, **Y = 0**, **Z = 0** (ou Object → Set Origin → Origin to 3D Cursor si le curseur est à 0,0,0).
5. **Orientation** : on veut que le personnage soit tourné de façon lisible en vue du dessus (ex. face à **+Y**). Si besoin : sélectionner → **R** (rotation) → **Z** → angle (ex. 90) → **Entrée**.

---

### 2.4 Créer la caméra vue du dessus (top-down)

1. **Add** (en haut à gauche) → **Camera** (ou `Shift + A` → Camera).
2. Sélectionne la caméra (clic gauche dessus).
3. Dans le panneau **Item** (N → Item) :
   - **Location** : **X = 0**, **Y = 0**, **Z = 8** (au-dessus du personnage).
   - **Rotation** : **X = 90°** (en degrés : 90), **Y = 0**, **Z = 0**.  
     → La caméra regarde vers le bas (vue top-down).
4. Dans l’onglet **Object Data** (icône caméra dans le panneau de droite) :
   - **Lens** → **Type** : **Orthographic**.
   - **Orthographic Scale** : mets une valeur (ex. **2** ou **3**) pour que le personnage remplisse bien le cadre sans être coupé. Tu peux ajuster en regardant la vue **Camera** (touche **0** du pavé numérique).

---

### 2.5 Rendu transparent et résolution 64×64

1. Onglet **Render Properties** (icône appareil photo) dans le panneau de droite.
2. **Engine** : **Workbench** ou **Cycles** (Cycles donne un meilleur rendu, un peu plus long).
3. **Resolution** :
   - **X = 64**, **Y = 64**.
4. **Film** (sous Resolution) :
   - Coche **Transparent** (fond transparent pour les PNG).

---

### 2.6 Matériau néon sur le personnage (couleur équipe)

1. Passe en **Shading** (onglet en haut : **Shading** ou **Scripting** selon la version).
2. Clique sur le **personnage** (ou son armature/mesh) dans la **Outliner** (en haut à droite). Si tout est groupé sous un seul objet, sélectionne cet objet.
3. Onglet **Material Properties** (sphère rouge) dans le panneau de droite.
4. Si aucun matériau : **New** ; sinon, sélectionne le matériau existant.
5. Onglet **Shader Editor** (en bas) :
   - Supprime le **Principled BSDF** si tu veux un rendu simple.
   - **Add** (Shift + A) → **Shader** → **Emission**.
   - Branche **Color** de **Emission** vers **Surface** du nœud **Material Output**.
   - **Couleur Emission** :
     - **Héros DEF (équipe bleue)** : **Cyan** → R=0, G=1, B=1 (ou #00FFFF).
     - **Héros ATT (équipe rouge)** : **Orange/Rouge** → R=1, G=0.27, B=0 (ou #FF4500).
   - **Strength** : environ **2** à **5** pour un bon glow.
6. Si le personnage a plusieurs matériaux (corps, vêtements), applique la même couleur Emission à tous, ou garde un seul matériau pour tout.

---

### 2.7 Cadrer le personnage dans la caméra

1. Passe en vue **Camera** : touche **0** (pavé numérique) ou **View** → **Cameras** → **Active Camera**.
2. Ajuste **Orthographic Scale** (Object Data de la caméra) pour que le personnage tienne bien dans le cadre (pas trop serré, un peu de marge).
3. Vérifie que le personnage reste bien centré quand l’animation joue (timeline en bas) : déplace la tête de lecture sur quelques frames ; si le personnage sort du cadre, augmente un peu **Orthographic Scale** ou recentre le personnage à l’origine.

---

### 2.8 Définir les frames à rendre (par animation)

1. En bas : **Timeline** (barre avec les frames).
2. Repère le **début** et la **fin** de l’animation (barre bleue ou déplacement du personnage).
3. **Frame Start** : ex. **1** (ou la première frame utile).
4. **Frame End** : ex. **30** pour Run, **15** pour Shoot, etc.  
   → On ne gardera qu’un nombre limité de frames pour le jeu (ex. 8 pour run, 6 pour shoot). Tu peux rendre toutes les frames puis en sélectionner 8 (ou 6) régulièrement espacées plus tard.

---

### 2.9 Exporter les PNG (une image par frame)

1. **Render Properties** (icône appareil photo).
2. **Output** :
   - **Output** : choisis un dossier (ex. `D:\ZeroStrike_export\hero_def_run`).
   - **File Format** : **PNG**.
   - **Color** : **RGBA** (pour le transparent).
3. Menu **Render** → **Render Animation** (ou **Render Image** pour une seule frame).  
   → Blender va créer `0001.png`, `0002.png`, … dans ce dossier.

Répète **2.3 à 2.9** pour chaque animation du **même bot** (idle, shoot, death) en important le FBX correspondant, en remplaçant l’animation dans la scène, en gardant la même caméra et le même réglage. Ensuite refais tout le bloc pour **l’autre bot** (X Bot avec ses couleurs et ses animations).

---

### 2.10 Assembler les frames en sprite sheet (un PNG par animation)

Le jeu attend **un seul PNG par animation**, avec les frames **côte à côte en ligne**, chaque frame en **64×64** :

- **hero_def_run.png** : 8 frames → image **512×64** (8 × 64 en largeur).
- **hero_def_idle.png** : 4 frames → **256×64**.
- **hero_def_shoot.png** : 6 frames → **384×64**.
- **hero_def_death.png** : 8 frames → **512×64**.

Même chose pour **hero_att_run**, **hero_att_idle**, **hero_att_shoot**, **hero_att_death**.

**Méthode simple (sans logiciel externe)** :

1. Ouvrir un outil en ligne (ex. **Sprite Sheet Packer**, **ezgif.com** “Combine images”, ou un script).
2. Pour **hero_def_run** : prendre 8 images (ex. les frames 1, 5, 9, 13, 17, 21, 25, 29 si ton animation en a 30), les redimensionner en 64×64, les coller en une seule ligne dans l’ordre → sauvegarder en **hero_def_run.png**.

Répéter pour idle (4 frames), shoot (6), death (8), puis pour X Bot.

**Alternative : script Blender** (exporter directement une bande d’images déjà à 64×64, puis les combiner avec un petit script Python ou un outil en ligne).

---

### 2.11 Script Blender (optionnel) — export automatique des frames

Tu peux utiliser ce script dans Blender (**Scripting** → **New**) après avoir tout réglé (caméra, matériau, frames) :

```python
# À exécuter dans Blender : Scripting → New, coller puis Run Script
import bpy
import os

# À adapter : dossier de sortie et nom du héros (ex. hero_def_run)
output_dir = r"D:\ZeroStrike_export\hero_def_run"  # ou un chemin de ton choix
os.makedirs(output_dir, exist_ok=True)

# Rendu 64×64, transparent
scene = bpy.context.scene
scene.render.resolution_x = 64
scene.render.resolution_y = 64
scene.render.film_transparent = True
scene.render.image_settings.file_format = 'PNG'
scene.render.filepath = output_dir + os.sep

# Caméra au-dessus (au cas où)
cam = bpy.data.objects.get('Camera')
if cam:
    cam.location = (0, 0, 8)
    cam.rotation_euler = (1.5708, 0, 0)  # 90° en X = vue du dessus

# Rendre chaque frame
for frame in range(scene.frame_start, scene.frame_end + 1):
    scene.frame_set(frame)
    scene.render.filepath = os.path.join(output_dir, f"frame_{frame:04d}.png")
    bpy.ops.render.render(write_still=True)
print("Export terminé:", output_dir)
```

Ensuite tu assembles les frames en sprite sheet comme en 2.10.

---

### 2.12 Récap de ce que tu dois fournir à la fin

Tu dois obtenir **8 fichiers PNG** à placer dans `public/characters/` :

| Fichier        | Contenu                          | Taille image (ex.) |
|----------------|-----------------------------------|--------------------|
| hero_def_run.png   | Héros DEF, course, 8 frames en ligne  | 512×64             |
| hero_def_idle.png | Héros DEF, idle, 4 frames             | 256×64             |
| hero_def_shoot.png | Héros DEF, tir, 6 frames              | 384×64             |
| hero_def_death.png | Héros DEF, mort, 8 frames             | 512×64             |
| hero_att_run.png   | Héros ATT, course, 8 frames           | 512×64             |
| hero_att_idle.png  | Héros ATT, idle, 4 frames             | 256×64             |
| hero_att_shoot.png | Héros ATT, tir, 6 frames              | 384×64             |
| hero_att_death.png | Héros ATT, mort, 8 frames             | 512×64             |

Chaque “case” dans l’image doit faire **64×64 pixels**. Les frames sont **de gauche à droite**, sans espace entre elles.

---

## Étape 3 : Structure des fichiers

**Basic Shooter Pack** : équipe bleue = **Hero DEF**, équipe rouge = **Hero ATT**.

Placer les sprite sheets dans `public/characters/` avec les noms suivants (64×64 par frame) :

```
/public/characters/
├── hero_def_run.png    # Héros DEF (bleu) - course, 8 frames recommandé
├── hero_def_idle.png   # idle, 4 frames
├── hero_def_shoot.png  # tir, 6 frames
├── hero_def_death.png  # mort, 8 frames
├── hero_att_run.png    # Héros ATT (rouge)
├── hero_att_idle.png
├── hero_att_shoot.png
└── hero_att_death.png
```

Si les fichiers sont absents, le jeu utilise les cercles néon (placeholders).

---

## Étape 4 : Intégration dans Phaser

### 4.1 Chargement (BootScene.js)

```javascript
preload() {
  this.load.spritesheet('defender_run', '/characters/defender_run.png', {
    frameWidth: 64,
    frameHeight: 64
  });
  this.load.spritesheet('defender_shoot', '/characters/defender_shoot.png', {
    frameWidth: 64,
    frameHeight: 64
  });
  this.load.spritesheet('defender_death', '/characters/defender_death.png', {
    frameWidth: 64,
    frameHeight: 64
  });
  // Idem pour attacker_run, attacker_shoot, attacker_death
}
```

### 4.2 Animations (BootScene create)

```javascript
// Défenseur - course
this.anims.create({
  key: 'def_run',
  frames: this.anims.generateFrameNumbers('defender_run', { start: 0, end: 31 }),
  frameRate: 12,
  repeat: -1
});
// Défenseur - tir (one-shot)
this.anims.create({
  key: 'def_shoot',
  frames: this.anims.generateFrameNumbers('defender_shoot', { start: 0, end: 7 }),
  frameRate: 15,
  repeat: 0
});
// Défenseur - mort
this.anims.create({
  key: 'def_death',
  frames: this.anims.generateFrameNumbers('defender_death', { start: 0, end: 11 }),
  frameRate: 12,
  repeat: 0
});
// Répéter pour attacker_run, attacker_shoot, attacker_death
```

### 4.3 Utilisation (GameScene)

```javascript
// Créer un joueur avec animation
const sprite = this.add.sprite(x, y, 'defender_run');
sprite.play(p.isDead ? 'def_death' : (isMoving ? 'def_run' : 'def_idle'));

// Au tir
sprite.play('def_shoot');
sprite.once('animationcomplete-def_shoot', () => {
  sprite.play(isMoving ? 'def_run' : 'def_idle');
});
```

---

## Alternative rapide : Placeholders améliorés

Sans modèles 3D, le jeu utilise des cercles néon générés (voir BootScene). Pour améliorer sans Mixamo :

- **itch.io** : Sprites top-down gratuits.
- **Kenney.nl** : Assets gratuits.
- **OpenGameArt** : Sprites néon / cyberpunk.

Rechercher : "top down character sprite", "neon character", "cyberpunk soldier".

---

## Résumé

| Étape | Outil | Output |
|-------|-------|--------|
| 1 | Mixamo | FBX (héros DEF/ATT + animations) |
| 2 | Blender | PNG par frame (vue top-down, shader néon) |
| 3 | TexturePacker / script | Sprite sheets PNG |
| 4 | Phaser BootScene | load.spritesheet + anims.create |
| 5 | GameScene | sprite.play(animKey) selon état |
