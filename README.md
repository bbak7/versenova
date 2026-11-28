# VerseNova

VerseNova est une expérience francophone de découverte de passages bibliques. Le dépôt contient la page d’accueil, un prototype de lecture, un espace éditeur et l’intégration Supabase.

## Prérequis

- Node.js 20.9 ou plus récent
- pnpm 11.25 (version déclarée dans `package.json`)

## Lancer le projet en local

```bash
pnpm install
pnpm dev
```

Ouvrir ensuite [http://localhost:3000](http://localhost:3000). Les variables Supabase locales sont lues depuis `.env.local`, créé à partir de `.env.example` :

```dotenv
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<publishable-key>
```

`.env.local` est ignoré par Git. Ne jamais y mettre ni publier une clé `service_role`.

## Commandes

```bash
pnpm dev       # serveur de développement
pnpm build     # compilation de production
pnpm start     # lancer la version compilée
pnpm lint      # analyse ESLint
```

## Fonctionnalités actuelles

- `/` : page d’accueil de présentation.
- `/decouvrir` : prototype de lecture avec passages Supabase publiés, favoris conservés dans le navigateur et données de démonstration si aucun passage n’est disponible.
- `/admin` : connexion éditeur, gestion des passages et statuts brouillon, à relire, publié et archivé.
- `/admin/update-password` : choix d’un mot de passe après validation du lien reçu par e-mail.
- `/auth/callback` : retour d’authentification Supabase.

La page `/decouvrir` est actuellement accessible en développement seulement. Elle ne doit être ouverte en production qu’après validation de la sélection éditoriale, des droits de traduction et de l’expérience finale.

## Supabase

La migration initiale `supabase/migrations/20261120120000_initial_content.sql` a été appliquée au projet Supabase VerseNova. Le modèle, les politiques RLS et le parcours d’administration sont décrits dans [`supabase/README.md`](supabase/README.md).

Les e-mails d’authentification utilisent le service intégré de Supabase tant qu’un SMTP personnalisé n’est pas configuré. Pour les invitations et la récupération du mot de passe, consulter **Authentication → Emails → SMTP Settings** dans le tableau de bord Supabase.

## Structure principale

- `src/app/page.tsx` : page d’accueil
- `src/app/decouvrir/` : expérience de découverte
- `src/app/admin/` : espace éditeur
- `src/app/auth/callback/` : callback de connexion et récupération Supabase
- `supabase/` : clients Supabase, migration et documentation de la base
