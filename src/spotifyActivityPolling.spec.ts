import { afterEach, describe, expect, it, vi } from 'vitest'
import { startSpotifyActivityPolling } from './spotifyActivityPolling'

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

function setupDocument() {
  const document = Object.assign(new EventTarget(), { visibilityState: 'visible' })
  vi.stubGlobal('document', document)
  vi.stubGlobal('window', globalThis)
  return document
}

describe('Spotify activity polling', () => {
  it('refreshes immediately, every 10 seconds, and on return to the tab', async () => {
    vi.useFakeTimers()
    const document = setupDocument()
    const refresh = vi.fn().mockResolvedValue(undefined)
    const stop = startSpotifyActivityPolling(refresh)
    await vi.advanceTimersByTimeAsync(0)
    expect(refresh).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(10_000)
    expect(refresh).toHaveBeenCalledTimes(2)
    document.visibilityState = 'hidden'
    document.dispatchEvent(new Event('visibilitychange'))
    await vi.advanceTimersByTimeAsync(30_000)
    expect(refresh).toHaveBeenCalledTimes(2)
    document.visibilityState = 'visible'
    document.dispatchEvent(new Event('visibilitychange'))
    await vi.advanceTimersByTimeAsync(0)
    expect(refresh).toHaveBeenCalledTimes(3)
    stop()
    await vi.advanceTimersByTimeAsync(20_000)
    expect(refresh).toHaveBeenCalledTimes(3)
  })

  it('does not overlap requests when the tab becomes visible during a refresh', async () => {
    vi.useFakeTimers()
    const document = setupDocument()
    let finish: () => void = () => {}
    const refresh = vi.fn()
      .mockImplementationOnce(() => new Promise<void>((resolve) => { finish = resolve }))
      .mockResolvedValue(undefined)
    const stop = startSpotifyActivityPolling(refresh)
    document.visibilityState = 'hidden'
    document.dispatchEvent(new Event('visibilitychange'))
    document.visibilityState = 'visible'
    document.dispatchEvent(new Event('visibilitychange'))
    expect(refresh).toHaveBeenCalledTimes(1)
    finish()
    await vi.advanceTimersByTimeAsync(0)
    expect(refresh).toHaveBeenCalledTimes(2)
    stop()
  })
})
