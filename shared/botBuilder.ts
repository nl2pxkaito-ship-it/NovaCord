export type BotTemplateId =
  | 'moderation'
  | 'tickets'
  | 'welcome'
  | 'music'
  | 'xp'
  | 'suggestions'
  | 'logs'
  | 'raid'
  | 'stats'
  | 'custom'

export type DiscordBotProjectFile = {
  path: string
  content: string
  contentType: string
}

export type DiscordBotTemplate = {
  id: BotTemplateId
  name: string
  description: string
  intents: string[]
  slashCommands: string[]
  prefixCommands: string[]
}

export const DISCORD_BOT_TEMPLATES: readonly DiscordBotTemplate[] = [
  { id: 'moderation', name: 'Modération', description: 'Ban, kick, aide et journalisation des sanctions.', intents: ['Guilds', 'GuildMembers', 'GuildMessages', 'MessageContent'], slashCommands: ['help', 'ban', 'kick'], prefixCommands: ['help', 'ban', 'kick'] },
  { id: 'tickets', name: 'Tickets', description: 'Création de tickets par slash command.', intents: ['Guilds', 'GuildMessages', 'MessageContent'], slashCommands: ['help', 'ticket', 'setup'], prefixCommands: ['help', 'ticket'] },
  { id: 'welcome', name: 'Bienvenue', description: 'Message de bienvenue et départ des membres.', intents: ['Guilds', 'GuildMembers'], slashCommands: ['help', 'setup'], prefixCommands: ['help'] },
  { id: 'music', name: 'Musique', description: 'Squelette conforme aux APIs de médias autorisées.', intents: ['Guilds', 'GuildVoiceStates'], slashCommands: ['help'], prefixCommands: ['help'] },
  { id: 'xp', name: 'Niveaux et XP', description: 'Système d’expérience et niveau.', intents: ['Guilds', 'GuildMembers', 'GuildMessages', 'MessageContent'], slashCommands: ['help', 'setup'], prefixCommands: ['help'] },
  { id: 'suggestions', name: 'Suggestions', description: 'Collecte et gestion des suggestions.', intents: ['Guilds', 'GuildMessages', 'MessageContent'], slashCommands: ['help', 'setup'], prefixCommands: ['help'] },
  { id: 'logs', name: 'Logs', description: 'Journal des événements Discord.', intents: ['Guilds', 'GuildMembers', 'GuildMessages', 'GuildModeration'], slashCommands: ['help', 'setup'], prefixCommands: ['help'] },
  { id: 'raid', name: 'Protection anti-raid', description: 'Détection des arrivées anormales.', intents: ['Guilds', 'GuildMembers', 'GuildMessages', 'MessageContent'], slashCommands: ['help', 'setup'], prefixCommands: ['help'] },
  { id: 'stats', name: 'Statistiques', description: 'Compteurs et événements serveur.', intents: ['Guilds', 'GuildMembers', 'GuildMessages'], slashCommands: ['help', 'setup'], prefixCommands: ['help'] },
  { id: 'custom', name: 'Projet personnalisé', description: 'Projet discord.js minimal entièrement modifiable.', intents: ['Guilds', 'GuildMessages', 'MessageContent'], slashCommands: ['help'], prefixCommands: ['help'] },
] as const

export function createDiscordBotProject(input: {
  name: string
  templateId: BotTemplateId
  prefix: string
  applicationId?: string
  guildId?: string
}): DiscordBotProjectFile[] {
  const name = input.name.trim().slice(0, 48) || 'NovaCord Bot'
  const prefix = input.prefix.trim().replace(/[^+!.$?/-]/g, '').slice(0, 12) || '!'
  const template = DISCORD_BOT_TEMPLATES.find((item) => item.id === input.templateId) ?? DISCORD_BOT_TEMPLATES[DISCORD_BOT_TEMPLATES.length - 1]
  const intents = template.intents
  const intentConstants = intents.map((intent) => `GatewayIntentBits.${intent}`).join(', ')
  const slashCommands = template.slashCommands.map((name) => name === 'ticket' ? "new SlashCommandBuilder().setName('ticket').setDescription('Créer un ticket').setDefaultMemberPermissions(PermissionFlagsBits.SendMessages)" : `new SlashCommandBuilder().setName('${name}').setDescription('${name === 'help' ? 'Afficher l’aide du bot' : `Commande ${name}`}')${name === 'ban' || name === 'kick' ? ".addUserOption(option => option.setName('utilisateur').setDescription('Utilisateur concerné').setRequired(true))" : ''}`).join(',\n  ')
  const source = `import 'dotenv/config'
import {
  Client,
  GatewayIntentBits,
  PermissionFlagsBits,
  REST,
  Routes,
  SlashCommandBuilder,
  Events,
  Partials,
} from 'discord.js'

const token = process.env.DISCORD_TOKEN
const clientId = process.env.CLIENT_ID || ${JSON.stringify(input.applicationId || '')}
const guildId = process.env.GUILD_ID || ${JSON.stringify(input.guildId || '')}
const prefix = process.env.PREFIX || ${JSON.stringify(prefix)}

if (!token) throw new Error('DISCORD_TOKEN est requis')
if (!clientId) throw new Error('CLIENT_ID est requis')

const client = new Client({
  intents: [${intentConstants}],
  partials: [Partials.Channel],
})

const commands = [
  ${slashCommands}
]

async function registerCommands() {
  const rest = new REST({ version: '10' }).setToken(token)
  const route = guildId
    ? Routes.applicationGuildCommands(clientId, guildId)
    : Routes.applicationCommands(clientId)
  await rest.put(route, { body: commands.map((command) => command.toJSON()) })
  console.log(guildId ? 'Commandes slash enregistrées dans le serveur.' : 'Commandes slash enregistrées globalement.')
}

client.once(Events.ClientReady, (readyClient) => {
  console.log(${JSON.stringify(`${name} connecté:`)} + ' ' + readyClient.user.tag)
})

client.on(Events.InteractionCreate, async (interaction) => {
  if (!interaction.isChatInputCommand()) return
  if (interaction.commandName === 'help') {
    await interaction.reply(${JSON.stringify(`Je suis ${name}. Commandes: `)} + commands.map((command) => '/' + command.name).join(', '))
  } else if (interaction.commandName === 'ban' || interaction.commandName === 'kick') {
    if (!interaction.memberPermissions?.has(PermissionFlagsBits.BanMembers) &&
        !interaction.memberPermissions?.has(PermissionFlagsBits.KickMembers)) {
      await interaction.reply({ content: 'Permission insuffisante.', ephemeral: true })
      return
    }
    const member = interaction.options.getMember('utilisateur')
    if (!member) {
      await interaction.reply({ content: 'Utilisateur introuvable.', ephemeral: true })
      return
    }
    try {
      await (interaction.commandName === 'ban' ? member.ban({ reason: 'Action demandée depuis NovaCord' }) : member.kick('Action demandée depuis NovaCord'))
      await interaction.reply(interaction.commandName === 'ban' ? 'Utilisateur banni.' : 'Utilisateur expulsé.')
    } catch (error) {
      await interaction.reply({ content: 'Action Discord refusée: ' + (error instanceof Error ? error.message : 'erreur inconnue'), ephemeral: true })
    }
  } else {
    await interaction.reply('Cette commande est prête à être personnalisée.')
  }
})

client.on(Events.MessageCreate, async (message) => {
  if (message.author.bot || !message.content.startsWith(prefix)) return
  const args = message.content.slice(prefix.length).trim().split(/\\s+/)
  const command = args.shift()?.toLowerCase()
  if (command === 'help') await message.reply('Préfixe actuel: ' + prefix)
  if ((command === 'ban' || command === 'kick') && !message.member?.permissions.has(PermissionFlagsBits.BanMembers)) {
    await message.reply('Permission insuffisante.')
  }
})

await registerCommands()
await client.login(token)
`

  const packageJson = {
    name: name.toLowerCase().replace(/[^a-z0-9-]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '') || 'novacord-bot',
    version: '1.0.0',
    private: true,
    type: 'module',
    scripts: {
      start: 'node src/index.js',
      dev: 'node --watch src/index.js',
    },
    dependencies: {
      'discord.js': '^14.25.1',
      dotenv: '^16.6.1',
    },
  }

  return [
    { path: 'src/index.js', content: source, contentType: 'text/javascript' },
    { path: 'package.json', content: JSON.stringify(packageJson, null, 2), contentType: 'application/json' },
    { path: '.env.example', content: 'DISCORD_TOKEN=\nCLIENT_ID=\nGUILD_ID=\nPREFIX=!\nDATABASE_URL=\n', contentType: 'text/plain' },
    { path: 'Dockerfile', content: `FROM node:22-alpine\nWORKDIR /app\nCOPY package*.json ./\nRUN npm install --omit=dev\nCOPY . .\nENV NODE_ENV=production\nCMD ["npm", "start"]\n`, contentType: 'text/plain' },
    { path: 'docker-compose.yml', content: `services:\n  bot:\n    build: .\n    restart: unless-stopped\n    env_file:\n      - .env\n`, contentType: 'text/yaml' },
    { path: 'README.md', content: `# ${name}\n\nProjet Discord.js indépendant généré par NovaCord.\n\n## Démarrage\n\n1. Copier \`.env.example\` vers \`.env\`.\n2. Renseigner \`DISCORD_TOKEN\`, \`CLIENT_ID\` et éventuellement \`GUILD_ID\`.\n3. Installer les dépendances avec \`npm install\`.\n4. Démarrer avec \`npm start\`.\n\nCe projet peut être utilisé sur Pterodactyl, VPS, Docker, Railway, Render ou un hébergement local.\n`, contentType: 'text/markdown' },
  ]
}

export type NovaCordBotLanguage = 'javascript' | 'python'

export type NovaCordBotProjectFile = {
  path: string
  content: string
  contentType: string
}

export function createNovaCordBotProject(input: {
  name: string
  language: NovaCordBotLanguage
  prefix: string
}): NovaCordBotProjectFile[] {
  const name = input.name.trim().slice(0, 48) || 'NovaCord Bot'
  const prefix = input.prefix.trim().slice(0, 12) || '!'
  const apiUrl = 'https://novacord-api.nexdeskai-support.workers.dev'
  const javascript = `import 'dotenv/config'
import { setTimeout as sleep } from 'node:timers/promises'

const apiUrl = (process.env.NOVACORD_API_URL || ${JSON.stringify(apiUrl)}).replace(/\\/+$/, '')
const token = process.env.NOVACORD_BOT_TOKEN
const prefix = process.env.PREFIX || ${JSON.stringify(prefix)}
if (!token) throw new Error('NOVACORD_BOT_TOKEN is required; activate this bot from NovaCord to provision it.')

const commands = new Map()
export function command(name, handler) {
  commands.set(name.toLowerCase(), handler)
}

async function reply(event, content) {
  const response = await fetch(apiUrl + '/api/bot-runtime/reply', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify({ eventId: event.id, content: String(content).slice(0, 2000) }),
    signal: AbortSignal.timeout(15000),
  })
  if (!response.ok) throw new Error('NovaCord reply failed: HTTP ' + response.status)
}

async function acknowledge(event) {
  const response = await fetch(apiUrl + '/api/bot-runtime/ack', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify({ eventId: event.id }),
    signal: AbortSignal.timeout(15000),
  })
  if (!response.ok) throw new Error('NovaCord event acknowledgement failed: HTTP ' + response.status)
}

command('help', async ({ reply: respond }) => {
  await respond('Commandes disponibles : ' + [...commands.keys()].map((name) => prefix + name).join(', '))
})
command('ping', async ({ reply: respond }) => respond('Pong !'))

function parseCommand(text) {
  const value = text.trim()
  const body = value.startsWith('/') ? value.slice(1) : value.startsWith(prefix) ? value.slice(prefix.length) : ''
  if (!body) return null
  const [name, ...args] = body.trim().split(/\\s+/)
  return name ? { name: name.toLowerCase(), args } : null
}

async function run() {
  console.log(${JSON.stringify(`${name} prêt pour les événements NovaCord.`)})
  while (true) {
    try {
      const response = await fetch(apiUrl + '/api/bot-runtime/poll', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
        body: '{}',
        signal: AbortSignal.timeout(20000),
      })
      if (!response.ok) throw new Error('NovaCord event poll failed: HTTP ' + response.status)
      const data = await response.json()
      for (const event of Array.isArray(data.events) ? data.events : []) {
        const parsed = event.type === 'message' ? parseCommand(event.text || '') : null
        const handler = parsed && commands.get(parsed.name)
        if (!handler) {
          await acknowledge(event)
          continue
        }
        try {
          await handler({
            event,
            args: parsed.args,
            reply: (content) => reply(event, content),
          })
        } catch (error) {
          console.error('NovaCord command failed:', error instanceof Error ? error.message : 'unknown error')
        } finally {
          try { await acknowledge(event) } catch (error) {
            console.error('NovaCord event acknowledgement failed:', error instanceof Error ? error.message : 'unknown error')
          }
        }
      }
    } catch (error) {
      console.error('NovaCord connection failed:', error instanceof Error ? error.message : 'unknown error')
      await sleep(2000)
    }
  }
}

await run()
`
  const python = `import json
import os
import time
import urllib.error
import urllib.request
from dotenv import load_dotenv

load_dotenv()
API_URL = os.environ.get("NOVACORD_API_URL", ${JSON.stringify(apiUrl)}).rstrip("/")
TOKEN = os.environ.get("NOVACORD_BOT_TOKEN", "")
PREFIX = os.environ.get("PREFIX", ${JSON.stringify(prefix)})
if not TOKEN:
    raise RuntimeError("NOVACORD_BOT_TOKEN is required; activate this bot from NovaCord to provision it.")

commands = {}

def command(name):
    def register(handler):
        commands[name.lower()] = handler
        return handler
    return register

def request(path, payload):
    data = json.dumps(payload).encode("utf-8")
    req = urllib.request.Request(
        API_URL + path,
        data=data,
        headers={"Authorization": "Bearer " + TOKEN, "Content-Type": "application/json"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=20) as response:
        return json.loads(response.read().decode("utf-8"))

def reply(event, content):
    request("/api/bot-runtime/reply", {"eventId": event["id"], "content": str(content)[:2000]})

def acknowledge(event):
    request("/api/bot-runtime/ack", {"eventId": event["id"]})

@command("help")
def help_command(context):
    reply(context["event"], "Commandes disponibles : " + ", ".join(PREFIX + name for name in commands))

@command("ping")
def ping_command(context):
    reply(context["event"], "Pong !")

def parse_command(text):
    value = text.strip()
    body = value[1:] if value.startswith("/") else value[len(PREFIX):] if value.startswith(PREFIX) else ""
    parts = body.split()
    return (parts[0].lower(), parts[1:]) if parts else None

def main():
    print(${JSON.stringify(`${name} prêt pour les événements NovaCord.`)})
    while True:
        try:
            data = request("/api/bot-runtime/poll", {})
            for event in data.get("events", []):
                parsed = parse_command(event.get("text", "")) if event.get("type") == "message" else None
                handler = commands.get(parsed[0]) if parsed else None
                try:
                    if handler:
                        handler({"event": event, "args": parsed[1], "reply": lambda text: reply(event, text)})
                finally:
                    acknowledge(event)
        except (urllib.error.URLError, TimeoutError, ValueError) as error:
            print("NovaCord connection failed:", type(error).__name__)
            time.sleep(2)
        except Exception as error:
            print("NovaCord command failed:", type(error).__name__)

if __name__ == "__main__":
    main()
`
  const entrypoint = input.language === 'python' ? 'novacord.py' : 'novacord.js'
  const files: NovaCordBotProjectFile[] = [
    {
      path: entrypoint,
      content: input.language === 'python' ? python : javascript,
      contentType: input.language === 'python' ? 'text/x-python' : 'text/javascript',
    },
    {
      path: '.env.example',
      content: `NOVACORD_API_URL=${apiUrl}\nNOVACORD_BOT_TOKEN=\nPREFIX=${prefix}\n`,
      contentType: 'text/plain',
    },
    {
      path: 'README.md',
      content: `# ${name}\n\nBot natif NovaCord : il ne se connecte pas à Discord. Le fichier \`${entrypoint}\` reçoit les commandes de la communauté NovaCord et peut être étendu pour d’autres intégrations.\n\n## Démarrage local\n\n1. Copie \`.env.example\` vers \`.env\`.\n2. Renseigne \`NOVACORD_API_URL\`, \`NOVACORD_BOT_TOKEN\` et \`PREFIX\` dans \`.env\` ou dans les variables d’environnement du fournisseur.\n3. Pour JavaScript, installe les dépendances avec \`npm install\`; pour Python, avec \`pip install -r requirements.txt\`.\n4. Démarre avec \`npm start\` ou \`python novacord.py\`.\n5. Personnalise les handlers dans \`${entrypoint}\`.\n\n## Hébergement\n\nLe projet inclut un \`Dockerfile\` et un \`compose.yaml\` compatibles avec les plateformes qui exécutent des conteneurs. Il peut aussi être lancé depuis un service Node.js ou Python avec les mêmes variables d’environnement. NovaCord ne prétend pas déployer sur un fournisseur externe tant qu’aucune connexion API réelle n’est configurée.\n\nLe token d’accès NovaCord est fourni séparément depuis le Bot Builder; il n’est jamais inclus dans l’archive.\n`,
      contentType: 'text/markdown',
    },
    {
      path: 'novacord.project.json',
      content: JSON.stringify({ platform: 'novacord', language: input.language, entrypoint, container: true }, null, 2),
      contentType: 'application/json',
    },
    {
      path: '.dockerignore',
      content: '.env\n.git\nnode_modules\n__pycache__\n*.pyc\n',
      contentType: 'text/plain',
    },
    {
      path: 'compose.yaml',
      content: `services:\n  bot:\n    build: .\n    restart: unless-stopped\n    env_file:\n      - .env\n`,
      contentType: 'text/yaml',
    },
  ]
  if (input.language === 'javascript') {
    files.push({
      path: 'package.json',
      content: JSON.stringify({
        name: name.toLowerCase().replace(/[^a-z0-9-]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '') || 'novacord-bot',
        version: '1.0.0',
        private: true,
        type: 'module',
        scripts: { start: 'node novacord.js' },
        dependencies: { dotenv: '^16.6.1' },
      }, null, 2),
      contentType: 'application/json',
    })
    files.push({
      path: 'Dockerfile',
      content: 'FROM node:22-alpine\nWORKDIR /app\nCOPY package.json ./\nRUN npm install --omit=dev\nCOPY . .\nCMD ["npm", "start"]\n',
      contentType: 'text/plain',
    })
  } else {
    files.push({
      path: 'Dockerfile',
      content: 'FROM python:3.12-slim\nWORKDIR /app\nCOPY requirements.txt ./\nRUN pip install --no-cache-dir -r requirements.txt\nCOPY novacord.py ./\nCMD ["python", "novacord.py"]\n',
      contentType: 'text/plain',
    })
    files.push({
      path: 'requirements.txt',
      content: 'python-dotenv>=1.0,<2\n',
      contentType: 'text/plain',
    })
  }
  return files
}

export function diagnoseNovaCordBotProject(input: {
  language: NovaCordBotLanguage
  prefix: string
  files: readonly Pick<NovaCordBotProjectFile, 'path'>[]
}): BotDiagnosticResult {
  const issues: BotDiagnosticResult['issues'] = []
  const paths = new Set(input.files.map((file) => file.path))
  const entrypoint = input.language === 'python' ? 'novacord.py' : 'novacord.js'
  if (!paths.has(entrypoint)) {
    issues.push({ severity: 'error', code: 'ENTRYPOINT', message: `${entrypoint} est absent.`, solution: `Ajoute le fichier ${entrypoint} au projet.` })
  }
  if (input.language === 'javascript' && !paths.has('package.json')) {
    issues.push({ severity: 'error', code: 'PACKAGE', message: 'package.json est absent.', solution: 'Ajoute package.json avec un script start pour Node.js.' })
  }
  if (!paths.has('.env.example')) {
    issues.push({ severity: 'warning', code: 'ENV_EXAMPLE', message: '.env.example est absent.', solution: 'Ajoute les variables NovaCord nécessaires sans y inclure de secret.' })
  }
  if (!input.prefix.trim()) {
    issues.push({ severity: 'warning', code: 'PREFIX', message: 'Aucun préfixe configuré.', solution: 'Choisis un préfixe comme ! ou +.' })
  }
  return { ok: issues.every((issue) => issue.severity !== 'error'), issues }
}

export function generateDiscordOAuthInviteUrl(
  applicationId: string,
  permissions: number = 0,
  guildId = '',
): string | null {
  if (!/^\d{5,20}$/.test(applicationId)) return null
  if (guildId && !/^\d{5,20}$/.test(guildId)) return null
  const url = new URL('https://discord.com/oauth2/authorize')
  url.searchParams.set('client_id', applicationId)
  url.searchParams.set('scope', 'bot applications.commands')
  url.searchParams.set('permissions', String(permissions))
  if (guildId) {
    url.searchParams.set('guild_id', guildId)
    url.searchParams.set('disable_guild_select', 'true')
  }
  return url.toString()
}

export type BotDiagnosticResult = {
  ok: boolean
  issues: Array<{ severity: 'error' | 'warning'; code: string; message: string; solution: string }>
}

export function diagnoseDiscordBotProject(input: {
  applicationId: string
  tokenConfigured: boolean
  files: readonly DiscordBotProjectFile[]
  prefix: string
  guildId: string
}): BotDiagnosticResult {
  const issues: BotDiagnosticResult['issues'] = []
  if (!/^\d{5,20}$/.test(input.applicationId)) {
    issues.push({ severity: 'error', code: 'APPLICATION_ID', message: 'Identifiant d’application Discord invalide.', solution: 'Copie l’identifiant depuis le portail Discord Developer.' })
  }
  if (!input.tokenConfigured) {
    issues.push({ severity: 'error', code: 'DISCORD_TOKEN', message: 'Le token Discord n’est pas configuré.', solution: 'Ajoute DISCORD_TOKEN dans les variables secrètes du bot.' })
  }
  if (!input.prefix.trim()) {
    issues.push({ severity: 'warning', code: 'PREFIX', message: 'Aucun préfixe configuré.', solution: 'Choisis un préfixe comme ! ou +.' })
  }
  const paths = new Set(input.files.map((file) => file.path))
  if (!paths.has('src/index.js') && !paths.has('index.js')) {
    issues.push({ severity: 'error', code: 'ENTRYPOINT', message: 'Point d’entrée introuvable.', solution: 'Ajoute src/index.js ou index.js au projet.' })
  }
  if (!paths.has('package.json')) {
    issues.push({ severity: 'error', code: 'PACKAGE', message: 'package.json est absent.', solution: 'Ajoute un package.json avec discord.js et un script start.' })
  }
  if (!paths.has('.env.example')) {
    issues.push({ severity: 'warning', code: 'ENV_EXAMPLE', message: '.env.example est absent.', solution: 'Ajoute un modèle d’environnement sans valeurs secrètes.' })
  }
  if (input.guildId && !/^\d{5,20}$/.test(input.guildId)) {
    issues.push({ severity: 'warning', code: 'GUILD_ID', message: 'GUILD_ID semble invalide.', solution: 'Utilise l’identifiant numérique du serveur Discord.' })
  }
  return { ok: issues.every((issue) => issue.severity !== 'error'), issues }
}
