# Contribuer à Zero Strike

Merci pour votre intérêt pour **Zero Strike**. Ce guide décrit l’environnement de développement, les vérifications attendues et les règles de contribution.

## Prérequis & démarrage

- **Node.js `>= 20`** et `npm`
- Installation reproductible :

```bash
npm ci
```

- Lancement en développement :

```bash
npm run dev          # Serveur Node.js / Socket.io (watch)
npm run dev:display  # Grand écran Phaser 3 (Vite)
npm run dev:mobile   # Manette mobile Nipple.js (Vite)
```

## Vérifications obligatoires avant PR

```bash
npm test                 # Tests unitaires et durcissement sécurité
npm run build            # Builds Vite (display + mobile)
npm run test:e2e         # Tests smoke Playwright (API HTTP)
npm audit --omit=dev     # 0 vulnérabilité attendue en production
```

Le raccourci `npm run ci:local` enchaîne `test`, `build` et `test:e2e`.

## Branches, commits & hygiène

- Ouvrir une **branche dédiée** depuis `main` avec une Pull Request ciblée (un sujet cohérent par PR).
- Ne jamais committer `.env`, clés API, bases SQLite runtime (`data/*.db`) ni fichiers `.pptx` générés par `npm run soutenance:pptx`.
- Préserver les invariants de sécurité (validation `Number.isFinite` / `Object.hasOwn`, `crypto.timingSafeEqual`, throttling et limites de taille sur les payloads Socket.io/HTTP).
- Ne pas monter `vite` vers une majeure vulnérable sans vérifier `npm audit`.

## Sécurité & licence

- Pour signaler une vulnérabilité, ne pas ouvrir d’issue publique : consulter [`SECURITY.md`](SECURITY.md).
- En contribuant, vous acceptez que vos modifications soient distribuées sous licence **MIT** (voir [`LICENSE`](LICENSE) et les attributions tierces dans [`NOTICE.md`](NOTICE.md)).
