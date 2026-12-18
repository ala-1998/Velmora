# Déploiement production — Velmora

## 1. MongoDB Atlas

1. Créez un compte MongoDB Atlas.
2. Créez un cluster gratuit M0.
3. Dans **Database Access**, créez un utilisateur avec lecture/écriture.
4. Dans **Network Access**, ajoutez `0.0.0.0/0`.
5. Copiez l’URI:
   `mongodb+srv://UTILISATEUR:MOT_DE_PASSE@CLUSTER.mongodb.net/velmora_caisse?retryWrites=true&w=majority`
6. Remplacez les caractères spéciaux du mot de passe dans l’URI.

## 2. Render

1. Dans Render, créez **New > Blueprint** ou **New Web Service**.
2. Connectez le dépôt GitHub.
3. Utilisez:
   - Root Directory: `backend`
   - Build Command: `npm install && npm run build`
   - Start Command: `npm start`
4. Configurez:

| Variable | Valeur |
|---|---|
| `PORT` | `5000` |
| `MONGODB_URI` | URI Atlas copiée |
| `JWT_SECRET` | chaîne aléatoire longue |
| `CORS_ORIGINS` | URL locale ou domaine Vercel |
| `AUTO_SEED` | `true` |
| `SEED_ADMIN_PASSWORD` | mot de passe Patron |
| `SEED_DAY_PIN` | `1111` |
| `SEED_NIGHT_PIN` | `2222` |

Si la base est vide, Render crée automatiquement les 3 utilisateurs, les 34 produits et les paramètres.

## 3. Vercel

1. Importez le dépôt GitHub dans Vercel.
2. Configurez:
   - Root Directory: `frontend`
   - Framework: Vite
   - Build Command: `npm run build`
   - Output Directory: `dist`
3. Ajoutez:
   `VITE_API_URL=https://VOTRE-SERVICE.onrender.com/api`
4. Redéployez après modification des variables.

## 4. Vérification

Ouvrez:

`https://VOTRE-SERVICE.onrender.com/api/health`

Le résultat attendu contient `"dbState":"connected"`.

Depuis `backend/`:

```powershell
$env:API_URL="https://VOTRE-SERVICE.onrender.com"
npm run check:prod
```

Puis vérifiez le login Patron, les onglets Ventes, Commandes, Produits et Audit.

## 5. Garder Render actif

Utilisez cron-job.org toutes les 14 minutes:

`https://VOTRE-SERVICE.onrender.com/api/health`

## 6. PWA sur tablette

Ouvrez l’URL Vercel HTTPS sur la tablette, puis utilisez **Ajouter à l’écran d’accueil**.
