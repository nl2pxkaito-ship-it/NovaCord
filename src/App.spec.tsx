import { afterEach, describe, expect, it, vi } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import App from './App'

describe('local account gate', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('shows sign-in and registration when no local session exists', () => {
    vi.stubGlobal('localStorage', { getItem: () => null })

    const markup = renderToStaticMarkup(createElement(App))

    expect(markup).toContain('Bienvenue')
    expect(markup).toContain('Connexion')
    expect(markup).toContain('Inscription')
  })
})
