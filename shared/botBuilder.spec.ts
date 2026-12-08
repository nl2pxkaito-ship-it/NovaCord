import { describe, expect, it } from 'vitest'
import {
  createNovaCordBotProject,
  createDiscordBotProject,
  diagnoseNovaCordBotProject,
  diagnoseDiscordBotProject,
  generateDiscordOAuthInviteUrl,
} from './botBuilder'

describe('Discord bot builder', () => {
  it('generates a runnable discord.js project for templates', () => {
    const files = createDiscordBotProject({
      name: 'Shield',
      templateId: 'moderation',
      prefix: '!',
      applicationId: '123456789012345678',
      guildId: '987654321098765432',
    })

    expect(files.map((file) => file.path)).toContain('src/index.js')
    expect(files.map((file) => file.path)).toContain('package.json')
    expect(files.find((file) => file.path === 'src/index.js')?.content).toContain("setName('ban')")
    expect(files.find((file) => file.path === '.env.example')?.content).toContain('PREFIX=!\nDATABASE_URL=')
    expect(files.find((file) => file.path === '.env.example')?.content).not.toContain('\\n')
  })
})

describe('NovaCord native bot builder', () => {
  it('creates a JavaScript project that listens to NovaCord events without Discord dependencies', () => {
    const files = createNovaCordBotProject({ name: 'Nova Helper', language: 'javascript', prefix: '!' })
    const source = files.find((file) => file.path === 'novacord.js')?.content ?? ''
    expect(source).toContain('/api/bot-runtime/poll')
    expect(source).toContain('/api/bot-runtime/reply')
    expect(source).toContain('NOVACORD_BOT_TOKEN')
    expect(source).toContain("import 'dotenv/config'")
    expect(source).not.toContain('discord.js')
    expect(files.find((file) => file.path === 'package.json')?.content).toContain('"dotenv": "^16.6.1"')
    expect(files.find((file) => file.path === 'package.json')?.content).toContain('"start": "node novacord.js"')
  })

  it('creates a Python entry point and diagnoses missing NovaCord files', () => {
    const files = createNovaCordBotProject({ name: 'Nova Helper', language: 'python', prefix: '+' })
    expect(files.map((file) => file.path)).toContain('novacord.py')
    expect(files.map((file) => file.path)).not.toContain('package.json')
    expect(files.find((file) => file.path === 'Dockerfile')?.content).toContain('"python", "novacord.py"')
    expect(files.find((file) => file.path === 'Dockerfile')?.content).toContain('pip install --no-cache-dir')
    expect(files.find((file) => file.path === 'requirements.txt')?.content).toContain('python-dotenv')
    expect(files.find((file) => file.path === 'novacord.py')?.content).toContain('load_dotenv()')
    expect(files.find((file) => file.path === 'compose.yaml')?.content).toContain('env_file:')
    expect(files.find((file) => file.path === '.env.example')?.content).toContain('NOVACORD_BOT_TOKEN=\n')
    const result = diagnoseNovaCordBotProject({
      language: 'python',
      prefix: '+',
      files: [{ path: '.env.example' }],
    })
    expect(result.ok).toBe(false)
    expect(result.issues.map((issue) => issue.code)).toContain('ENTRYPOINT')
  })
})

describe('Discord bot builder integrations', () => {
  it('generates a Discord OAuth2 bot invite URL', () => {
    const url = new URL(generateDiscordOAuthInviteUrl('123456789012345678')!)
    expect(url.searchParams.get('client_id')).toBe('123456789012345678')
    expect(url.searchParams.get('permissions')).toBe('0')
    expect(url.searchParams.has('guild_id')).toBe(false)
  })

  it('pins an invitation to the requested Discord guild', () => {
    const url = new URL(generateDiscordOAuthInviteUrl('123456789012345678', 0, '987654321098765432')!)
    expect(url.searchParams.get('guild_id')).toBe('987654321098765432')
    expect(url.searchParams.get('disable_guild_select')).toBe('true')
  })

  it('reports missing token and application id', () => {
    const result = diagnoseDiscordBotProject({
      applicationId: '',
      tokenConfigured: false,
      files: createDiscordBotProject({ name: 'Test', templateId: 'custom', prefix: '!' }),
      prefix: '!',
      guildId: '',
    })
    expect(result.ok).toBe(false)
    expect(result.issues.map((issue) => issue.code)).toContain('APPLICATION_ID')
    expect(result.issues.map((issue) => issue.code)).toContain('DISCORD_TOKEN')
  })
})
