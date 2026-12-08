# NovaCord Pterodactyl adapter

This service is the only component that talks to Pterodactyl and R2. NovaCord never receives Pterodactyl credentials. It is an optional integration: manual ZIP and Docker deployments on other providers do not require this adapter or R2. R2 is required here for bidirectional Pterodactyl file synchronization.

## Required environment

- `HOSTING_PROVIDER_SECRET`: same secret stored in the Cloudflare Worker as `HOSTING_PROVIDER_SECRET`.
- `PTERODACTYL_URL`: HTTPS panel URL.
- `PTERODACTYL_APPLICATION_API_KEY`: Application API key with server create, read and suspend permissions.
- `PTERODACTYL_CLIENT_API_KEY`: Client API key for the Pterodactyl owner account. Its server permissions must include power, resources, websocket, and file read/write/delete.
- `PTERODACTYL_USER_ID`, `PTERODACTYL_NEST_ID`, `PTERODACTYL_EGG_ID`: Pterodactyl IDs used to create Node.js servers.
- `PTERODACTYL_LOCATION_ID` or `PTERODACTYL_ALLOCATION_ID`: allocation selection.
- `PTERODACTYL_DOCKER_IMAGE`, `PTERODACTYL_STARTUP`: runtime image and start command.
- `PTERODACTYL_EGG_VARIABLES_JSON`: static egg environment variables.
- Native Python user bots also require `PTERODACTYL_PYTHON_NEST_ID` and `PTERODACTYL_PYTHON_EGG_ID`; optionally configure `PTERODACTYL_PYTHON_DOCKER_IMAGE`, `PTERODACTYL_PYTHON_STARTUP`, and `PTERODACTYL_PYTHON_EGG_VARIABLES_JSON`.
- `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`: private R2 credentials.

Create a Pterodactyl server with a dedicated owner account and resource limits. Keep application and client keys in the adapter environment only.

The Node.js and Python eggs must define `NOVACORD_BOT_TOKEN`, `NOVACORD_API_URL`, and `PREFIX` as startup environment variables. The example JSON includes those names; use an egg whose startup runs `npm start` for JavaScript and `python3 novacord.py` for Python. Add any custom secret keys users configure to the corresponding egg variables as well. Startup values are updated through the Pterodactyl Application API whenever a bot starts or restarts. Custom simultaneous file edits are preserved under the bot's `.nova-conflicts/` R2 prefix and logged by the adapter.

Start:

```powershell
cd pterodactyl-adapter
npm install
npm start
```

Deploy the adapter behind HTTPS and set `HOSTING_PROVIDER_URL` and `HOSTING_PROVIDER_SECRET` on the Cloudflare Worker.
