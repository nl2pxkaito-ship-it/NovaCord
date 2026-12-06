import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { LegalNoticePage, PrivacyPage, TermsPage } from './LegalPages'

describe('public legal pages', () => {
  it('renders the privacy page with public data handling sections', () => {
    const markup = renderToStaticMarkup(createElement(PrivacyPage))
    expect(markup).toContain('Politique de confidentialité')
    expect(markup).toContain('Données collectées')
    expect(markup).toContain('30 jours')
  })

  it('renders the terms and legal notices', () => {
    const terms = renderToStaticMarkup(createElement(TermsPage))
    const legal = renderToStaticMarkup(createElement(LegalNoticePage))
    expect(terms).toContain('Conditions générales d’utilisation')
    expect(terms).toContain('Pédocriminalité')
    expect(legal).toContain('Mentions légales')
    expect(legal).toContain('À compléter')
  })
})
