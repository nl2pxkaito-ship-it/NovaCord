import { describe, expect, it } from 'vitest'
import { parseBotHostingResponse } from './botHostingProvider'

describe('parseBotHostingResponse', () => {
  it('accepts a provider-confirmed process state and measurements', () => {
    expect(parseBotHostingResponse({
      ok: true,
      status: 'running',
      health: 'healthy',
      processId: 'server-123',
      uptimeSeconds: 30,
      cpuUsagePct: 12.5,
      memoryUsageMb: 64,
      measuredAt: '2026-12-07T10:00:00.000Z',
    })).toEqual({
      ok: true,
      snapshot: {
        status: 'running',
        health: 'healthy',
        processId: 'server-123',
        uptimeSeconds: 30,
        cpuUsagePct: 12.5,
        memoryUsageMb: 64,
        measuredAt: '2026-12-07T10:00:00.000Z',
      },
    })
  })

  it('rejects acknowledgements without a real process state', () => {
    expect(parseBotHostingResponse({ ok: true, processId: 'server-123' })).toEqual({
      ok: false,
      error: 'Le fournisseur n’a pas confirmé l’état réel du processus.',
    })
  })

  it('rejects malformed or out-of-range resource measurements', () => {
    expect(parseBotHostingResponse({ ok: true, status: 'running', cpuUsagePct: 101 })).toEqual({
      ok: false,
      error: 'Le fournisseur a retourné une mesure CPU invalide.',
    })
  })

  it('accepts real Pterodactyl console lines', () => {
    expect(parseBotHostingResponse({
      ok: true,
      status: 'running',
      consoleLines: ['[NovaCord] Bot started', 'Listening on port 3000'],
    })).toEqual({
      ok: true,
      snapshot: {
        status: 'running',
        health: 'unknown',
        consoleLines: ['[NovaCord] Bot started', 'Listening on port 3000'],
      },
    })
  })
})
