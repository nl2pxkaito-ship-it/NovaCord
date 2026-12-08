import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { PrivacyPage, TermsPage } from './LegalPages'

describe('public legal pages', () => {
  it('renders the privacy page with public data handling sections', () => {
    const markup = renderToStaticMarkup(createElement(PrivacyPage))
    expect(markup).toContain('Politique de confidentialité')
    expect(markup).toContain('Données collectées')
    expect(markup).toContain('30 jours')
  })

  it('renders the terms without a link to the removed legal notice', () => {
    const terms = renderToStaticMarkup(createElement(TermsPage))
    expect(terms).toContain('Conditions générales d’utilisation')
    expect(terms).toContain('Pédocriminalité')
    expect(terms).toContain('5 décembre 2026')
    expect(terms).not.toContain('href="/legal"')
  })
})
