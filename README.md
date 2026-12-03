# NovaCord

## Backend gratuit pour le vocal et le panel staff

Les appels, la modération et les données IP passent par le Worker Cloudflare existant; Firebase Auth et Firestore restent utilisés pour les comptes et les données sociales. Le projet Firebase n’a pas besoin du forfait Blaze pour ces routes. Le Worker et LiveKit restent soumis aux quotas et conditions de leurs offres respectives.

Pour déployer ou mettre à jour le backend :

1. Dans Google Cloud Console, crée un compte de service pour le projet Firebase et attribue-lui les rôles **Firebase Authentication Admin** et **Cloud Datastore User**. Crée une clé JSON et conserve-la localement; elle ne doit jamais être ajoutée au dépôt ni partagée dans le chat.
2. Depuis la racine du dépôt, configure les secrets Cloudflare avec `npx wrangler secret put GOOGLE_SERVICE_ACCOUNT_JSON`, `npx wrangler secret put LIVEKIT_URL`, `npx wrangler secret put LIVEKIT_API_KEY` et `npx wrangler secret put LIVEKIT_API_SECRET`. Saisis chaque valeur directement dans l’invite. `LIVEKIT_URL` doit être l’adresse `wss://` fournie par LiveKit Cloud.
3. Applique la migration D1 avec `npm run worker:db:migrate`, puis déploie le Worker avec `npm run worker:deploy`. La tâche planifiée purge les IP après 30 jours.
4. Dans les variables de build de l’hébergeur du site, configure `VITE_API_BASE_URL` avec l’URL du Worker et redéploie le site.
5. Pour accorder ou retirer l’accès staff, configure localement les identifiants Admin Firebase puis exécute `node functions/scripts/set-staff-claim.mjs <firebase-uid> true` ou `node functions/scripts/set-staff-claim.mjs <firebase-uid> false`. Le membre doit renouveler sa session.

Le compte de service est stocké uniquement comme secret Cloudflare. Il permet au Worker de rechercher l’e-mail Firebase et d’appliquer une désactivation de compte; les clés LiveKit restent également côté serveur. Les IP sont enregistrées seulement après confirmation de l’avis dans l’application, visibles uniquement par le staff autorisé, puis supprimées après 30 jours.

## Ajouter des amis et envoyer des messages privés

Les demandes d’amis et les messages privés sont synchronisés en direct avec Firestore entre comptes NovaCord. Pour les activer :

1. Active Firebase Authentication (e-mail/mot de passe) et crée la base Firestore par défaut dans le même projet que `VITE_FIREBASE_PROJECT_ID`.
2. Depuis la racine, sélectionne ce projet avec `firebase use --add`, puis déploie les règles avec `firebase deploy --only firestore:rules` (ou `firebase deploy --only firestore:rules,functions`).
3. Chaque personne doit créer un compte NovaCord et vérifier son adresse e-mail. Dans **Amis → Ajouter un ami**, recherche son nom d’utilisateur (préfixe accepté) ou son identifiant public à 18 chiffres. Elle accepte ensuite la demande dans **Demandes reçues**.
4. Clique sur **Message** à côté d’un ami pour ouvrir le DM. Les nouveaux messages apparaissent automatiquement chez les deux personnes; les conversations affichent leurs 100 messages les plus récents et acceptent des messages texte de 2 000 caractères maximum. Les avatars et bios publiques sont synchronisés avec Firestore; clique sur l’avatar d’un ami dans le DM pour afficher son profil. L’envoi est limité à un message par seconde et cette limite est aussi appliquée par les règles Firestore. Les pièces jointes (PNG, JPG, GIF, WebP, PDF, documents Office, TXT et ZIP) sont téléversées dans le bucket R2 privé via le Worker, avec une limite de 10 Mo par fichier. Le bouton téléphone permet de lancer un appel vocal privé : le destinataire voit l’appel entrant dans l’application, doit l’accepter, puis autoriser son micro. Seuls les amis non bloqués peuvent s’appeler.

Les profils publiés dans Firestore ne contiennent pas l’adresse e-mail. Les règles Firestore autorisent seulement les participants à lire leurs demandes, leurs contacts, leurs appels et leurs messages; elles doivent être déployées pour que la fonctionnalité soit accessible. Les pièces jointes restent privées : leur téléchargement est autorisé par le Worker après vérification de l’amitié et de l’absence de blocage. Le bucket R2 `novacord` doit exister et rester privé; il est relié au Worker par le binding `ATTACHMENTS` de `wrangler.jsonc`. Les anciens contacts fictifs stockés uniquement dans le navigateur ne sont pas migrés. Les paramètres de confidentialité et notifications restent locaux; les filtres ne s’appliquent pas encore aux messages en ligne.

L’application affiche une erreur si Firestore n’est pas créé, si les règles ne sont pas déployées ou si l’accès au service est refusé.

## Affichage et pseudonyme

Dans **Paramètres → Affichage**, règle le zoom de l’interface et du texte de 100 à 150 %. Le niveau choisi est enregistré par compte dans le navigateur courant. Dans **Personnaliser mon profil → Style du pseudonyme**, choisis un style classique, gras, italique ou gras italique; ce style est synchronisé dans le profil public Firestore.

## Attribution des badges

Les attributions de badges sont stockées dans Firestore et contrôlées par les règles serveur. Le propriétaire est vérifié avec son UID Firebase Auth et l’ID public configurés dans `firestore.rules` et `src/App.tsx`. Lui et tout compte détenteur du badge Owner peuvent attribuer tous les badges à partir de l’identifiant public NovaCord à 18 chiffres. Les attributions locales précédentes sont ignorées; les badges automatiques (ancienneté, Nitro, etc.) restent calculés par l’application.

Déploie les règles avec `firebase deploy --only firestore:rules`. Les règles Firestore protègent l’attribution sans nécessiter Cloud Functions ni le forfait Blaze. N’accorde le badge Owner qu’aux personnes auxquelles tu fais confiance : il permet à son détenteur de déléguer tous les badges, y compris Owner.

## Paiements Nitro avec Stripe et Cloudflare

Le statut Nitro est vérifié côté serveur et n’est pas accordé à partir du stockage local. Pour activer les paiements :

Le compte propriétaire et tous les comptes détenteurs du badge Owner reçoivent gratuitement l’offre Nitro Perqui. Le Worker vérifie le badge Owner dans Firestore, et bloque la création d’un paiement Stripe pour ces comptes. Si un tel compte possède déjà un client Stripe, il peut encore ouvrir le portail pour résilier un ancien abonnement payant.

Les droits sont calculés à partir de l’offre active renvoyée par le Worker : les trois offres donnent accès aux thèmes, au pseudo animé, aux messages programmés, aux rôles premium, à la Gaming Card, au niveau personnalisé et au masquage de la recherche publique. Perqui et Deluxe ajoutent le badge exclusif et le partage de fichiers avancé (10 Mo maximum par fichier); le curseur personnalisé et la Gaming Card animée sont réservés à Perqui. Kaitoune garde une Gaming Card standard.

1. Crée dans Stripe trois tarifs récurrents mensuels, un par offre. Utilise leurs identifiants `price_...` pour les variables ci-dessous et teste d’abord en mode test.
2. Crée une base D1 avec `npm run worker:db:create`, puis reporte le `database_id` fourni dans `wrangler.jsonc`. Vérifie que `APP_ORIGIN` y correspond à l’URL exacte du site.
3. Configure les secrets du Worker avec `npx wrangler secret put STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_NITRO_PERQUI`, `STRIPE_PRICE_NITRO_DELUXE` et `STRIPE_PRICE_NITRO_KAITOUNE`. Pour chacun, exécute la commande `npx wrangler secret put <NOM>` et saisis la valeur dans l’invite; ne place pas ces valeurs dans le dépôt.
4. Dans Stripe, ajoute un webhook vers `https://<URL_DU_WORKER>/api/nitro/webhook` pour les événements `customer.subscription.created`, `customer.subscription.updated` et `customer.subscription.deleted`. Utilise le secret de signature (`whsec_...`) comme `STRIPE_WEBHOOK_SECRET`.
5. Applique le schéma avec `npm run worker:db:migrate`, puis déploie le Worker avec `npm run worker:deploy`.
6. Dans les variables de build Vercel, définis `VITE_API_BASE_URL` avec l’URL du Worker, puis redéploie le site.
7. Déploie les règles Firestore mises à jour avec `firebase deploy --only firestore:rules`.

Le réglage de masquage de la recherche est enregistré dans Firestore et appliqué aux résultats de recherche. Les serveurs et les rôles sont synchronisés via le Worker et D1; les messages programmés restent enregistrés localement dans le navigateur.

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

Les appels utilisent LiveKit Cloud. Configure `LIVEKIT_URL`, `LIVEKIT_API_KEY` et `LIVEKIT_API_SECRET` comme secrets Cloudflare Worker, puis déploie le Worker et configure `VITE_API_BASE_URL` comme décrit dans la section du backend gratuit. Ne mets jamais les clés API dans le client ou dans le dépôt.

Chaque salon vocal affiche un code aléatoire : les autres membres doivent saisir le même code dans leur salon puis rejoindre. Seuls les comptes Firebase authentifiés peuvent obtenir un jeton. L’accès vocal repose sur la confidentialité du code; les salons vocaux ne sont pas reliés aux serveurs NovaCord ni à leurs permissions. La caméra et le partage d’écran demandent l’autorisation du navigateur. Les sons intégrés et les fichiers audio personnalisés (5 Mo maximum) sont diffusés pendant l’appel; les fichiers personnalisés restent dans le navigateur qui les a ajoutés.

## Paramètres de serveur

Les paramètres, membres et messages des salons textuels sont synchronisés entre les membres via D1. La liste des membres est regroupée par rôle; leurs profils affichent leurs rôles attribués. Un membre ayant la permission **Gérer les rôles** peut ouvrir un profil et utiliser **Ajouter un rôle**, ou attribuer les rôles dans **Paramètres du serveur → Membres**. Le Worker vérifie les permissions et empêche l’attribution de rôles plus puissants. Les actions de lecture et d’envoi dans les salons sont aussi vérifiées à partir du jeton Firebase, de l’appartenance au serveur et des permissions. Les rubriques de gestion couvrent le profil/tag, boosts Nitro, émojis texte, autocollants par URL HTTPS, sons intégrés, rôles, membres, invitations, vérification d’adresse e-mail, journal et bannissements. Les images et fichiers envoyés dans les salons textuels utilisent le bucket R2 privé `novacord`, avec une limite de 10 Mo par fichier; le Worker vérifie l’appartenance et les permissions avant chaque téléversement ou téléchargement. Les fichiers audio ajoutés pendant un appel restent locaux.

Pour activer les messages partagés et les pièces jointes, le bucket `novacord` doit être créé dans Cloudflare R2 et rester privé. Puis applique la migration D1, déploie le Worker et les règles Firestore, et redéploie le site :

```powershell
npm run worker:db:migrate
npm run worker:deploy
firebase deploy --only firestore:rules
```

Le site doit aussi avoir `VITE_API_BASE_URL` configurée vers ce Worker. À la première connexion après la mise à jour, les serveurs locaux existants sont transférés vers le compte qui les possédait dans ce navigateur; les autres membres les rejoignent avec un code créé dans **Paramètres du serveur → Invitations**. La limite de pièces jointes est de 10 Mo par fichier, y compris pour les offres Nitro.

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
