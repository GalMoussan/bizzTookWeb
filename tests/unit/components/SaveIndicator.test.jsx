import { act, render, screen } from '@testing-library/react'
import SaveIndicator from '../../../src/components/SaveIndicator.jsx'
import * as saveQueue from '../../../src/lib/saveQueue.js'
import * as fakeApi from '../../fakes/fakeApi.js'

vi.mock('../../../src/lib/api.js', () => import('../../fakes/fakeApi.js'))

let client

beforeEach(() => {
  vi.useFakeTimers()
  fakeApi.__reset()
  saveQueue.__resetForTests()
  client = fakeApi.__seedClient()
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('SaveIndicator', () => {
  it('is hidden and empty while idle', () => {
    render(<SaveIndicator />)
    const status = screen.getByRole('status')
    expect(status).toHaveTextContent('')
    expect(status).toHaveClass('save-indicator--hidden')
  })

  it('shows "שומר..." while saving, then "נשמר" which fades after 1.5 s', async () => {
    let release
    fakeApi.saveScale.mockImplementationOnce(() => new Promise((resolve) => (release = resolve)))
    render(<SaveIndicator />)
    const status = screen.getByRole('status')

    act(() => {
      saveQueue.saveScaleNow(client.id, 'scale_x', 3)
    })
    expect(status).toHaveTextContent('שומר...')
    expect(status).not.toHaveClass('save-indicator--hidden')

    await act(async () => {
      await vi.advanceTimersByTimeAsync(0)
      release()
      await saveQueue.flush()
    })
    expect(status).toHaveTextContent('נשמר')
    expect(status).toHaveClass('save-indicator--saved')
    expect(status).not.toHaveClass('save-indicator--hidden')

    await act(() => vi.advanceTimersByTimeAsync(1500))
    expect(status).toHaveClass('save-indicator--hidden')
  })

  it('shows a persistent "שמירה נכשלה" after the retry also fails', async () => {
    fakeApi.saveScale.mockRejectedValue(new Error('network'))
    render(<SaveIndicator />)
    const status = screen.getByRole('status')

    await act(() => saveQueue.saveScaleNow(client.id, 'scale_x', 3))
    await act(() => vi.advanceTimersByTimeAsync(2000))

    expect(status).toHaveTextContent('שמירה נכשלה')
    expect(status).toHaveClass('save-indicator--error')
    await act(() => vi.advanceTimersByTimeAsync(10_000))
    expect(status).toHaveTextContent('שמירה נכשלה')
  })
})
