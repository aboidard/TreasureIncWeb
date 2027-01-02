#Treasure inc.
# visit www.treasure-inc.fr

## Page chest (`/chest`)

Le moteur stocke pour un objet des clés (`noun.babiole`, `adj.terne`, `item.desc.common.15`) et non du texte. La page les
affiche en anglais avec `data/itemTexts.json`, tiré du `strings.csv` du client Unity :

```shell
node scripts/sync-item-texts.js   # à relancer quand le client gagne un nom, un adjectif, une description ou un personnage
```

## Page d'administration (`/admin`)

Le même script écrit `data/characterNames.json` : la fiche d'un personnage préremplit ses noms anglais et portugais avec
ceux du jeu, qui ne sont enregistrés en base que s'ils sont modifiés.

Les textes lus par les joueurs (maintenance, cadeaux, portails, évènements, personnages, nouveautés) ont un champ français,
un anglais (`…En`) et un portugais du Brésil (`…Pt`). Seul le français est obligatoire : sans anglais, les joueurs en anglais
lisent le français ; sans portugais, les joueurs en portugais lisent l'anglais, ou à défaut le français.

La page `/admin` est l'interface web de **Maestro**, le service d'administration de Treasure Inc.
Principaux onglets :

| Onglet | Contenu | Endpoint Maestro |
|---|---|---|
| Tableau de bord | Cartes KPI (joueurs connectés, mémoire Redis, requêtes/minute), métriques supplémentaires (`extra`, affichées telles quelles), horodatage, rafraîchissement automatique toutes les 15 s (bouton Pause / Rafraîchir) | `GET /admin/status` |
| Tableau de bord | Pastille de santé de Maestro (UP/DOWN + version) | `GET /admin/health` |
| Tableau de bord | Bouton « Forcer la synchronisation Redis → Postgres » (avec confirmation, affiche le résultat) | `POST /admin/sync` |
| Tableau de bord | En bas de page : envoi immédiat du rapport hebdomadaire par e-mail (avec confirmation) | `GET /reporting/sendWeeklyReport` |
| Joueurs | Liste des joueurs (filtre, pagination) | `GET /users` |
| Joueurs | Recherche par publicKey et fiche du joueur | `GET /users/{publicKey}` |
| Joueurs | Création d'un joueur (avec confirmation) | `POST /users` |
| Joueurs | Modification du solde `money` (avec confirmation) | `PUT /users/{publicKey}` |
| Portails | Portails d'invocation : titre, prix, image, personnages et taux ; garantie (rang et seuil), jetons par tirage, promo du jour, date à partir de laquelle un personnage s'échange contre des jetons | `GET /admin/portals`, `PUT` et `DELETE /admin/portals/{code}` |
| Arène | Clôture du lundi (état, récompenses envoyées et récupérées, alertes), participation, part des combats contre l’Équipe de Marius, victoires par niveau et compétences, par semaine ; la puissance des équipes n’est jamais affichée | `GET /admin/arena` |
| Nouveautés | Articles affichés dans le jeu à la connexion : les publiés, dans leur ordre (monter, descendre, choisir la position, dépublier) ; les brouillons et archives (publier ou republier à une position) ; création, modification, suppression | `GET /admin/news`, `PUT` et `DELETE /admin/news/{code}`, `POST /admin/news/{code}/publish` et `/unpublish` |
| Nouveautés | Images des articles : redimensionnées par le navigateur (1024 px de large, 600 Ko au plus, PNG ou JPEG) avant l'envoi | `POST /admin/news/images`, `GET /admin/news/images/{id}` |
| Export / import | Copie des personnages, portails, évènements et nouveautés (avec leurs images) d'un environnement à l'autre | `/admin/config/*` |

Le contenu d'un article est un petit sous-ensemble de Markdown (`app/utils/newsContent.js`), lu de la même façon par le jeu :
`## ` intertitre, `- ` puce, `**gras**`, `![légende](image)` seule sur sa ligne, ligne vide entre deux paragraphes. L'aperçu le
rend avec des éléments React, jamais en HTML.

Un fichier d'import peut peser 40 Mo ici et dans Maestro. Derrière un ingress nginx sans annotation
`nginx.ingress.kubernetes.io/proxy-body-size`, la limite est celle de nginx : 1 Mo.

Une valeur absente ou `null` est affichée « — ». Les erreurs (Maestro injoignable, clé d'API refusée,
erreur 500…) sont affichées dans un bandeau rouge avec un bouton « Réessayer ».

### Sécurité

- `/admin` et `/api/admin/*` sont protégés par **Basic Authentication** (`middleware.js`,
  realm `Treasure Inc Admin`). La comparaison des identifiants se fait en temps constant.
- Si `ADMIN_USER` ou `ADMIN_PASSWORD` n'est pas défini, l'accès est **refusé** (HTTP 503) : jamais d'accès ouvert par défaut.
- Le navigateur n'appelle jamais Maestro : il appelle les routes `/api/admin/*` de ce serveur Next,
  qui relaient vers Maestro côté serveur en ajoutant l'en-tête `X-API-KEY`. `MAESTRO_URL` et
  `MAESTRO_API_KEY` ne quittent donc pas le serveur.
- Les requêtes qui modifient quelque chose (POST/PUT) exigent l'en-tête `X-Treasure-Admin: 1`,
  envoyé par la page : un site tiers ne peut pas le forger (protection CSRF).

### Variables d'environnement

| Variable | Obligatoire | Description |
|---|---|---|
| `ADMIN_USER` | oui | Identifiant de la page admin |
| `ADMIN_PASSWORD` | oui | Mot de passe de la page admin |
| `MAESTRO_URL` | non | URL interne de Maestro. Défaut : `http://treasure-inc-maestro:8082` (nom du service docker compose / Kubernetes). En local : `http://localhost:8082` |
| `MAESTRO_API_KEY` | oui | Clé d'API de Maestro (même valeur que `maestro.apikey` côté Maestro, envoyée dans `X-API-KEY`) |
| `MAESTRO_TIMEOUT_MS` | non | Délai maximal d'un appel à Maestro, 10000 ms par défaut |

Ces variables sont lues **à l'exécution** (pas au build) : il suffit de les définir sur le conteneur.

En local, copier `.env.example` en `.env.local` (fichier ignoré par git) et le compléter.

### Changer le mot de passe

1. Générer un nouveau mot de passe fort :
   `py -3 -c "import secrets; print(secrets.token_urlsafe(24))"`
2. Le mettre dans `ADMIN_PASSWORD` :
   - en local : dans `.env.local` ;
   - docker compose : dans `treasure-inc-conf/server/conf/.web.env` ;
   - Kubernetes : dans le secret utilisé par le déploiement `treasure-inc-web`.
3. Redémarrer le serveur web (`docker compose up -d treasure-inc-web`, `kubectl rollout restart deployment/treasure-inc-web`…).
4. Le navigateur garde les anciens identifiants en cache : fermer la fenêtre de navigation privée ou le navigateur pour se reconnecter.

### Tester en local sans Maestro

Lancer un faux Maestro qui répond aux endpoints ci-dessus sur un port local, puis :

```
MAESTRO_URL=http://localhost:18082 MAESTRO_API_KEY=<clé du faux Maestro> npm run dev
curl -i http://localhost:3000/admin                       # 401 + WWW-Authenticate
curl -u "$ADMIN_USER:$ADMIN_PASSWORD" http://localhost:3000/api/admin/status
```
