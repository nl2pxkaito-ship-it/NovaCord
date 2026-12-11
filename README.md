# NovaCord

## Publication automatique

Chaque push sur `main` déclenche le workflow `.github/workflows/release.yml`. Après réussite des tests, du lint et des builds, il publie un avertissement dans le salon Discord configuré, attend 10 minutes, puis applique les migrations D1, déploie le Worker, les règles Firestore et le site Vercel. Il construit aussi l’installeur Windows et remplace `desktop/NovaCord-Desktop-Setup.exe` dans R2; le téléchargement existant de NovaCord Desktop récupère ainsi le nouvel installeur.

Avant d’activer ce workflow :

1. Ajoute ces secrets dans **GitHub → Settings → Secrets and variables → Actions** : `DISCORD_UPDATE_WEBHOOK_URL` (webhook du salon d’annonces), `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, `FIREBASE_TOKEN`, `VERCEL_TOKEN`, `VERCEL_ORG_ID` et `VERCEL_PROJECT_ID`. Récupère `FIREBASE_TOKEN` avec `firebase login:ci`; récupère les identifiants Vercel dans les paramètres du projet. Ne mets aucune de ces valeurs dans le dépôt ni dans le chat.
2. Autorise le jeton Cloudflare à gérer les Workers, les migrations D1 et les objets R2 du compte NovaCord. Le webhook Discord doit pouvoir publier dans le salon choisi. Le jeton Firebase doit pouvoir déployer les règles Firestore du projet `novacord-f3906`.
3. Configure dans Vercel les variables d’environnement de production utilisées par le build. Désactive le déploiement automatique de production déclenché par GitHub : le workflow doit être le seul à publier sur Vercel afin de respecter l’attente de 10 minutes.

Le workflow échoue avant l’annonce si un secret requis manque; une erreur d’autorisation ou de déploiement apparaîtra dans l’exécution GitHub Actions. Le site se recharge automatiquement après sa publication. L’installeur Windows est remplacé dans R2, mais NovaCord Desktop ne se met pas à jour automatiquement : il faut télécharger et relancer l’installeur.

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
4. Clique sur **Message** à côté d’un ami pour ouvrir le DM. Les nouveaux messages apparaissent automatiquement chez les deux personnes; les conversations affichent leurs 100 messages les plus récents et acceptent des messages texte de 2 000 caractères maximum. Les avatars et bios publiques sont synchronisés avec Firestore; clique sur l’avatar d’un ami dans le DM pour afficher son profil. L’envoi est limité à un message par seconde et cette limite est aussi appliquée par les règles Firestore. Les pièces jointes (PNG, JPG, GIF, WebP, PDF, documents Office, TXT et ZIP) sont téléversées dans le bucket R2 privé via le Worker, avec une limite de 10 Mo par fichier. Le bouton téléphone lance un appel privé : le destinataire doit l’accepter et chaque participant peut activer sa caméra ou partager son écran. Les comptes non amis peuvent aussi s’appeler depuis la recherche de personnes ou le profil d’un membre de serveur, sauf en cas de blocage. Les messages restent réservés aux amis.

Depuis la liste des membres d’un serveur, ouvre un profil puis clique sur **Ajouter en ami**. Si cette personne t’a déjà envoyé une demande, tu peux l’accepter directement sur son profil.

Dans **Paramètres → Activité de jeu**, choisis manuellement le jeu affiché sur ton profil et dans les widgets de tes amis, ou clique sur **Ne plus afficher de jeu**. Ce choix public est synchronisé avec ton compte et reste affiché jusqu’à modification : NovaCord ne détecte pas automatiquement le lancement ou l’arrêt des jeux. Les autres réglages de confidentialité locaux ne masquent pas encore cette activité.

## Serveur Rust du runner de bots

Le runner des bots NovaCord est également disponible dans une implémentation Rust sous `rust-server/`. Il conserve le contrat HTTP existant :

- `GET /health`
- `POST /api/bot-runner`

Après avoir installé Rust, lance le serveur :

```powershell
$env:BOT_RUNNER_SECRET="<secret>"
npm run server:rust
```

Le frontend React reste intact. Pour construire une version de production du serveur Rust :

```powershell
npm run server:rust:build
```

Les profils publiés dans Firestore ne contiennent pas l’adresse e-mail. Les règles Firestore autorisent seulement les participants à lire leurs demandes, leurs contacts, leurs appels et leurs messages; elles doivent être déployées pour que la fonctionnalité soit accessible. Les pièces jointes restent privées : leur téléchargement est autorisé par le Worker après vérification de l’amitié et de l’absence de blocage. Le bucket R2 `novacord` doit exister et rester privé; il est relié au Worker par le binding `ATTACHMENTS` de `wrangler.jsonc`. Les anciens contacts fictifs stockés uniquement dans le navigateur ne sont pas migrés. Les paramètres de confidentialité et notifications restent locaux; les filtres ne s’appliquent pas encore aux messages en ligne.

L’application affiche une erreur si Firestore n’est pas créé, si les règles ne sont pas déployées ou si l’accès au service est refusé.

Dans **Amis → Personnaliser**, chacun peut ajouter, retirer, déplacer et redimensionner ses widgets. Leur disposition est enregistrée par compte sur le Worker. Une offre Nitro active permet aussi de choisir la couleur et le style de chaque widget, avec deux couleurs pour le dégradé; ces choix sont masqués sans Nitro et redeviennent visibles lors d’une réactivation. Déploie le Worker et le site mis à jour pour activer ces fonctionnalités.

## Affichage et pseudonyme

Dans **Paramètres → Affichage**, règle le zoom de l’interface et du texte de 100 à 150 %. Le niveau choisi est enregistré par compte dans le navigateur courant. Dans **Personnaliser mon profil → Style du pseudonyme**, choisis un style classique, gras, italique ou gras italique; ce style est synchronisé dans le profil public Firestore.

Le site contrôle `/version.json` sans cache et demande aussi au service worker de rechercher ses mises à jour. Une nouvelle version s’applique automatiquement après 15 secondes sans interaction, lorsque l’onglet est visible et qu’aucun appel, brouillon ou réglage en cours n’est actif. En ligne, les ressources sont récupérées sur le réseau; le cache NovaCord sert de secours hors ligne. L’activation supprime uniquement les anciens caches NovaCord. En cas d’échec réseau, le contrôle recommence à l’intervalle suivant.

Dans **Personnaliser mon profil → Thème et bannière**, importe un GIF animé de 10 Mo maximum pour ta bannière. Il est stocké via le Worker et visible sur ton profil par les autres utilisateurs.

L’activité Spotify affichée sur les profils et les widgets est actualisée automatiquement environ toutes les 10 secondes lorsque l’onglet est visible, ainsi qu’au retour sur l’onglet.

Les nouvelles connexions Spotify sont temporairement indisponibles sur le site et indiquées comme étant en cours de développement. Les comptes déjà connectés peuvent toujours être déconnectés.

Pour connecter Spotify, configure les secrets `SPOTIFY_CLIENT_ID` et `SPOTIFY_CLIENT_SECRET` du Worker et déclare l’URL de retour `https://novacord-api.nexdeskai-support.workers.dev/api/oauth/spotify/callback` dans le tableau de bord Spotify. En mode développement, Spotify exige un abonnement Premium pour le propriétaire de l’application et limite l’accès aux comptes autorisés dans son tableau de bord (cinq utilisateurs pour les nouvelles applications ; certaines applications existantes bénéficient d’une exception). Un refus d’accès peut nécessiter l’ajout du compte Spotify à cette liste ; l’accès public exige une approbation Spotify en mode étendu.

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

Chaque salon vocal possède un code lié à son serveur et à son salon. Seuls les comptes Firebase authentifiés disposant de la permission vocale du serveur peuvent obtenir un jeton pour le rejoindre. Chaque participant dispose d’une zone affichant son profil et ses flux vidéo; le salon se réduit pendant la navigation sans couper la connexion. Les participants partagent leur identifiant Firebase avec les autres personnes connectées au salon afin d’afficher leur profil public. La caméra et le partage d’écran demandent l’autorisation du navigateur. Les sons intégrés et les fichiers audio personnalisés (5 Mo maximum) sont diffusés pendant l’appel; les fichiers personnalisés restent dans le navigateur qui les a ajoutés.

Dans **Paramètres → Personnaliser mon profil → Apparence en vocal**, chacun peut enregistrer un affichage classique avec bannière ou un carré avec sa photo de profil. Ce choix est visible par les autres participants des vocaux de serveur et des appels privés; la caméra et le partage d’écran restent disponibles.

## Paramètres de serveur

Les paramètres, membres et messages des salons textuels sont synchronisés entre les membres via D1. La liste des membres est regroupée par rôle; leurs profils affichent leurs rôles attribués. Un membre ayant la permission **Gérer les rôles** peut ouvrir un profil et utiliser **Ajouter un rôle**, ou attribuer les rôles dans **Paramètres du serveur → Membres**. Le Worker vérifie les permissions et empêche l’attribution de rôles plus puissants. Les actions de lecture et d’envoi dans les salons sont aussi vérifiées à partir du jeton Firebase, de l’appartenance au serveur et des permissions. Les rubriques de gestion couvrent le profil/tag, boosts Nitro, émojis texte, autocollants par URL HTTPS, sons intégrés, rôles, membres, invitations, vérification d’adresse e-mail, journal et bannissements. Les images et fichiers envoyés dans les salons textuels utilisent le bucket R2 privé `novacord`, avec une limite de 10 Mo par fichier; le Worker vérifie l’appartenance et les permissions avant chaque téléversement ou téléchargement. Les fichiers audio ajoutés pendant un appel restent locaux.

Le propriétaire ou un membre autorisé à gérer les catégories peut les supprimer depuis la liste des salons ou **Paramètres du serveur → Salons et catégories**. Après confirmation, les salons restent disponibles sans catégorie et conservent leurs permissions héritées. La liste des salons du serveur actif est actualisée environ toutes les trois secondes.

Pour activer les messages partagés et les pièces jointes, le bucket `novacord` doit être créé dans Cloudflare R2 et rester privé. Puis applique la migration D1, déploie le Worker et les règles Firestore, et redéploie le site :

```powershell
npm run worker:db:migrate
npm run worker:deploy
firebase deploy --only firestore:rules
```

Le site doit aussi avoir `VITE_API_BASE_URL` configurée vers ce Worker. À la première connexion après la mise à jour, les serveurs locaux existants sont transférés vers le compte qui les possédait dans ce navigateur; les autres membres les rejoignent avec un code créé dans **Paramètres du serveur → Invitations**. La limite de pièces jointes est de 10 Mo par fichier, y compris pour les offres Nitro.

Depuis la fenêtre de création, on peut rejoindre un serveur par invitation ou parcourir l’annuaire. Seul le propriétaire peut publier ou retirer son serveur dans **Paramètres du serveur → Général**; la publication permet de le rejoindre sans invitation et rend publics son nom, son icône, sa description et son nombre de membres.

Après le nom et l’icône, un assistant facultatif propose des salons, catégories et rôles à partir d’une description envoyée à Cloudflare Workers AI. Le plan est présenté avant création, les rôles proposés ne reçoivent aucune permission supplémentaire et l’étape peut être ignorée. La génération est limitée à 5 demandes par compte et 200 pour l’application par jour UTC; Workers AI est soumis aux quotas et à la tarification Cloudflare. Appliquer les migrations D1 avant de déployer le Worker avec la liaison `AI` configurée dans `wrangler.jsonc`.

## Bots NovaCord natifs et hébergement externe

Les bots natifs NovaCord ne sont pas des bots Discord et ne se connectent pas à Discord : leur fichier `novacord.js` ou `novacord.py` reçoit les événements NovaCord via l’API du Worker. Les projets sont exportables avec le code, un `Dockerfile`, un fichier Compose et un `.env.example` sans secret. L’export ne dépend pas de R2. Les projets Discord historiques restent distincts et continuent d’être exportables.

### Déployer manuellement (ZIP, Docker, VPS ou fournisseur externe)

1. Dans **Mes bots**, choisis l’hébergeur souhaité, enregistre le projet et clique sur **Exporter en ZIP**. La sélection sert à documenter le mode prévu; elle ne connecte pas une API Railway, Render, Fly.io ou VPS.
2. Crée un service Node.js/Python persistant ou un conteneur Docker chez le fournisseur. En local, décompresse le projet et lance `docker compose up -d --build`, ou installe Node.js 22, copie `.env.example` vers `.env`, puis exécute `npm install` et `npm start`. Pour Python 3.12, copie aussi `.env.example` vers `.env`, exécute `pip install -r requirements.txt`, puis `python novacord.py`.
3. Dans **Déployer mon bot** du panneau, génère le jeton NovaCord, copie-le tout de suite et ajoute-le comme secret `NOVACORD_BOT_TOKEN` dans le panneau de l’hébergeur. Configure aussi `NOVACORD_API_URL` (URL inscrite dans `.env.example`) et `PREFIX`. Ne colle pas le jeton dans le code, un dépôt public, les journaux ou l’archive.
4. Configure la commande de démarrage correspondant au langage. Le service doit pouvoir effectuer des requêtes HTTPS sortantes vers le Worker NovaCord.
5. Si un jeton déjà créé doit être déplacé ou n’est plus disponible, renouvelle-le dans NovaCord et remplace-le immédiatement dans les secrets du service : le renouvellement invalide l’ancien. NovaCord ne peut pas lire à nouveau la valeur enregistrée.

Le tableau de bord ne prétend pas démarrer un service externe : seuls l’export et les instructions sont fournis pour ces fournisseurs. Les statuts, journaux et mesures d’un hébergement externe ne sont affichés que lorsqu’une intégration réelle les retourne.

Les offres gratuites ne garantissent pas un processus continu : Render Free peut mettre en veille un service inactif et son disque n’est pas persistant; Railway Free repose sur un crédit d’usage limité; Fly.io peut entraîner une facturation. Vérifie les conditions et les limites courantes du fournisseur avant le déploiement. Vercel Functions et Cloudflare Workers hébergent le site et l’API, mais ne sont pas destinés à garder un processus de bot permanent.

### Déploiement Pterodactyl réellement connecté

Les boutons Démarrer/Arrêter/Redémarrer, la console et les statistiques ne sont activés que pour un bot sélectionné sur Pterodactyl et si le Worker peut joindre l’adaptateur HTTPS. Tant que l’adaptateur n’est pas configuré, le panneau indique l’échec; il ne simule pas un serveur en ligne.

Pour l’activer, il faut :

1. Un Pterodactyl Panel en HTTPS et Wings connecté à un nœud Docker avec allocations et stockage.
2. Un compte propriétaire dédié, une clé Application API avec permissions de provisionnement et une clé Client API pour les opérations de processus/fichiers.
3. Un egg Node.js et/ou Python correspondant au langage, une commande de démarrage et les variables `NOVACORD_BOT_TOKEN`, `NOVACORD_API_URL`, `PREFIX` (plus toute variable personnalisée).
4. Un bucket R2 privé et ses identifiants, requis par l’adaptateur pour la synchronisation aller-retour des fichiers Pterodactyl.
5. `HOSTING_PROVIDER_URL` et le même `HOSTING_PROVIDER_SECRET` dans le Worker et l’adaptateur.

Renseigne les variables documentées dans `pterodactyl-adapter/README.md` et `pterodactyl-adapter/.env.example`, puis déploie le Worker et l’adaptateur. R2 est facultatif pour les déploiements ZIP/Docker externes; il est requis pour la synchronisation bidirectionnelle Pterodactyl.

## Identité Discord des bots personnels

NovaCord crée automatiquement un identifiant interne aléatoire pour chaque projet. Les identifiants Discord et les tokens ne peuvent pas être générés au hasard : Discord les attribue à une application créée dans le [portail Discord Developer](https://discord.com/developers/applications). Colle le token du bot dans **Mes bots → Token du bot → Vérifier et enregistrer**; le Worker le valide auprès de Discord, chiffre son stockage et remplit automatiquement l’identifiant d’application ainsi que l’avatar quand Discord les fournit. Le token n’est jamais inclus dans un export.

**Inviter sur NovaCord / Discord** ouvre la page d’autorisation officielle Discord sans prétendre que l’invitation a déjà réussi. Sélectionne le serveur NovaCord, autorise l’ajout, puis relance l’invitation pour tout autre serveur souhaité. Discord demande une confirmation distincte par serveur.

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
