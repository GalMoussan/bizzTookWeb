import { act, fireEvent, render, screen } from '@testing-library/react'
import SettingsModal from '../../../src/components/SettingsModal.jsx'
import { API_KEY_STORAGE_KEY } from '../../../src/lib/apiKey.js'

const VALID_KEY = 'sk-ant-1234567890abcdefghijklmnop'

let alertMock

beforeEach(() => {
  alertMock = vi.fn()
  vi.stubGlobal('alert', alertMock)
  vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

function renderModal() {
  const onClose = vi.fn()
  render(<SettingsModal onClose={onClose} />)
  return { onClose, input: screen.getByLabelText('Anthropic API Key') }
}

describe('SettingsModal', () => {
  it('shows the browser-only helper text and a masked key input', () => {
    const { input } = renderModal()
    expect(
      screen.getByText('המפתח נשמר בדפדפן זה בלבד ונשלח רק לשרת היישום לצורך יצירת מסמכים'),
    ).toBeInTheDocument()
    expect(screen.getByRole('dialog', { name: 'הגדרות' })).toBeInTheDocument()
    expect(input).toHaveAttribute('type', 'password')
    expect(screen.getByRole('link', { name: 'קבל מפתח API ↗' })).toHaveAttribute(
      'href',
      'https://platform.claude.com/settings/keys',
    )
  })

  it('pre-fills the stored key', () => {
    localStorage.setItem(API_KEY_STORAGE_KEY, VALID_KEY)
    const { input } = renderModal()
    expect(input).toHaveValue(VALID_KEY)
  })

  it('toggles key visibility', () => {
    const { input } = renderModal()
    fireEvent.click(screen.getByRole('button', { name: 'הצג מפתח' }))
    expect(input).toHaveAttribute('type', 'text')
    fireEvent.click(screen.getByRole('button', { name: 'הסתר מפתח' }))
    expect(input).toHaveAttribute('type', 'password')
  })

  it('alerts on an empty key and stores nothing', () => {
    const { onClose } = renderModal()
    fireEvent.click(screen.getByRole('button', { name: 'שמור' }))
    expect(alertMock).toHaveBeenCalledWith('נא להזין מפתח API')
    expect(localStorage.getItem(API_KEY_STORAGE_KEY)).toBeNull()
    expect(onClose).not.toHaveBeenCalled()
  })

  it('alerts with the validation error for a too-short key', () => {
    const { input } = renderModal()
    fireEvent.change(input, { target: { value: 'sk-ant-short' } })
    fireEvent.click(screen.getByRole('button', { name: 'שמור' }))
    expect(alertMock).toHaveBeenCalledWith('API key appears to be too short (minimum 20 characters)')
    expect(localStorage.getItem(API_KEY_STORAGE_KEY)).toBeNull()
    expect(screen.getByRole('button', { name: 'שמור' })).toBeEnabled()
  })

  it('saves the trimmed key, shows success and auto-closes after 1.5 s', () => {
    vi.useFakeTimers()
    const { input, onClose } = renderModal()
    fireEvent.change(input, { target: { value: `  ${VALID_KEY} ` } })
    fireEvent.click(screen.getByRole('button', { name: 'שמור' }))

    expect(localStorage.getItem(API_KEY_STORAGE_KEY)).toBe(VALID_KEY)
    expect(screen.getByRole('button', { name: 'נשמר בהצלחה!' })).toBeDisabled()

    act(() => vi.advanceTimersByTime(1499))
    expect(onClose).not.toHaveBeenCalled()
    act(() => vi.advanceTimersByTime(1))
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('does not call onClose after unmounting before the auto-close fires', () => {
    vi.useFakeTimers()
    const onClose = vi.fn()
    const { unmount } = render(<SettingsModal onClose={onClose} />)
    fireEvent.change(screen.getByLabelText('Anthropic API Key'), { target: { value: VALID_KEY } })
    fireEvent.click(screen.getByRole('button', { name: 'שמור' }))
    unmount()
    act(() => vi.advanceTimersByTime(2000))
    expect(onClose).not.toHaveBeenCalled()
  })

  it('removes the key from the browser', () => {
    localStorage.setItem(API_KEY_STORAGE_KEY, VALID_KEY)
    const { input } = renderModal()
    fireEvent.click(screen.getByRole('button', { name: 'הסר מפתח מהדפדפן' }))
    expect(localStorage.getItem(API_KEY_STORAGE_KEY)).toBeNull()
    expect(input).toHaveValue('')
  })

  it('"נקה" clears the input but keeps the stored key', () => {
    localStorage.setItem(API_KEY_STORAGE_KEY, VALID_KEY)
    const { input } = renderModal()
    fireEvent.click(screen.getByRole('button', { name: 'נקה' }))
    expect(input).toHaveValue('')
    expect(localStorage.getItem(API_KEY_STORAGE_KEY)).toBe(VALID_KEY)
  })

  it('closes via the close button and the overlay, not via clicks inside the dialog', () => {
    const { onClose } = renderModal()
    fireEvent.click(screen.getByRole('dialog'))
    expect(onClose).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'סגור' }))
    expect(onClose).toHaveBeenCalledTimes(1)
    fireEvent.click(document.querySelector('.modal-overlay'))
    expect(onClose).toHaveBeenCalledTimes(2)
  })
})
