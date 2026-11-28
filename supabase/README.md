# Supabase — VerseNova

La migration initiale a été appliquée au projet Supabase VerseNova. Elle crée le catalogue éditorial, les statuts de publication et les politiques Row Level Security (RLS).

## Tables

- `public.bible_translations` : nom, langue, édition, source et informations de licence d’une traduction; `is_active` détermine celle utilisée par Découvrir.
- `public.passages` : référence, texte, thème, note de contexte et statut (`draft`, `review`, `published`, `archived`).
- `public.admin_users` : liste des comptes Auth autorisés à gérer les traductions et les passages.

## Accès et sécurité

- Les visiteurs peuvent lire les passages publiés et les métadonnées des traductions actives.
- Un utilisateur connecté peut lire et gérer les données éditoriales seulement si son UUID Auth figure dans `public.admin_users`.
- L’inscription publique doit rester désactivée; le compte éditeur est créé manuellement dans Supabase Auth.
- Si la connexion fonctionne mais que `/admin` affiche « Compte non autorisé », vérifier que `public.admin_users.user_id` contient exactement l’UUID du compte dans **Authentication → Users**.
- Le client web utilise uniquement l’URL du projet et sa clé Publishable, stockées dans `.env.local`. Ne jamais exposer la clé `service_role` dans le navigateur, le dépôt Git ou une conversation.

## Configuration locale

Copier `.env.example` vers `.env.local` à la racine du dépôt, puis renseigner :

```dotenv
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<publishable-key>
```

`.env.local` est exclu de Git par `.gitignore`.

## Authentification par e-mail

Le projet propose connexion par mot de passe et récupération via `/admin`. Le lien doit revenir sur `/auth/callback`, qui échange le code ou le token de validation avant d’ouvrir `/admin/update-password`.

Dans Supabase, **Authentication → URL Configuration → Redirect URLs** doit autoriser :

```text
http://localhost:3000/auth/callback
```

Le SMTP intégré Supabase est limité et prévu surtout pour les essais. Pour les e-mails d’invitation et de récupération utilisés régulièrement, configurer un SMTP personnalisé dans **Authentication → Emails → SMTP Settings**. Saisir les identifiants du fournisseur uniquement dans le tableau de bord Supabase, jamais dans les fichiers du dépôt.

## Découvrir et publication

La page `/decouvrir` lit la traduction active et uniquement les passages ayant le statut `published`. En développement, elle affiche des données de démonstration si aucune donnée publiée n’est disponible. La route est actuellement masquée en production; la rendre publique après validation de la sélection éditoriale et des licences de traduction.
