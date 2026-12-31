# ImmuniQ — Guide de déploiement (production)

## Architecture cible

| Brique | Tech | Hébergement suggéré |
|---|---|---|
| API NestJS | Node 20+, PostgreSQL | Railway / Render / VPS |
| Base de données | PostgreSQL 16+ | Railway Postgres / Neon / VPS |
| Back-office (`apps/web`) | Vite + React | Vercel / Netlify / Nginx |
| Portail famille (`apps/portail`) | Vite + React (PWA) | Vercel / Netlify / Nginx |
| Mobile (`apps/mobile`) | Expo | Expo Go (démo) ou EAS Build (APK) |

## 1. Variables d'environnement

### API (`services/api/.env`)

```env
NODE_ENV=production
PORT=3000
DB_HOST=<hôte pg>
DB_PORT=5432
DB_USER=<user>
DB_PASSWORD=<mot de passe fort>
DB_NAME=immuniq
JWT_SECRET=<32+ caractères aléatoires>
CORS_ORIGINS=https://app.votredomaine.tg,https://portail.votredomaine.tg
ADMIN_USERNAME=admin
ADMIN_INITIAL_PASSWORD=<mot de passe initial fort — à changer après 1er login>
SEED_DEMO=false
```

> ⚠️ `synchronize` crée/altère le schéma au boot. Acceptable pour un premier
> déploiement ; prévoir des migrations TypeORM avant la mise en prod réelle.

### Fronts web + portail (variables au build, ex. Vercel)

```env
VITE_API_URL=https://api.votredomaine.tg
```

Le code appelle `${VITE_API_URL}/api/v1/...`. Sans la variable, `/api/v1`
est relatif (proxy Vite en dev).

### Mobile

`apps/mobile/.env` (non commité) :

```env
EXPO_PUBLIC_API_URL=https://api.votredomaine.tg/api/v1
```

## 2. Build & lancement

```bash
pnpm install --frozen-lockfile

# API
pnpm --filter @immuniq/api build
node services/api/dist/main.js   # ou pm2 start

# Fronts (build statique)
pnpm --filter web build      # → apps/web/dist
pnpm --filter portail build  # → apps/portail/dist
```

Les `dist/` sont des fichiers statiques : Nginx/CDN suffit (headers SPA :
`try_files $uri /index.html`).

## 3. Base de données

- Créer la base `immuniq` + user dédié (pas de superuser).
- L'API crée le schéma au premier boot (`synchronize`).
- Lancer ensuite les seeds :
  ```bash
  pnpm --filter @immuniq/api seed        # rôles/permissions/admin
  pnpm --filter @immuniq/api seed:demo   # données de démonstration (SEED_DEMO)
  ```
- **Sauvegarde** : `pg_dump` quotidien tant qu'il n'y a pas de migrations.

## 4. Mobile

- Démo : Expo Go → `exp://<ip-du-PC>:8081` (dev) ou URL de production EAS.
- Production : `eas build --platform android --profile preview` → APK.

## 5. Checklist pré-démo

- [ ] `JWT_SECRET` et `ADMIN_INITIAL_PASSWORD` changés
- [ ] `CORS_ORIGINS` = uniquement les domaines réels
- [ ] `SEED_DEMO=false` en prod (ou supprimer les comptes de démo après test)
- [ ] HTTPS actif partout (Vercel/Railway le fournissent)
- [ ] Test parcours : login → bénéficiaire → acte → sync → rapport back-office
