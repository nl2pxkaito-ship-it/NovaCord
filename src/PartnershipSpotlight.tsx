import { useCallback, useEffect, useState, type ChangeEvent, type FormEvent } from 'react'
import { ExternalLink, Eye, Globe2, Handshake, LoaderCircle, MessageCircle, Pencil, Plus, Trash2, Upload, X } from 'lucide-react'
import './PartnershipSpotlight.css'
import {
  deleteFirebasePartnership,
  fetchFeaturedPartnership,
  fetchFirebasePartnerships,
  saveFirebasePartnership,
  uploadFirebasePartnershipAsset,
  type FeaturedPartnership,
  type PartnershipAsset,
  type PartnershipInput,
  type PartnershipRecord,
} from './firebaseAuth'

type PartnershipDraft = PartnershipInput & Pick<PartnershipRecord, 'logoUrl' | 'bannerUrl' | 'presentationUrl'> & {
  logoFile: File | null
  bannerFile: File | null
  presentationFile: File | null
  logoPreviewUrl: string
  bannerPreviewUrl: string
  presentationPreviewUrl: string
}

function assetPreview(draft: PartnershipDraft, asset: PartnershipAsset): string {
  if (asset === 'logo' && draft.logoPreviewUrl) return draft.logoPreviewUrl
  if (asset === 'banner' && draft.bannerPreviewUrl) return draft.bannerPreviewUrl
  if (asset === 'presentation' && draft.presentationPreviewUrl) return draft.presentationPreviewUrl
  if (asset === 'logo') return draft.logoUrl
  if (asset === 'banner') return draft.bannerUrl
  return draft.presentationUrl
}

function usePreviewCleanup(draft: PartnershipDraft | null) {
  useEffect(() => {
    const urls = [
      draft?.logoPreviewUrl,
      draft?.bannerPreviewUrl,
      draft?.presentationPreviewUrl,
    ].filter((url): url is string => Boolean(url))
    return () => urls.forEach((url) => URL.revokeObjectURL(url))
  }, [draft?.logoPreviewUrl, draft?.bannerPreviewUrl, draft?.presentationPreviewUrl])
}

function fileFromInput(event: ChangeEvent<HTMLInputElement>): File | null {
  const file = event.currentTarget.files?.[0] ?? null
  event.currentTarget.value = ''
  return file
}

export default function PartnershipSpotlight({ isAdmin }: { isAdmin: boolean }) {
  const [featured, setFeatured] = useState<FeaturedPartnership | null>(null)
  const [featuredLoading, setFeaturedLoading] = useState(true)
  const [featuredError, setFeaturedError] = useState('')
  const [adminOpen, setAdminOpen] = useState(false)
  const [partnerships, setPartnerships] = useState<PartnershipRecord[]>([])
  const [adminLoading, setAdminLoading] = useState(false)
  const [adminSaving, setAdminSaving] = useState(false)
  const [adminError, setAdminError] = useState('')
  const [adminNotice, setAdminNotice] = useState('')
  const [draft, setDraft] = useState<PartnershipDraft | null>(null)
  usePreviewCleanup(draft)

  const refreshFeatured = useCallback(async () => {
    try {
      const current = await fetchFeaturedPartnership()
      setFeatured(current)
      setFeaturedError('')
      return current
    } catch (error) {
      console.error('Impossible de charger le partenariat à la une.', error)
      setFeaturedError(error instanceof Error ? error.message : 'Impossible de charger le partenariat à la une.')
      return null
    } finally {
      setFeaturedLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    let timer = 0
    const refresh = async () => {
      const current = await refreshFeatured()
      if (!active) return
      const untilExpiry = current ? Date.parse(current.expiresAt) - Date.now() : 60_000
      timer = window.setTimeout(refresh, Math.max(250, Math.min(60_000, untilExpiry)))
    }
    void refresh()
    return () => {
      active = false
      window.clearTimeout(timer)
    }
  }, [refreshFeatured])

  const loadPartnerships = async () => {
    setAdminLoading(true)
    setAdminError('')
    try {
      setPartnerships(await fetchFirebasePartnerships())
    } catch (error) {
      console.error('Impossible de charger les partenariats.', error)
      setAdminError(error instanceof Error ? error.message : 'Impossible de charger les partenariats.')
    } finally {
      setAdminLoading(false)
    }
  }

  const openAdmin = () => {
    setAdminOpen(true)
    setAdminError('')
    setAdminNotice('')
    void loadPartnerships()
  }

  const createDraft = () => {
    setAdminError('')
    setAdminNotice('')
    setDraft({
      id: crypto.randomUUID(),
      name: '',
      description: '',
      websiteUrl: '',
      discordInviteUrl: null,
      enabled: false,
      logoUrl: '',
      bannerUrl: '',
      presentationUrl: '',
      logoFile: null,
      bannerFile: null,
      presentationFile: null,
      logoPreviewUrl: '',
      bannerPreviewUrl: '',
      presentationPreviewUrl: '',
    })
  }

  const editDraft = (partnership: PartnershipRecord) => {
    setAdminError('')
    setAdminNotice('')
    setDraft({
      ...partnership,
      logoFile: null,
      bannerFile: null,
      presentationFile: null,
      logoPreviewUrl: '',
      bannerPreviewUrl: '',
      presentationPreviewUrl: '',
    })
  }

  const chooseAsset = (asset: PartnershipAsset, file: File | null) => {
    if (!draft) return
    const previewUrl = file ? URL.createObjectURL(file) : ''
    setDraft((current) => current ? {
      ...current,
      ...(asset === 'logo' ? { logoFile: file, logoPreviewUrl: previewUrl } : {}),
      ...(asset === 'banner' ? { bannerFile: file, bannerPreviewUrl: previewUrl } : {}),
      ...(asset === 'presentation' ? { presentationFile: file, presentationPreviewUrl: previewUrl } : {}),
    } : current)
  }

  const saveDraft = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!draft || adminSaving) return
    setAdminSaving(true)
    setAdminError('')
    setAdminNotice('')
    try {
      const existing = partnerships.find((item) => item.id === draft.id)
      const input: PartnershipInput = {
        id: draft.id,
        name: draft.name,
        description: draft.description,
        websiteUrl: draft.websiteUrl,
        discordInviteUrl: draft.discordInviteUrl,
        enabled: existing?.enabled ?? false,
      }
      await saveFirebasePartnership(input)
      const uploads: Promise<unknown>[] = []
      if (draft.logoFile) uploads.push(uploadFirebasePartnershipAsset(draft.id, 'logo', draft.logoFile))
      if (draft.bannerFile) uploads.push(uploadFirebasePartnershipAsset(draft.id, 'banner', draft.bannerFile))
      if (draft.presentationFile) uploads.push(uploadFirebasePartnershipAsset(draft.id, 'presentation', draft.presentationFile))
      await Promise.all(uploads)
      const saved = await saveFirebasePartnership({ ...input, enabled: draft.enabled })
      await loadPartnerships()
      await refreshFeatured()
      setDraft({
        ...saved,
        discordInviteUrl: saved.discordInviteUrl,
        logoFile: null,
        bannerFile: null,
        presentationFile: null,
        logoPreviewUrl: '',
        bannerPreviewUrl: '',
        presentationPreviewUrl: '',
      })
      setAdminNotice(saved.enabled ? 'Partenariat publié.' : 'Partenariat enregistré.')
    } catch (error) {
      console.error('Impossible d’enregistrer le partenariat.', error)
      setAdminError(error instanceof Error ? error.message : 'Impossible d’enregistrer le partenariat.')
    } finally {
      setAdminSaving(false)
    }
  }

  const setPartnershipEnabled = async (partnership: PartnershipRecord, enabled: boolean) => {
    setAdminSaving(true)
    setAdminError('')
    setAdminNotice('')
    try {
      await saveFirebasePartnership({
        id: partnership.id,
        name: partnership.name,
        description: partnership.description,
        websiteUrl: partnership.websiteUrl,
        discordInviteUrl: partnership.discordInviteUrl,
        enabled,
      })
      await loadPartnerships()
      await refreshFeatured()
    } catch (error) {
      console.error('Impossible de modifier la visibilité du partenariat.', error)
      setAdminError(error instanceof Error ? error.message : 'Impossible de modifier la visibilité du partenariat.')
    } finally {
      setAdminSaving(false)
    }
  }

  const removePartnership = async (partnership: PartnershipRecord) => {
    if (!window.confirm(`Supprimer le partenariat « ${partnership.name} » ?`)) return
    setAdminSaving(true)
    setAdminError('')
    setAdminNotice('')
    try {
      await deleteFirebasePartnership(partnership.id)
      if (draft?.id === partnership.id) setDraft(null)
      await loadPartnerships()
      await refreshFeatured()
      setAdminNotice('Partenariat supprimé.')
    } catch (error) {
      console.error('Impossible de supprimer le partenariat.', error)
      setAdminError(error instanceof Error ? error.message : 'Impossible de supprimer le partenariat.')
    } finally {
      setAdminSaving(false)
    }
  }

  const updateText = (field: 'name' | 'description' | 'websiteUrl' | 'discordInviteUrl', value: string) => {
    setDraft((current) => current ? {
      ...current,
      [field]: field === 'discordInviteUrl' ? value || null : value,
    } : current)
  }

  return (
    <>
      <section className="partnership-spotlight" aria-labelledby="partnership-spotlight-title">
        <div className="partnership-spotlight-heading">
          <div className="partnership-spotlight-label"><Handshake size={15} /><span>À LA UNE · PARTENARIATS NOVACORD</span></div>
          {isAdmin && <button type="button" className="partnership-manage-trigger" onClick={openAdmin}><Pencil size={13} /> Gérer</button>}
        </div>
        {featuredLoading ? (
          <div className="partnership-spotlight-loading" role="status">Chargement des collaborations…</div>
        ) : featuredError ? (
          <div className="partnership-spotlight-empty" role="alert">
            <p>{featuredError}</p>
            <button type="button" onClick={() => void refreshFeatured()}>Réessayer</button>
          </div>
        ) : featured ? (
          <article className="partnership-featured-card" key={`${featured.id}-${featured.startedAt}`}>
            <div className="partnership-featured-banner" style={{ backgroundImage: `linear-gradient(90deg,rgba(8,8,15,.88),rgba(8,8,15,.2)),url("${featured.bannerUrl}")` }}>
              <span className="partnership-featured-chip"><Handshake size={12} /> Collaboration à la une</span>
            </div>
            <div className="partnership-featured-body">
              <div className="partnership-featured-identity">
                <img className="partnership-featured-logo" src={featured.logoUrl} alt={`Logo de ${featured.name}`} />
                <div><h2 id="partnership-spotlight-title">{featured.name}</h2><p>{featured.description}</p></div>
              </div>
              <img className="partnership-featured-presentation" src={featured.presentationUrl} alt={`Présentation de ${featured.name}`} />
              <div className="partnership-featured-actions">
                <a className="partnership-visit-button" href={featured.websiteUrl} target="_blank" rel="noopener noreferrer">
                  Visiter le site <ExternalLink size={14} />
                </a>
                {featured.discordInviteUrl && (
                  <a className="partnership-discord-button" href={featured.discordInviteUrl} target="_blank" rel="noopener noreferrer">
                    Rejoindre le Discord <MessageCircle size={14} />
                  </a>
                )}
              </div>
            </div>
          </article>
        ) : (
          <div className="partnership-spotlight-empty">
            <span><Globe2 size={22} /></span>
            <div><h2 id="partnership-spotlight-title">Les collaborations NovaCord</h2><p>Aucun partenariat n’est à la une pour le moment. Revenez bientôt découvrir nos communautés partenaires.</p></div>
            {isAdmin && <button type="button" onClick={openAdmin}><Plus size={14} /> Ajouter un partenariat</button>}
          </div>
        )}
      </section>

      {adminOpen && (
        <div className="partnership-admin-backdrop" onMouseDown={(event) => {
          if (event.target === event.currentTarget && !adminSaving) {
            setAdminOpen(false)
            setDraft(null)
          }
        }}>
          <section className="partnership-admin-dialog" role="dialog" aria-modal="true" aria-labelledby="partnership-admin-title">
            <header className="partnership-admin-header">
              <div><small>ESPACE STAFF</small><h2 id="partnership-admin-title">Partenariats</h2></div>
              <button type="button" aria-label="Fermer" disabled={adminSaving} onClick={() => { setAdminOpen(false); setDraft(null) }}><X size={18} /></button>
            </header>
            {adminError && <p className="partnership-admin-error" role="alert">{adminError}</p>}
            {adminNotice && <p className="partnership-admin-notice" role="status">{adminNotice}</p>}
            {draft ? (
              <form className="partnership-editor" onSubmit={(event) => void saveDraft(event)}>
                <div className="partnership-editor-fields">
                  <label><span>Nom du serveur</span><input required minLength={2} maxLength={80} value={draft.name} onChange={(event) => updateText('name', event.target.value)} /></label>
                  <label><span>Description courte</span><textarea required maxLength={500} rows={3} value={draft.description} onChange={(event) => updateText('description', event.target.value)} /></label>
                  <label><span>Site web HTTPS</span><input required type="url" placeholder="https://exemple.fr" value={draft.websiteUrl} onChange={(event) => updateText('websiteUrl', event.target.value)} /></label>
                  <label><span>Invitation Discord (facultative)</span><input type="url" placeholder="https://discord.gg/..." value={draft.discordInviteUrl ?? ''} onChange={(event) => updateText('discordInviteUrl', event.target.value)} /></label>
                  <label className="partnership-upload-field"><span><Upload size={13} /> Logo du serveur</span><input type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={(event) => chooseAsset('logo', fileFromInput(event))} /><small>{draft.logoFile?.name ?? (draft.logoUrl ? 'Logo importé' : 'PNG, JPG, WEBP ou GIF · 8 Mo max')}</small></label>
                  <label className="partnership-upload-field"><span><Upload size={13} /> Grande bannière</span><input type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={(event) => chooseAsset('banner', fileFromInput(event))} /><small>{draft.bannerFile?.name ?? (draft.bannerUrl ? 'Bannière importée' : 'PNG, JPG, WEBP ou GIF · 8 Mo max')}</small></label>
                  <label className="partnership-upload-field"><span><Upload size={13} /> Image de présentation</span><input type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={(event) => chooseAsset('presentation', fileFromInput(event))} /><small>{draft.presentationFile?.name ?? (draft.presentationUrl ? 'Image importée' : 'PNG, JPG, WEBP ou GIF · 8 Mo max')}</small></label>
                  <label className="partnership-enabled-toggle">
                    <input type="checkbox" checked={draft.enabled} onChange={(event) => setDraft((current) => current ? { ...current, enabled: event.target.checked } : current)} />
                    <span>Activer et inclure dans la rotation</span>
                  </label>
                </div>
                <aside className="partnership-preview">
                  <div className="partnership-preview-heading"><Eye size={14} /><strong>Aperçu avant publication</strong></div>
                  <div className="partnership-preview-card">
                    <div className="partnership-preview-banner" style={{ backgroundImage: assetPreview(draft, 'banner') ? `linear-gradient(90deg,rgba(8,8,15,.55),transparent),url("${assetPreview(draft, 'banner')}")` : undefined }} />
                    <div className="partnership-preview-content">
                      {assetPreview(draft, 'logo')
                        ? <img src={assetPreview(draft, 'logo')} alt="" />
                        : <span className="partnership-preview-logo-placeholder"><Handshake size={17} /></span>}
                      <strong>{draft.name || 'Nom du serveur partenaire'}</strong>
                      <p>{draft.description || 'La description de votre partenaire apparaîtra ici.'}</p>
                      {assetPreview(draft, 'presentation')
                        ? <img className="partnership-preview-image" src={assetPreview(draft, 'presentation')} alt="" />
                        : <div className="partnership-preview-image-placeholder">Image de présentation</div>}
                    </div>
                  </div>
                  <p>Les partenariats actifs sont affichés à tous les utilisateurs pendant 24 heures.</p>
                </aside>
                <footer className="partnership-editor-footer">
                  <button type="button" className="partnership-secondary-button" disabled={adminSaving} onClick={() => setDraft(null)}>Retour à la liste</button>
                  <button type="submit" className="partnership-primary-button" disabled={adminSaving}>
                    {adminSaving ? <LoaderCircle size={15} className="partnership-spinner" /> : <Upload size={14} />}
                    {adminSaving ? 'Enregistrement…' : draft.enabled ? 'Enregistrer et publier' : 'Enregistrer'}
                  </button>
                </footer>
              </form>
            ) : (
              <>
                <div className="partnership-admin-toolbar">
                  <p>Un partenariat actif est choisi au hasard pour tous les utilisateurs pendant 24 heures.</p>
                  <button type="button" className="partnership-primary-button" disabled={adminLoading || adminSaving} onClick={createDraft}><Plus size={14} /> Ajouter</button>
                </div>
                {adminLoading ? <p className="partnership-admin-loading"><LoaderCircle size={16} className="partnership-spinner" /> Chargement…</p> : (
                  <div className="partnership-admin-list">
                    {partnerships.map((partnership) => {
                      const complete = Boolean(partnership.logoUrl && partnership.bannerUrl && partnership.presentationUrl)
                      return (
                        <article key={partnership.id} className="partnership-admin-row">
                          {partnership.logoUrl ? <img src={partnership.logoUrl} alt="" /> : <span><Handshake size={17} /></span>}
                          <div className="partnership-admin-row-details"><strong>{partnership.name}</strong><small>{partnership.enabled ? 'Actif · rotation 24 h' : complete ? 'Désactivé' : 'Brouillon · images manquantes'}</small></div>
                          <button type="button" aria-label={`Modifier ${partnership.name}`} title="Modifier" disabled={adminSaving} onClick={() => editDraft(partnership)}><Pencil size={14} /></button>
                          <button
                            type="button"
                            className={`partnership-visibility-toggle ${partnership.enabled ? 'is-enabled' : ''}`}
                            aria-label={`${partnership.enabled ? 'Masquer' : 'Afficher'} ${partnership.name}`}
                            aria-pressed={partnership.enabled}
                            title={!partnership.enabled && !complete ? 'Importe les trois images pour afficher ce partenariat' : partnership.enabled ? 'Masquer' : 'Afficher'}
                            disabled={adminSaving || (!partnership.enabled && !complete)}
                            onClick={() => void setPartnershipEnabled(partnership, !partnership.enabled)}
                          >
                            <span className="partnership-visibility-switch" aria-hidden="true"><span /></span>
                            <span>{partnership.enabled ? 'Visible' : 'Masqué'}</span>
                          </button>
                          <button type="button" className="partnership-delete-button" aria-label={`Supprimer ${partnership.name}`} title="Supprimer" disabled={adminSaving} onClick={() => void removePartnership(partnership)}><Trash2 size={14} /></button>
                        </article>
                      )
                    })}
                    {!partnerships.length && <p className="partnership-admin-empty">Aucun partenariat enregistré.</p>}
                  </div>
                )}
                <footer className="partnership-admin-footer">
                  <button type="button" className="partnership-secondary-button" onClick={() => setAdminOpen(false)}>Fermer</button>
                </footer>
              </>
            )}
          </section>
        </div>
      )}
    </>
  )
}
