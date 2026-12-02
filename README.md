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

Les préférences de confidentialité, messagerie et notifications sont actuellement conservées dans le navigateur. Les filtres et blocages ne s’appliquent pas encore aux messages en ligne. L’application affiche une erreur si le service de statut du compte n’est pas déployé ou accessible.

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
