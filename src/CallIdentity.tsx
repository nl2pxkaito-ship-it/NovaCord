import { useState } from 'react'

export function CallIdentity({ name, handle, avatar, local }: { name: string; handle: string; avatar?: string; local: boolean }) {
  const [failedAvatar, setFailedAvatar] = useState('')

  return (
    <div className="direct-call-identity">
      <div className="direct-call-avatar">
        {avatar && avatar !== failedAvatar
          ? <img src={avatar} alt="" onError={() => setFailedAvatar(avatar)} />
          : <span aria-hidden="true">{name.trim().slice(0, 2).toUpperCase()}</span>}
      </div>
      <div className="direct-call-identity-copy">
        <strong>{name}{local ? ' · Toi' : ''}</strong>
        <span>@{handle || 'membre'}</span>
      </div>
    </div>
  )
}
