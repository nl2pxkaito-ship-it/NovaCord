# NovaCord

## Déployer la modération Firebase

Le statut du compte et les sanctions sont enregistrés dans Firestore et appliqués via Firebase Functions. Pour les activer :

1. Active Firebase Authentication et crée la base Firestore du projet. Le déploiement des Functions nécessite un projet Firebase avec la facturation configurée.
2. Depuis la racine, sélectionne le projet avec `firebase use --add`.
3. Lance `firebase deploy --only firestore:rules,functions`. Lors du premier déploiement, indique `NOVACORD_OWNER_UID` : c’est l’UID Firebase Auth du propriétaire, pas son identifiant public NovaCord.
4. Pour accorder l’accès staff, configure les identifiants Admin Firebase via `GOOGLE_APPLICATION_CREDENTIALS`, puis exécute depuis `functions` : `node scripts/set-staff-claim.mjs <firebase-uid> true`. Remplace `true` par `false` pour retirer ce rôle. Le membre doit renouveler sa session.

Si l’écran de statut affiche `functions/internal`, vérifie que la base Firestore par défaut a bien été créée et que `VITE_FIREBASE_PROJECT_ID` désigne le même projet que celui sélectionné pour le déploiement. Consulte ensuite les journaux de la fonction `getAccountStatus` dans Firebase Console pour identifier l’erreur serveur précise.

Si l’écran vocal affiche `internal [0]`, configure d’abord `LIVEKIT_URL` (URL `wss://` fournie par LiveKit Cloud) dans `functions/.env.<ID_DU_PROJET_FIREBASE>`, puis exécute depuis la racine `firebase functions:secrets:set LIVEKIT_API_KEY` et `firebase functions:secrets:set LIVEKIT_API_SECRET`. Ne mets jamais les clés API dans un fichier `.env`. Vérifie que Firebase CLI cible le même projet que `VITE_FIREBASE_PROJECT_ID`, puis déploie avec `firebase deploy --only functions`. Les valeurs manquantes ou invalides sont désormais signalées dans l’interface et les journaux de Functions.

Ne partage pas et n’ajoute pas de clé de compte de service au dépôt. Le panneau staff demande un UID Firebase Auth cible; les sanctions locales existantes ne sont pas envoyées au backend.

## Ajouter des amis et envoyer des messages privés

Les demandes d’amis et les messages privés sont synchronisés en direct avec Firestore entre comptes NovaCord. Pour les activer :

1. Active Firebase Authentication (e-mail/mot de passe) et crée la base Firestore par défaut dans le même projet que `VITE_FIREBASE_PROJECT_ID`.
2. Depuis la racine, sélectionne ce projet avec `firebase use --add`, puis déploie les règles avec `firebase deploy --only firestore:rules` (ou `firebase deploy --only firestore:rules,functions`).
3. Chaque personne doit créer un compte NovaCord et vérifier son adresse e-mail. Dans **Amis → Ajouter un ami**, recherche son nom d’utilisateur (préfixe accepté) ou son identifiant public à 18 chiffres. Elle accepte ensuite la demande dans **Demandes reçues**.
4. Clique sur **Message** à côté d’un ami pour ouvrir le DM. Les nouveaux messages apparaissent automatiquement chez les deux personnes; les conversations affichent leurs 100 messages les plus récents et acceptent des messages texte de 2 000 caractères maximum. Les avatars et bios publiques sont synchronisés avec Firestore; clique sur l’avatar d’un ami dans le DM pour afficher son profil. L’envoi est limité à un message par seconde et cette limite est aussi appliquée par les règles Firestore.

Les profils publiés dans Firestore ne contiennent pas l’adresse e-mail. Les règles Firestore autorisent seulement les participants à lire leurs demandes, leurs contacts et leurs messages; elles doivent être déployées pour que la fonctionnalité soit accessible. Les anciens contacts fictifs stockés uniquement dans le navigateur ne sont pas migrés. Les paramètres de confidentialité, notifications et serveurs restent locaux; les filtres et blocages ne s’appliquent pas encore aux messages en ligne.

L’application affiche une erreur si Firestore n’est pas créé, si les règles ne sont pas déployées ou si l’accès au service est refusé.

## Attribution des badges

Les attributions de badges sont stockées dans Firestore et contrôlées par les règles serveur. Le propriétaire est vérifié avec son UID Firebase Auth et l’ID public configurés dans `firestore.rules` et `src/App.tsx`. Lui et tout compte détenteur du badge Owner peuvent attribuer tous les badges à partir de l’identifiant public NovaCord à 18 chiffres. Les attributions locales précédentes sont ignorées; les badges automatiques (ancienneté, Nitro, etc.) restent calculés par l’application.

Déploie les règles avec `firebase deploy --only firestore:rules`. Les règles Firestore protègent l’attribution sans nécessiter Cloud Functions ni le forfait Blaze. N’accorde le badge Owner qu’aux personnes auxquelles tu fais confiance : il permet à son détenteur de déléguer tous les badges, y compris Owner.

## Paiements Nitro avec Stripe et Cloudflare

Le statut Nitro est vérifié côté serveur et n’est pas accordé à partir du stockage local. Pour activer les paiements :

Le compte propriétaire et tous les comptes détenteurs du badge Owner reçoivent gratuitement l’offre Nitro Perqui. Le Worker vérifie le badge Owner dans Firestore, et bloque la création d’un paiement Stripe pour ces comptes. Si un tel compte possède déjà un client Stripe, il peut encore ouvrir le portail pour résilier un ancien abonnement payant.

1. Crée dans Stripe trois tarifs récurrents mensuels, un par offre. Utilise leurs identifiants `price_...` pour les variables ci-dessous et teste d’abord en mode test.
2. Crée une base D1 avec `npm run worker:db:create`, puis reporte le `database_id` fourni dans `wrangler.jsonc`. Vérifie que `APP_ORIGIN` y correspond à l’URL exacte du site.
3. Configure les secrets du Worker avec `npx wrangler secret put STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_NITRO_PERQUI`, `STRIPE_PRICE_NITRO_DELUXE` et `STRIPE_PRICE_NITRO_KAITOUNE`. Pour chacun, exécute la commande `npx wrangler secret put <NOM>` et saisis la valeur dans l’invite; ne place pas ces valeurs dans le dépôt.
4. Dans Stripe, ajoute un webhook vers `https://<URL_DU_WORKER>/api/nitro/webhook` pour les événements `customer.subscription.created`, `customer.subscription.updated` et `customer.subscription.deleted`. Utilise le secret de signature (`whsec_...`) comme `STRIPE_WEBHOOK_SECRET`.
5. Applique le schéma avec `npm run worker:db:migrate`, puis déploie le Worker avec `npm run worker:deploy`.
6. Dans les variables de build Vercel, définis `VITE_API_BASE_URL` avec l’URL du Worker, puis redéploie le site.

Les contrôles et les boutons de paiement ne suffisent pas à rendre chaque avantage partagé : les profils, serveurs, rôles, recherche, messages programmés et boosts demeurent en partie stockés localement. Ils ne sont donc pas encore synchronisés entre comptes et ne doivent pas être considérés comme des fonctionnalités Nitro partagées opérationnelles.

## Ajouter ou remplacer les images des badges

Les images de badge sont servies depuis `public/badges/`. Pour changer un logo, remplace le PNG correspondant en conservant exactement son nom. Les fichiers sont transparents et carrés; une taille de 128 × 128 px ou 256 × 256 px est conseillée.

| Fichier | Badge |
|---|---|
| `tenure.png` | Ancienneté du compte |
| `booster.png` | Booster de serveur |
| `exclusive.png` | Badge exclusif |
| `mutual.png` | Amis en commun |
| `bot.png` | Bot |
| `partner.png` | Partenaire |
| `event.png` | Événement |
| `reactive.png` | Super réactif |
| `eco.png` | Éco-responsable |
| `verified.png` | Vérifié |
| `moderator.png` | Modérateur |
| `owner.png` | Owner |
| `nitro-perqui.png` | Nitro — Le Perqui |
| `nitro-deluxe.png` | Nitro — Le Deluxe |
| `nitro-kaitoune.png` | Nitro — Le Kaitoune |

En local, remplace le fichier dans `public/badges/`, puis actualise l’application. Pour publier la mise à jour, lance `npm run build` et déploie le contenu généré dans `dist/` avec l’hébergeur du site. Si une image est absente ou illisible, l’application affiche l’emoji de secours. Les chemins des images sont définis dans `src/App.tsx` (`badgeCatalog` et `nitroPlans`).

## Vocaux, caméra et partage d’écran

Les appels utilisent LiveKit Cloud. Configure `LIVEKIT_URL` dans `functions/.env.<ID_DU_PROJET_FIREBASE>` avec l’URL `wss://` de ton projet, puis enregistre les identifiants côté Functions avec `firebase functions:secrets:set LIVEKIT_API_KEY` et `firebase functions:secrets:set LIVEKIT_API_SECRET`. Les fichiers `functions/.env.*` sont ignorés par Git. Ne mets jamais les clés API dans un fichier `.env`, dans le client ou dans le dépôt. Déploie ensuite avec `firebase deploy --only functions,firestore:rules`.

Chaque salon vocal affiche un code aléatoire : les autres membres doivent saisir le même code dans leur salon puis rejoindre. Seuls les comptes Firebase authentifiés peuvent obtenir un jeton. L’accès au salon repose sur la confidentialité du code; les salons/permissions NovaCord ne sont pas encore synchronisés entre comptes. La caméra et le partage d’écran demandent l’autorisation du navigateur. Les sons intégrés et les fichiers audio personnalisés (5 Mo maximum) sont diffusés pendant l’appel; les fichiers personnalisés restent dans le navigateur qui les a ajoutés.

## Paramètres de serveur

L’écran **Paramètres du serveur → Rôles** permet de créer et supprimer des rôles et d’activer ou désactiver leurs six permissions. Les modifications sont sauvegardées dans le navigateur courant. Elles ne sont pas encore synchronisées entre comptes et ne contrôlent pas l’accès réel aux salons; il faudra un backend partagé et une attribution des rôles aux membres pour cela.

---

# React + TypeScript + Vite

This template provides a minimal setup to get React working in Vite with HMR and some Oxlint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the Oxlint configuration

If you are developing a production application, we recommend enabling type-aware lint rules by installing `tsrs` and editing `.oxlintrc.json`:

```json
{
  "$schema": "./node_modules/oxlint/configuration_schema.json",
  "plugins": ["react", "typescript", "oxc"],
  "options": {
    "typeAware": true
  },
  "rules": {
    "react/rules-of-hooks": "error",
    "react/only-export-components": ["warn", { "allowConstantExport": true }]
  }
}
```

See the [Oxlint rules documentation](https://oxc.rs/docs/guide/usage/linter/rules) for the full list of rules and categories.
# NovaCord
