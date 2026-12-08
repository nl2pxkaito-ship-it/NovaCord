# Agent d’activité desktop NovaCord

## Application recommandée

Télécharge l’installeur Windows depuis les paramètres **Activité de jeu** du site. L’application demande uniquement ton e-mail et ton mot de passe NovaCord, puis stocke la session sur cet ordinateur.

Cet agent léger fonctionne sur Windows, macOS et Linux. Il ne lit ni les fichiers, ni les fenêtres privées, ni les saisies clavier : il détecte uniquement le nom du processus actif toutes les 15 secondes.

## Installation

```powershell
cd desktop-agent
npm install
npm run login
npm run start
```

La commande `login` demande la clé API Firebase et les identifiants NovaCord, puis stocke uniquement un jeton de rafraîchissement dans `%USERPROFILE%\.novacord\desktop-agent.json` avec des permissions restreintes.

Dans les paramètres NovaCord **Activité de jeu**, active ensuite **Détection depuis l’agent desktop**.

L’agent peut aussi être configuré avec `NOVACORD_EMAIL`, `NOVACORD_PASSWORD`, `NOVACORD_FIREBASE_API_KEY` et `NOVACORD_API_URL`.
