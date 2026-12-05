# TreasureIncWeb

Site vitrine www.treasure-inc.fr et page d'administration `/admin` : Next.js 14 (Pages Router), React 18, Tailwind.

## Organisation
- `pages/` : pages (`index`, `blog`, `chest`, `privacy`, `support`, `admin`) ; `pages/api/admin/*` relaie vers Maestro.
- `app/components`, `app/hooks`, `app/utils` : composants et utilitaires (pas l'App Router).
- `data/blog` : articles du blog.
- `middleware.js` : Basic Auth de `/admin` et `/api/admin/*`.
- `README.md` : fonctionnement de `/admin`, variables d'environnement.

## Commandes
```shell
npm run dev      # http://localhost:3000
npm run build
npm run lint
```
Pas de tests automatisés. Variables locales dans `.env.local` (ne pas le lire ; modèle : `.env.example`).

## Règles
- Le navigateur n'appelle jamais Maestro : passer par une route `/api/admin/*` qui ajoute `X-API-KEY` côté serveur.
- Les routes POST/PUT d'admin exigent l'en-tête `X-Treasure-Admin: 1` (CSRF) ; garder cette vérification.
- Sans `ADMIN_USER` / `ADMIN_PASSWORD`, `/admin` doit rester refusé (503).
- Version : `package.json` et `package-lock.json` (voir `AGENTS.md` à la racine).
