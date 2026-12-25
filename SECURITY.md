# Politique de sécurité — Zero Strike

## Signaler une vulnérabilité

Si vous découvrez une faille de sécurité dans Zero Strike, **n’ouvrez pas d’issue publique**.

Utilisez en priorité le signalement privé GitHub :
- **Security Advisories** : `https://github.com/ilian21012005-bit/ZeroStrike/security/advisories/new`

Merci d’inclure un descriptif minimal reproductible, l’impact estimé et la version ou le commit concerné. Aucune donnée personnelle ni clé API réelle ne doit être incluse dans un rapport.

## Checklist de durcissement (LAN / Render)

- **`DISPLAY_PASSWORD`** : à définir obligatoirement en salle ou sur une instance exposée pour protéger le namespace grand écran (`/display`).
- **`ALLOWED_ORIGINS`** : restreindre explicitement les origines CORS / Socket.io en production (ne pas laisser ouvert sans contrôle).
- **`METRICS_TOKEN`** : à configurer en production pour protéger `GET /api/metrics` via `Authorization: Bearer <token>`.
- **`TRUST_PROXY`** : à activer uniquement derrière un reverse proxy maîtrisé (ex. Render) afin de conserver des limites de débit fiables.
- **Secrets & `.env`** : ne jamais committer `.env`, clés `GIPHY_API_KEY` ou fichiers SQLite de production (`data/leaderboard.db`). Partir de [`.env.example`](.env.example).
- **Dépendances** : vérifier régulièrement `npm audit --omit=dev` avant toute mise en ligne. Les audits complets de l’architecture sont détaillés dans [`docs/AUDIT_TECHNIQUE.md`](docs/AUDIT_TECHNIQUE.md).
