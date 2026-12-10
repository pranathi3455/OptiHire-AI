import { useEffect, useRef, useState } from 'react'

const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || ''

/**
 * Renders Google's own "Sign in with Google" button (via Google Identity
 * Services) so it always matches Google's current branding guidelines rather
 * than us hand-styling an imitation.
 *
 * Requires VITE_GOOGLE_CLIENT_ID in a .env file at the frontend project root
 * -- create an OAuth Client ID (type "Web application") in Google Cloud
 * Console > APIs & Services > Credentials, add http://localhost:5173 as an
 * authorized JavaScript origin, then set:
 *   VITE_GOOGLE_CLIENT_ID=your-client-id.apps.googleusercontent.com
 */
export default function GoogleSignInButton({ onCredential }) {
  const buttonRef = useRef(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    if (!CLIENT_ID) return

    const tryInit = () => {
      if (!window.google?.accounts?.id) {
        setTimeout(tryInit, 200)
        return
      }
      window.google.accounts.id.initialize({
        client_id: CLIENT_ID,
        callback: (response) => onCredential(response.credential),
      })
      window.google.accounts.id.renderButton(buttonRef.current, {
        theme: 'outline',
        size: 'large',
        width: 336,
        shape: 'pill',
      })
      setReady(true)
    }
    tryInit()
  }, [onCredential])

  if (!CLIENT_ID) {
    return (
      <div className="rounded-full border border-dashed border-navy-100 px-4 py-2.5 text-center text-xs text-navy-400">
        Google sign-in isn't configured yet — add{' '}
        <code className="rounded bg-navy-50 px-1 py-0.5">VITE_GOOGLE_CLIENT_ID</code> to your .env
      </div>
    )
  }

  return <div ref={buttonRef} className={ready ? '' : 'h-11 animate-pulse-soft rounded-full bg-navy-50'} />
}
