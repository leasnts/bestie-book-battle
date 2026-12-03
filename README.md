# chapi

Application iOS de lecture à plusieurs : un groupe lit le même livre, chacun à
son rythme, et se laisse des notes dans les marges. Une note ne s'ouvre qu'une
fois qu'on a soi-même atteint sa page : pas de spoil possible.

[App Store](https://apps.apple.com/fr/app/chapi/id6758789521) · [Site](https://chapi.leasantos.me) ·
[Confidentialité](https://chapi.leasantos.me/privacy) · [Conditions](https://chapi.leasantos.me/terms)

## Ce que fait l'app

- **Lectures communes** : un livre, une date de fin, des caps intermédiaires ; on rejoint par lien ou code.
- **Le carnet** : notes texte, vocales ou emoji, ancrées à une position dans le livre, débloquées à sa propre progression (chaque édition a son nombre de pages : tout se compare en %).
- **Clubs** : un groupe qui dure, avec son fil d'activité et ses lectures successives.
- **Série** : jours de lecture d'affilée, avec trois marque-pages par livre pour rattraper un jour manqué.
- **Bibliothèque et Explorer** : étagères par état, scan ISBN, recherche (Apple Books, Google Books).
- **Notifications** : rappel quotidien, dépassement, nouvelles notes, cap du lendemain ; envoyées par la base, deux par jour au plus, jamais la nuit.
- **Modération** : signaler une note, bloquer une personne.

## Stack

| | |
|---|---|
| App | Expo SDK 58 · React Native 0.88 · TypeScript strict · Expo Router |
| État | Zustand (persisté, cache par livre) |
| Backend | Supabase : Postgres + RLS, Auth (Apple, e-mail par code), Storage, Realtime, Edge Functions |
| Tâches planifiées | `pg_cron` + `pg_net` (notifications), GitHub Actions (étagères du mois) |
| Animations | Reanimated 4, son et haptique maison (`utils/feel.ts`) |
| Icônes | Lucide uniquement |

Plateforme : **iOS uniquement** (iPhone, iOS 16+).

## Démarrer

```bash
npm install
cp .env.example .env   # URL et clé publique Supabase, clé Google Books (limitée à iOS)
npm run ios            # build + simulateur (scripts/ios-sim.sh)
```

## Vérifier

```bash
npm run typecheck   # tsc --noEmit
npm run lint        # ESLint, config Expo
npm test            # Vitest : la logique pure de utils/
```

Les trois tournent sur chaque pull request (`.github/workflows/ci.yml`).

## Organisation

```
app/            Écrans (Expo Router) : onglets, sheets iOS 26, onboarding
components/     Composants ; ui/ = briques partagées (SheetPage, GlassButton, NoteCard…)
stores/         Zustand : auth, livres, progression, notes, clubs…
services/       Accès Supabase et API de livres
utils/          Logique pure (série, classement, ISBN, positions dans le livre) + design tokens
supabase/
  migrations/   Toute évolution du schéma, datée
  functions/    Edge Functions (suppression de compte)
  after-2.0.1/  Migrations à appliquer seulement une fois la 2.0.1 publiée
  legacy/       SQL d'avant les migrations, déjà en production
ios/            Projet natif (prebuild), widget, manifeste de confidentialité
tests/          Tests unitaires
```

`DESIGN.md` décrit la direction artistique et les règles d'interface ;
`PRODUCT.md` le produit.

## Sécurité et données

- Toutes les tables sont protégées par RLS ; une note verrouillée n'arrive jamais sur le téléphone.
- L'e-mail et le jeton de notification ne sont pas lisibles par les autres membres (`private.push_tokens`).
- Codes d'invitation limités à 20 essais ratés par heure et par IP.
- Supprimer son compte efface tout côté serveur (`supabase/functions/delete-account`).
- Le schéma évolue en *expand / contract* : une version de l'app déjà sur l'App Store doit toujours fonctionner.

## Licence

Projet personnel, tous droits réservés.
