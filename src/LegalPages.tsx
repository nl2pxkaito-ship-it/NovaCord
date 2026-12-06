import { useEffect, type ReactNode } from 'react'

export type LegalPageType = 'privacy' | 'terms' | 'legal'

const identity = {
  name: (import.meta.env.VITE_LEGAL_ENTITY_NAME as string | undefined)?.trim() || 'À compléter',
  address: (import.meta.env.VITE_LEGAL_ADDRESS as string | undefined)?.trim() || 'À compléter',
  registration: (import.meta.env.VITE_LEGAL_REGISTRATION as string | undefined)?.trim() || 'À compléter',
  email: (import.meta.env.VITE_LEGAL_CONTACT_EMAIL as string | undefined)?.trim() || 'À compléter',
  privacyEmail: (import.meta.env.VITE_PRIVACY_CONTACT_EMAIL as string | undefined)?.trim() || 'À compléter',
}

function publicAppUrl(): string {
  const configured = (import.meta.env.VITE_PUBLIC_APP_URL as string | undefined)?.trim()
  if (configured) return configured.replace(/\/+$/, '')
  if (typeof window !== 'undefined') {
    if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
      return window.location.origin
    }
  }
  return 'https://www.novacord.fr'
}

function setSeo(title: string, description: string, path: string) {
  document.title = `${title} - NovaCord`
  let meta = document.querySelector<HTMLMetaElement>('meta[name="description"]')
  if (!meta) {
    meta = document.createElement('meta')
    meta.name = 'description'
    document.head.appendChild(meta)
  }
  meta.content = description

  let canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]')
  if (!canonical) {
    canonical = document.createElement('link')
    canonical.rel = 'canonical'
    document.head.appendChild(canonical)
  }
  canonical.href = `${publicAppUrl()}${path}`
}

function IdentityNotice() {
  if (identity.name !== 'À compléter'
    && identity.address !== 'À compléter'
    && identity.registration !== 'À compléter'
    && identity.email !== 'À compléter') return null
  return (
    <aside className="legal-incomplete-notice" role="note">
      <strong>Informations à compléter</strong>
      <p>La raison sociale, l’adresse, l’identifiant d’entreprise et les adresses de contact n’ont pas encore été renseignés dans la configuration publique. Elles seront affichées ici dès leur configuration.</p>
    </aside>
  )
}

function LegalLayout({ type, title, description, children }: {
  type: LegalPageType
  title: string
  description: string
  children: ReactNode
}) {
  useEffect(() => {
    setSeo(title, description, `/${type === 'legal' ? 'legal' : type}`)
    const previousHtmlOverflow = document.documentElement.style.overflow
    const previousBodyOverflow = document.body.style.overflow
    document.documentElement.style.overflow = 'auto'
    document.body.style.overflow = 'auto'
    return () => {
      document.documentElement.style.overflow = previousHtmlOverflow
      document.body.style.overflow = previousBodyOverflow
    }
  }, [type, title, description])

  const baseUrl = publicAppUrl()
  return (
    <main className="legal-page">
      <header className="legal-header">
        <a className="legal-brand" href="/" aria-label="Retour à NovaCord">
          <span>N</span>
          <strong>NovaCord</strong>
        </a>
        <nav aria-label="Documents légaux">
          <a className={type === 'privacy' ? 'active' : ''} href="/privacy">Confidentialité</a>
          <a className={type === 'terms' ? 'active' : ''} href="/terms">CGU</a>
          <a className={type === 'legal' ? 'active' : ''} href="/legal">Mentions légales</a>
        </nav>
      </header>

      <div className="legal-shell">
        <aside className="legal-summary" aria-label="Sommaire">
          <strong>Sommaire</strong>
          {children && null}
          <a href="#document">Document</a>
          {type === 'privacy' && (
            <>
              <a href="#collecte">Données collectées</a>
              <a href="#finalites">Finalités</a>
              <a href="#conservation">Conservation</a>
              <a href="#destinataires">Destinataires</a>
              <a href="#droits">Vos droits</a>
              <a href="#cookies">Cookies</a>
              <a href="#signalement">Signalements</a>
            </>
          )}
          {type === 'terms' && (
            <>
              <a href="#inscription">Inscription</a>
              <a href="#comportement">Comportement</a>
              <a href="#serveurs">Serveurs</a>
              <a href="#moderation">Modération</a>
              <a href="#propriete">Propriété intellectuelle</a>
              <a href="#responsabilite">Responsabilité</a>
              <a href="#contact">Contact</a>
            </>
          )}
          {type === 'legal' && (
            <>
              <a href="#editeur">Éditeur</a>
              <a href="#hebergement">Hébergement</a>
              <a href="#contact">Contact</a>
            </>
          )}
        </aside>

        <article className="legal-document" id="document">
          <p className="legal-eyebrow">DOCUMENT LEGAL</p>
          <h1>{title}</h1>
          <p className="legal-updated">Dernière mise à jour : 5 décembre 2026</p>
          {children}
        </article>
      </div>

      <footer className="legal-footer">
        <div>
          <strong>NovaCord</strong>
          <span>Communautés, messages et voix.</span>
        </div>
        <nav aria-label="Liens légaux">
          <a href="/privacy">Politique de confidentialité</a>
          <a href="/terms">Conditions d’utilisation</a>
          {identity.email === 'À compléter'
            ? <a href="/legal">Contact</a>
            : <a href={`mailto:${identity.email}`}>Contact</a>}
          <a href="/legal">Mentions légales</a>
        </nav>
        <small>{baseUrl}</small>
      </footer>
    </main>
  )
}

export function PrivacyPage() {
  return (
    <LegalLayout
      type="privacy"
      title="Politique de confidentialité"
      description="Informations sur les données traitées par NovaCord, leurs usages, leurs durées de conservation et les droits des utilisateurs."
    >
      <section>
        <h2>1. Responsable et périmètre</h2>
        <p>NovaCord est une plateforme de messagerie, de communautés et de services associés. La présente politique décrit les traitements actuellement implémentés dans l’application.</p>
        <IdentityNotice />
        <p><strong>Responsable du traitement :</strong> {identity.name}</p>
        <p><strong>Adresse :</strong> {identity.address}</p>
        <p><strong>Contact confidentialité :</strong> {identity.privacyEmail}</p>
      </section>

      <section id="collecte">
        <h2>2. Données collectées</h2>
        <h3>Compte et authentification</h3>
        <p>Lors de l’inscription ou de la connexion via Firebase Authentication, NovaCord utilise l’adresse e-mail, l’identifiant Firebase, le nom d’utilisateur, le pseudo, la date de création du compte, l’état de vérification de l’e-mail et les informations nécessaires à la gestion du compte.</p>
        <h3>Profil et préférences</h3>
        <p>Le profil peut contenir un nom affiché, un identifiant public, une biographie, une photo de profil, une bannière, des cadres et effets, des badges, ainsi que des préférences d’interface. Certaines préférences sont enregistrées dans le stockage local du navigateur.</p>
        <h3>Communautés et contenus</h3>
        <p>Sont traités les serveurs, rôles, permissions, salons, messages communautaires, conversations privées, appels, pièces jointes, invitations, suggestions, tickets de support, signalements, avertissements et journaux de modération nécessaires au fonctionnement des fonctionnalités utilisées.</p>
        <h3>Connexions techniques</h3>
        <p>Lors d’une connexion authentifiée, une adresse IP peut être enregistrée temporairement pour permettre au staff autorisé de consulter les informations de sécurité du compte. Cette adresse est conservée 30 jours puis supprimée automatiquement par la tâche planifiée. Les journaux techniques de l’hébergeur peuvent également contenir des métadonnées de requête nécessaires à la sécurité et au dépannage.</p>
        <h3>Services externes</h3>
        <p>Si l’utilisateur active une connexion Spotify, GitHub, YouTube ou Twitch, l’identifiant du compte externe, son nom d’utilisateur ou nom affiché, son avatar et les dates de connexion/modification peuvent être enregistrés. Les données OAuth ne sont pas annoncées comme publiées tant que la fonctionnalité correspondante ne les expose pas.</p>
      </section>

      <section id="finalites">
        <h2>3. Finalités et bases de traitement</h2>
        <ul>
          <li>Créer, authentifier et sécuriser le compte.</li>
          <li>Fournir les communautés, messages, appels, fichiers, rôles, permissions et options de modération.</li>
          <li>Gérer les abonnements Nitro, les paiements et les fonctionnalités associées lorsque cette option est utilisée.</li>
          <li>Exploiter les tickets, signalements, avertissements, suspensions et mesures de sécurité.</li>
          <li>Afficher les profils, badges, préférences publiques et contenus choisis par l’utilisateur dans les limites prévues par les fonctionnalités.</li>
          <li>Prévenir les abus, sécuriser les accès et assurer la maintenance du service.</li>
        </ul>
      </section>

      <section id="conservation">
        <h2>4. Durée de conservation</h2>
        <p>Les données du compte et des communautés sont conservées tant que le compte ou les contenus correspondants restent nécessaires au service. Les adresses IP enregistrées pour le staff sont conservées pendant 30 jours. Les données locales enregistrées dans le navigateur restent présentes jusqu’à leur modification ou suppression via les fonctionnalités disponibles ou via l’effacement des données du navigateur.</p>
        <p>Les données relatives aux paiements peuvent être conservées par Stripe conformément à ses obligations légales et contractuelles. NovaCord n’affiche pas ici de durée contractuelle qui n’aurait pas été configurée dans le code.</p>
      </section>

      <section id="destinataires">
        <h2>5. Destinataires et sous-traitants</h2>
        <p>Les données peuvent être traitées uniquement pour fournir le service par les composants techniques suivants :</p>
        <ul>
          <li><strong>Firebase / Google :</strong> authentification, vérification de l’e-mail et données nécessaires à certains profils ou services Firebase.</li>
          <li><strong>Cloudflare :</strong> Worker backend, base D1 et stockage R2 éventuel des pièces jointes et médias.</li>
          <li><strong>Vercel :</strong> hébergement de l’application publique ou de ses fichiers statiques.</li>
          <li><strong>Stripe :</strong> paiement et gestion des abonnements Nitro lorsqu’ils sont utilisés.</li>
          <li><strong>LiveKit :</strong> établissement des sessions vocales ou d’appels lorsque ces fonctionnalités sont utilisées.</li>
          <li><strong>Fournisseurs OAuth :</strong> Spotify, GitHub, Google/YouTube ou Twitch uniquement lorsque l’utilisateur choisit de connecter son compte.</li>
        </ul>
        <p>Les membres et administrateurs peuvent recevoir les données nécessaires au fonctionnement des communautés auxquelles ils participent. Les membres du staff autorisé peuvent accéder aux données strictement prévues par leurs outils de modération et de support.</p>
      </section>

      <section>
        <h2>6. Sécurité</h2>
        <p>NovaCord utilise des authentifications Firebase, des jetons d’accès côté backend, des contrôles de permissions communautaires, des clés et secrets non exposés au navigateur, ainsi que des mécanismes de modération et de signalement. Ces mesures visent à limiter les accès non autorisés, sans garantir une sécurité absolue.</p>
        <p>Les mots de passe ne sont pas gérés comme des informations visibles dans le dépôt ou l’interface. La connexion est assurée par Firebase, sous réserve de la configuration réelle du projet.</p>
      </section>

      <section id="droits">
        <h2>7. Vos droits</h2>
        <p>Dans les limites prévues par la réglementation applicable, notamment le RGPD, vous pouvez demander l’accès, la rectification, l’effacement, la limitation, l’opposition ou la portabilité de vos données, ainsi que le retrait d’un consentement lorsque le traitement en dépend.</p>
        <p>Pour exercer ces droits, utilisez les canaux officiels disponibles dans le service ou contactez : <strong>{identity.privacyEmail}</strong>. Une preuve d’identité raisonnable pourra être demandée avant toute réponse afin de protéger le compte et les données d’autrui.</p>
        <p>Vous pouvez également déposer une réclamation auprès de l’autorité de protection des données compétente dans votre pays ou dans le pays de résidence.</p>
      </section>

      <section id="cookies">
        <h2>8. Cookies, traceurs et stockage navigateur</h2>
        <p>NovaCord utilise Firebase pour la session et l’authentification. Les préférences de compte, certains états d’interface, la session de travail et les acceptations peuvent être conservés dans le stockage local ou de session du navigateur. L’implémentation ne présente pas actuellement de bandeau de publicité comportementale ni de mesure publicitaire tierce vérifiée.</p>
        <p>Vous pouvez supprimer les données locales depuis les réglages de votre navigateur. Leur suppression peut vous déconnecter ou réinitialiser les préférences locales.</p>
      </section>

      <section id="signalement">
        <h2>9. Signalement d’activités criminelles ou illicites</h2>
        <p>Les utilisateurs peuvent signaler un compte ou transmettre une demande via les outils de signalement, les tickets ou les canaux de modération disponibles dans NovaCord. Les signalements relatifs à la pédocriminalité, à l’exploitation sexuelle des mineurs ou à toute autre infraction grave doivent être transmis aux autorités compétentes. Ne publiez jamais dans un message public des images, vidéos ou documents permettant de reproduire ou diffuser un contenu illicite.</p>
        <p>Les informations nécessaires à une intervention urgente peuvent être demandées aux autorités habilitées sur les bases légales applicables. Pour toute procédure urgente, contactez directement les autorités compétentes.</p>
      </section>
    </LegalLayout>
  )
}

export function TermsPage() {
  return (
    <LegalLayout
      type="terms"
      title="Conditions générales d’utilisation"
      description="Règles d’inscription, de comportement, de modération et d’utilisation des services NovaCord."
    >
      <section>
        <h2>1. Présentation</h2>
        <p>NovaCord est une plateforme permettant notamment de créer des comptes, rejoindre des communautés, échanger des messages, gérer des salons, utiliser des rôles et permissions, participer à des appels, créer des tickets et recevoir des informations de modération.</p>
      </section>

      <section id="inscription">
        <h2>2. Inscription et compte</h2>
        <p>Pour utiliser les fonctionnalités nécessitant un compte, vous devez fournir des informations exactes, vérifier votre adresse e-mail lorsque cela est demandé et protéger vos identifiants. Vous êtes responsable de l’activité réalisée depuis votre compte et devez signaler toute utilisation suspecte.</p>
        <p>Il est interdit d’usurper l’identité d’une personne ou d’une organisation, de créer des comptes destinés à contourner une sanction et de partager ses identifiants avec une personne non autorisée.</p>
      </section>

      <section id="comportement">
        <h2>3. Règles de comportement</h2>
        <p>Chaque utilisateur doit respecter autrui et la réglementation applicable. Sont notamment interdits : le harcèlement, les menaces, l’intimidation, la haine ou les discriminations, les atteintes à la vie privée, la publication de données personnelles sans autorisation, la fraude, les escroqueries, les logiciels malveillants, le spam, les perturbations techniques et toute tentative de contourner les mesures de sécurité.</p>
        <h3>Pédocriminalité et exploitation des mineurs</h3>
        <p>Toute exploitation sexuelle de mineurs, toute possession, diffusion ou sollicitation de contenus pédocriminels, toute tentative de grooming ou toute mise en danger d’un mineur sont strictement interdites. Ces contenus doivent être signalés aux services compétents ; ils ne doivent pas être publiés ou relayés sur NovaCord.</p>
      </section>

      <section id="serveurs">
        <h2>4. Serveurs, salons et permissions</h2>
        <p>Les propriétaires de serveur choisissent les administrateurs, rôles, permissions, salons, contenus et règles internes dans les limites de ces conditions. Ils restent responsables de la configuration de leur communauté et doivent empêcher, autant que possible, les abus commis avec les outils qu’ils administrent.</p>
        <p>Les permissions accordées ne doivent pas être utilisées pour contourner une mesure de modération, accéder illégalement à des données ou porter atteinte aux droits d’autrui.</p>
      </section>

      <section>
        <h2>5. Contenus publiés</h2>
        <p>Vous restez responsable des messages, fichiers, liens, médias et autres contenus que vous publiez. Vous devez disposer des droits nécessaires pour les partager. NovaCord ne revendique pas la propriété de vos contenus personnels, mais nécessite les autorisations techniques nécessaires à leur stockage, transmission et affichage.</p>
      </section>

      <section id="moderation">
        <h2>6. Modération et signalements</h2>
        <p>NovaCord peut supprimer ou restreindre des contenus, avertir les utilisateurs, appliquer des restrictions temporaires ou suspendre définitivement un compte lorsque les faits le justifient. Les propriétaires de communautés disposent également des outils de modération accordés par leurs permissions.</p>
        <p>Les signalements peuvent être effectués avec les outils disponibles : signalement de compte, tickets de support ou canaux officiels de modération. Pour une activité criminelle ou une urgence, les utilisateurs doivent également saisir les autorités compétentes.</p>
      </section>

      <section>
        <h2>7. Suspension et suppression</h2>
        <p>Un compte peut être suspendu ou supprimé en cas de violation grave ou répétée des présentes conditions, de contournement d’une sanction, d’atteinte à la sécurité, d’activité illégale ou de menace pour les utilisateurs. Selon la gravité, NovaCord peut conserver les éléments strictement nécessaires à une enquête, à une défense juridique ou à une obligation légale.</p>
      </section>

      <section>
        <h2>8. Disponibilité et évolutions</h2>
        <p>Le service peut évoluer, être interrompu ou limité pour maintenance, mise à jour, sécurité, incident technique ou circonstances indépendantes de NovaCord. Aucun fonctionnement permanent ou disponibilité garantie n’est promis par défaut.</p>
      </section>

      <section id="propriete">
        <h2>9. Propriété intellectuelle</h2>
        <p>Le nom, le logo, l’identité visuelle, l’interface et les éléments techniques propres à NovaCord sont protégés dans les limites applicables. Toute reproduction, imitation ou exploitation commerciale non autorisée est interdite.</p>
        <p>Les marques tierces mentionnées restent la propriété de leurs titulaires.</p>
      </section>

      <section>
        <h2>10. Protection des données</h2>
        <p>Les traitements de données personnelles sont décrits dans la <a href="/privacy">Politique de confidentialité</a>. En utilisant NovaCord, vous confirmez avoir pris connaissance des informations relatives aux données qui s’appliquent aux fonctionnalités utilisées.</p>
      </section>

      <section id="responsabilite">
        <h2>11. Limitation de responsabilité</h2>
        <p>Dans les limites autorisées par la loi, NovaCord ne garantit pas que le service sera toujours disponible, exempt d’interruption ou adapté à un usage particulier. NovaCord ne peut être tenu responsable des actes commis par les utilisateurs entre eux, ni des contenus publiés par des tiers, dans les limites où la loi applicable lui permet de limiter cette responsabilité.</p>
        <p>Rien dans ces conditions ne vise à exclure une responsabilité qui ne pourrait pas être limitée légalement.</p>
      </section>

      <section>
        <h2>12. Modifications</h2>
        <p>NovaCord peut mettre à jour ces conditions pour tenir compte des évolutions du service, des obligations légales ou des pratiques de sécurité. Lors d’une modification substantielle, l’application pourra demander une nouvelle acceptation lorsque cette mesure sera mise en œuvre.</p>
      </section>

      <section id="contact">
        <h2>13. Contact et réclamations</h2>
        <p><strong>Adresse de contact :</strong> {identity.email}</p>
        <p>Une réclamation doit contenir une description factuelle, la date approximative des faits, les identifiants concernés et toute preuve utile. Les demandes techniques ou relatives aux comptes peuvent être traitées via les tickets ou canaux officiels du service.</p>
      </section>
    </LegalLayout>
  )
}

export function LegalNoticePage() {
  return (
    <LegalLayout
      type="legal"
      title="Mentions légales"
      description="Informations concernant l’identité de l’éditeur, l’hébergement et les modalités de contact de NovaCord."
    >
      <section id="editeur">
        <h2>Éditeur du site</h2>
        <p><strong>Nom ou raison sociale :</strong> {identity.name}</p>
        <p><strong>Adresse :</strong> {identity.address}</p>
        <p><strong>SIRET ou identifiant d’entreprise :</strong> {identity.registration}</p>
        <p><strong>E-mail :</strong> {identity.email}</p>
        <IdentityNotice />
      </section>
      <section id="hebergement">
        <h2>Hébergement technique</h2>
        <p>L’application publique est actuellement déployée sur Vercel à l’adresse configurée : <strong>{publicAppUrl()}</strong>.</p>
        <p>Le backend API est hébergé via Cloudflare Workers. Les données de service peuvent être stockées dans Firebase, Cloudflare D1, Cloudflare R2 ou d’autres prestataires décrits dans la politique de confidentialité.</p>
      </section>
      <section id="contact">
        <h2>Contact</h2>
        <p>Pour toute demande légale, technique ou relative à un compte : <strong>{identity.email}</strong>.</p>
      </section>
    </LegalLayout>
  )
}
