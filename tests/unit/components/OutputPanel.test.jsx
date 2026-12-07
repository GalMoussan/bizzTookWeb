import { act, fireEvent, render, screen } from '@testing-library/react'
import OutputPanel from '../../../src/components/OutputPanel.jsx'

let writeText

beforeEach(() => {
  writeText = vi.fn().mockResolvedValue(undefined)
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('OutputPanel', () => {
  it('renders HTML-looking content as plain text without creating elements', () => {
    const html = '<img src=x onerror="alert(1)"><script>alert(2)</script><b>מודגש</b>'
    const { container } = render(<OutputPanel content={html} />)

    const doc = container.querySelector('.output-doc')
    expect(doc.textContent).toBe(html)
    expect(doc.children).toHaveLength(0)
    expect(container.querySelector('img, script, b')).toBeNull()
  })

  it('keeps line breaks in the text', () => {
    const { container } = render(<OutputPanel content={'שורה 1\nשורה 2'} />)
    expect(container.querySelector('.output-doc').textContent).toBe('שורה 1\nשורה 2')
  })

  it('shows the empty-state hint and disables copy without content', () => {
    render(<OutputPanel content="" />)
    expect(screen.getByText('לחץ על "ייצר מסמך" כדי ליצור פלט')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'העתק' })).toBeDisabled()
  })

  it('shows the loading state instead of content', () => {
    render(<OutputPanel content="מסמך" isLoading />)
    expect(screen.getByText('מייצר')).toBeInTheDocument()
    expect(screen.queryByText('מסמך')).toBeNull()
    expect(screen.getByRole('button', { name: 'העתק' })).toBeDisabled()
  })

  it('copies the content and shows "הועתק!" for 2 s', async () => {
    vi.useFakeTimers()
    render(<OutputPanel content="מסמך להעתקה" />)

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'העתק' }))
    })
    expect(writeText).toHaveBeenCalledWith('מסמך להעתקה')
    expect(screen.getByRole('button', { name: 'הועתק!' })).toBeInTheDocument()

    act(() => vi.advanceTimersByTime(2000))
    expect(screen.getByRole('button', { name: 'העתק' })).toBeInTheDocument()
  })

  it('stays on "העתק" when the clipboard write fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    writeText.mockRejectedValueOnce(new Error('denied'))
    render(<OutputPanel content="מסמך" />)
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'העתק' }))
    })
    expect(screen.getByRole('button', { name: 'העתק' })).toBeInTheDocument()
  })
})
