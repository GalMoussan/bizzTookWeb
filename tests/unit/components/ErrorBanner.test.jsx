import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import ErrorBanner from '../../../src/components/ErrorBanner.jsx'
import { SettingsContext } from '../../../src/context/SettingsContext.jsx'
import * as fakeApi from '../../fakes/fakeApi.js'

vi.mock('../../../src/lib/api.js', () => import('../../fakes/fakeApi.js'))

function renderBanner(error) {
  const openSettings = vi.fn()
  const utils = render(
    <SettingsContext.Provider value={{ openSettings }}>
      <ErrorBanner error={error} />
    </SettingsContext.Provider>,
  )
  return { ...utils, openSettings }
}

describe('ErrorBanner', () => {
  it('renders nothing without an error', () => {
    const { container } = renderBanner(null)
    expect(container).toBeEmptyDOMElement()
  })

  it('shows the error message without a settings button for ordinary errors', () => {
    renderBanner(new Error('יצירת המסמך נכשלה: HTTP 500'))
    expect(screen.getByRole('alert')).toHaveTextContent('יצירת המסמך נכשלה: HTTP 500')
    expect(screen.queryByRole('button', { name: 'פתח הגדרות' })).toBeNull()
  })

  it('offers "פתח הגדרות" for a missing API key', async () => {
    const error = Object.assign(new Error(fakeApi.NO_API_KEY_MESSAGE), {
      code: fakeApi.NO_API_KEY_CODE,
    })
    const { openSettings } = renderBanner(error)
    expect(screen.getByRole('alert')).toHaveTextContent('לא הוגדר מפתח API. הגדר אותו בהגדרות.')

    await userEvent.setup().click(screen.getByRole('button', { name: 'פתח הגדרות' }))
    expect(openSettings).toHaveBeenCalledTimes(1)
  })
})
