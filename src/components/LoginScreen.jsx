import { useId, useState } from 'react'
import { supabase } from '../lib/supabase.js'

export const LOGIN_NOT_ALLOWED = 'המשתמש לא מורשה. פנה למנהל המערכת.'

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
        console.error('Magic link failed:', authError.message)
        // Sign-ups are disabled: an unknown email is rejected by Supabase Auth.
        setError(authError.status === 429 ? authError.message : LOGIN_NOT_ALLOWED)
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
