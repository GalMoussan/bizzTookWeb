import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import LoginScreen, { LOGIN_NOT_ALLOWED } from '../../../src/components/LoginScreen.jsx'
import { supabase } from '../../../src/lib/supabase.js'

vi.mock('../../../src/lib/supabase.js', () => ({
  supabase: { auth: { signInWithOtp: vi.fn() } },
  setKeepalive: vi.fn(),
}))

const signIn = supabase.auth.signInWithOtp

beforeEach(() => {
  signIn.mockReset()
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

afterEach(() => {
  vi.restoreAllMocks()
})

async function submitEmail(email) {
  const user = userEvent.setup()
  render(<LoginScreen />)
  await user.type(screen.getByLabelText('אימייל'), email)
  await user.click(screen.getByRole('button', { name: 'שלח קישור התחברות' }))
}

describe('LoginScreen', () => {
  it('disables submit until an email is entered', () => {
    render(<LoginScreen />)
    expect(screen.getByRole('button', { name: 'שלח קישור התחברות' })).toBeDisabled()
  })

  it('sends a magic link without creating users and shows the sent message', async () => {
    signIn.mockResolvedValue({ error: null })
    await submitEmail('  dana@example.com ')

    expect(await screen.findByText('נשלח קישור התחברות למייל שלך')).toBeInTheDocument()
    expect(signIn).toHaveBeenCalledWith({
      email: 'dana@example.com',
      options: { shouldCreateUser: false, emailRedirectTo: window.location.origin },
    })
    expect(screen.queryByLabelText('אימייל')).toBeNull()
  })

  it('shows the not-allowed message for an unknown email', async () => {
    signIn.mockResolvedValue({
      error: { status: 422, code: 'otp_disabled', message: 'Signups not allowed for otp' },
    })
    await submitEmail('stranger@example.com')

    expect(await screen.findByRole('alert')).toHaveTextContent(LOGIN_NOT_ALLOWED)
    expect(LOGIN_NOT_ALLOWED).toBe('המשתמש לא מורשה. פנה למנהל המערכת.')
    expect(screen.queryByText('נשלח קישור התחברות למייל שלך')).toBeNull()
    expect(screen.getByRole('button', { name: 'שלח קישור התחברות' })).toBeEnabled()
  })

  it('tells an invited user who has not accepted the invitation to open the invite email', async () => {
    signIn.mockResolvedValue({
      error: { status: 422, code: 'signup_disabled', message: 'Signups not allowed for this instance' },
    })
    await submitEmail('invited@example.com')

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'ההזמנה עדיין לא אושרה. פתח את מייל ההזמנה ולחץ על הקישור שבו.',
    )
  })

  it('shows a Hebrew rate-limit message when Supabase refuses to send more email', async () => {
    signIn.mockResolvedValue({
      error: { status: 429, code: 'over_email_send_rate_limit', message: 'email rate limit exceeded' },
    })
    await submitEmail('dana@example.com')
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'נשלחו יותר מדי מיילים בזמן קצר. נסה שוב בעוד כשעה.',
    )
  })

  it('shows the not-allowed message when the request throws', async () => {
    signIn.mockRejectedValue(new Error('network'))
    await submitEmail('dana@example.com')
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent(LOGIN_NOT_ALLOWED))
  })
})
