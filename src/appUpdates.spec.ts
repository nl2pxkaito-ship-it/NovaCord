import { afterEach, describe, expect, it, vi } from 'vitest'
import { fetchAppVersion, isAppUpdateSafe, startAppUpdateMonitor } from './appUpdates'

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

function createDocument(state: { busy: boolean; focused: boolean }) {
  return Object.assign(new EventTarget(), {
    visibilityState: 'visible',
    querySelector: vi.fn((selector: string) => (
      selector === '[data-update-busy="true"]' && state.busy ? {} : null
    )),
    activeElement: {
      matches: vi.fn(() => state.focused),
    },
  })
}

describe('automatic app updates', () => {
  it('reloads when a new version is available and the page is safe', async () => {
    vi.useFakeTimers()
    vi.stubGlobal('window', globalThis)
    vi.stubGlobal('document', createDocument({ busy: false, focused: false }))
    const fetchVersion = vi.fn().mockResolvedValueOnce('current').mockResolvedValue('new')
    const onPending = vi.fn()
    const reload = vi.fn()
    const stop = startAppUpdateMonitor({ currentVersion: 'current', fetchVersion, reload, onPending })

    await vi.advanceTimersByTimeAsync(0)
    expect(reload).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(60_000)
    expect(onPending).toHaveBeenCalledOnce()
    expect(reload).toHaveBeenCalledOnce()
    await vi.advanceTimersByTimeAsync(60_000)
    expect(reload).toHaveBeenCalledOnce()
    stop()
  })

  it('waits for active work and user input to finish before reloading', async () => {
    vi.useFakeTimers()
    vi.stubGlobal('window', globalThis)
    const state = { busy: true, focused: false }
    const mockDocument = createDocument(state)
    vi.stubGlobal('document', mockDocument)
    const reload = vi.fn()
    const stop = startAppUpdateMonitor({
      currentVersion: 'current',
      fetchVersion: vi.fn().mockResolvedValue('new'),
      reload,
      onPending: vi.fn(),
    })

    await vi.advanceTimersByTimeAsync(0)
    expect(reload).not.toHaveBeenCalled()
    state.busy = false
    mockDocument.dispatchEvent(new Event('keydown'))
    await vi.advanceTimersByTimeAsync(14_000)
    expect(reload).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(2_000)
    expect(reload).toHaveBeenCalledOnce()
    stop()
  })

  it('retries failed checks without treating them as a new version', async () => {
    vi.useFakeTimers()
    vi.stubGlobal('window', globalThis)
    vi.stubGlobal('document', createDocument({ busy: false, focused: false }))
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const fetchVersion = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValue('new')
    const reload = vi.fn()
    const stop = startAppUpdateMonitor({
      currentVersion: 'current', fetchVersion, reload, onPending: vi.fn(),
    })
    await vi.advanceTimersByTimeAsync(0)
    expect(reload).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(60_000)
    expect(reload).toHaveBeenCalledOnce()
    stop()
  })

  it('rejects invalid version responses', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({ version: '' }))))
    await expect(fetchAppVersion()).rejects.toThrow('La version du site est invalide.')
  })

  it('blocks automatic reload while the page is busy, focused, hidden, or recently used', () => {
    vi.useFakeTimers()
    const state = { busy: false, focused: false }
    const mockDocument = createDocument(state)
    Object.defineProperty(mockDocument, 'visibilityState', { value: 'visible', configurable: true })
    const idleSince = Date.now() - 16_000
    expect(isAppUpdateSafe(mockDocument as unknown as Document, idleSince)).toBe(true)

    state.busy = true
    expect(isAppUpdateSafe(mockDocument as unknown as Document, idleSince)).toBe(false)
    state.busy = false
    state.focused = true
    expect(isAppUpdateSafe(mockDocument as unknown as Document, idleSince)).toBe(false)
    state.focused = false
    expect(isAppUpdateSafe(mockDocument as unknown as Document, Date.now())).toBe(false)
    Object.defineProperty(mockDocument, 'visibilityState', { value: 'hidden', configurable: true })
    expect(isAppUpdateSafe(mockDocument as unknown as Document, idleSince)).toBe(false)
  })
})
