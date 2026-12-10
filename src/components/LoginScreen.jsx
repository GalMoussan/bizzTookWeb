import { useId, useState } from 'react'
import { supabase } from '../lib/supabase.js'

export const LOGIN_NOT_ALLOWED = 'המשתמש לא מורשה. פנה למנהל המערכת.'
export const LOGIN_INVITE_PENDING = 'ההזמנה עדיין לא אושרה. פתח את מייל ההזמנה ולחץ על הקישור שבו.'
export const LOGIN_RATE_LIMITED = 'נשלחו יותר מדי מיילים בזמן קצר. נסה שוב בעוד כשעה.'

/**
 * With sign-ups disabled, Supabase Auth answers a magic-link request with:
 * - `otp_disabled` for an email that has no account (not invited),
 * - `signup_disabled` for an invited account that has not accepted the invitation yet,
 * - 429 when too many emails/requests were sent (built-in sender: ~2 emails per hour).
 */
function loginErrorMessage(authError) {
  if (authError.status === 429) return LOGIN_RATE_LIMITED
  if (authError.code === 'signup_disabled') return LOGIN_INVITE_PENDING
  return LOGIN_NOT_ALLOWED
}

export default function LoginScreen() {
  const [email, setEmail] = useState('')
  const [isSending, setIsSending] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState('')
  const id = useId()

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!email.trim()) return
    setIsSending(true)
    setError('')
    try {
      const { error: authError } = await supabase.auth.signInWithOtp({
        email: email.trim(),
        options: { shouldCreateUser: false, emailRedirectTo: window.location.origin },
      })
      if (authError) {
        console.error('Magic link failed:', authError.code ?? authError.message)
        setError(loginErrorMessage(authError))
        return
      }
      setSent(true)
    } catch (err) {
      console.error('Magic link failed:', err)
      setError(LOGIN_NOT_ALLOWED)
    } finally {
      setIsSending(false)
    }
  }

  return (
    <div className="login-screen">
      <div className="modal-content" role="main">
        <div className="titlebar-logo mb-6 justify-center">
          <div className="titlebar-mark">BA</div>
          <h1 className="titlebar-text">Bizz AI Pipeline</h1>
        </div>

        {sent ? (
          <p className="hint-info text-center" role="status">
            נשלח קישור התחברות למייל שלך
          </p>
        ) : (
          <form onSubmit={handleSubmit}>
            <div className="mb-4">
              <label htmlFor={`${id}-email`} className="field-label">
                אימייל
              </label>
              <input
                id={`${id}-email`}
                type="email"
                dir="ltr"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                autoFocus
                required
                className="input-field"
              />
            </div>
            {error && (
              <p className="hint-warning mb-4" role="alert">
                {error}
              </p>
            )}
            <button
              type="submit"
              disabled={isSending || !email.trim()}
              className={`btn-primary w-full ${isSending ? 'btn-primary--generating' : ''}`}
            >
              שלח קישור התחברות
            </button>
          </form>
        )}
      </div>
    </div>
  )
}
