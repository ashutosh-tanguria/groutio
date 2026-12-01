import { useText } from './Language'
import { useState } from 'react'
import { invitationCaption, invitationUrl, type Invitation } from '../game/invitation'

export function InviteActions({ invitation, children }: { invitation?: Invitation; children?: string }) {
  const { t, label: local } = useText()
  const link = invitationUrl(new URL(import.meta.env.BASE_URL, document.baseURI).href, invitation)
  const caption = invitation?.caption ?? local(invitation ? invitationCaption(invitation) : 'Grout Bhar Denge! Play GROUT.IO.')
  const [message, setMessage] = useState('')
  const [showLink, setShowLink] = useState(false)
  const payload = { url: link, title: 'GROUT.IO', text: caption }
  let native = false
  try { native = typeof navigator.share === 'function' && (!navigator.canShare || navigator.canShare(payload)) } catch { /* copy remains available */ }

  function copy(value: string, label: string) {
    void (navigator.clipboard?.writeText(value) ?? Promise.reject(new Error('Clipboard unavailable'))).then(
      () => setMessage(t('{label} copied.', { label: local(label) })), () => { setShowLink(true); setMessage(t('Select and copy the {label}.', { label: local(label).toLowerCase() })) },
    )
  }

  return <div className="invite-actions">
    <button className="quiet-button" onClick={() => copy(link, 'Link')}>{local(children ?? 'Copy invitation')}</button>
    {native && <button className="quiet-button" onClick={() => {
      void navigator.share(payload).catch(error => {
        if (error?.name !== 'AbortError') { setShowLink(true); setMessage('Sharing is unavailable. Copy the link to send it.') }
      })
    }}>{t("Share link")}</button>}
    {invitation?.caption && <button className="quiet-button" onClick={() => copy(caption, 'Caption')}>{t("Copy caption")}</button>}
    {showLink && <>
      <input aria-label={t("Invitation link")} readOnly value={link} onFocus={event => event.currentTarget.select()} />
      {invitation?.caption && <input aria-label={t("Invitation caption")} readOnly value={caption} onFocus={event => event.currentTarget.select()} />}
    </>}
    {message && <small role="status">{local(message)}</small>}
  </div>
}

export function FriendInvite({ invitation, name }: { invitation: Invitation; name: string }) {
  const { t, label: local } = useText()
  const [includeName, setIncludeName] = useState(false)
  const [caption, setCaption] = useState(() => local(invitationCaption(invitation)))
  return <details className="result-invite">
    <summary>{t("Challenge a friend")}</summary>
    <label>{t("Invitation caption")} <input maxLength={80} value={caption} onChange={event => setCaption(event.target.value)} /></label>
    <label><input type="checkbox" checked={includeName} onChange={event => setIncludeName(event.target.checked)} /> {t("Include my player name")}</label>
    <InviteActions invitation={{ ...invitation, caption: caption.trim() || undefined, name: includeName ? name : undefined }} />
    <InviteActions invitation={{ ...invitation, target: undefined }}>{t("Copy same setup")}</InviteActions>
  </details>
}
