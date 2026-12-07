import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import StageCompletionButton from '../../../src/components/StageCompletionButton.jsx'
import * as fakeApi from '../../fakes/fakeApi.js'
import { renderStage } from '../../helpers/renderStage.jsx'

vi.mock('../../../src/lib/api.js', () => import('../../fakes/fakeApi.js'))

beforeEach(() => {
  fakeApi.__reset()
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('StageCompletionButton', () => {
  it('is disabled until completion state has loaded', async () => {
    const client = fakeApi.__seedClient()
    let release
    fakeApi.getCompletedStages.mockImplementationOnce(
      () => new Promise((resolve) => (release = () => resolve([]))),
    )
    renderStage(<StageCompletionButton stage={2} />, { clientId: client.id })
    expect(screen.getByRole('button', { name: 'סמן כהושלם' })).toBeDisabled()

    release()
    await waitFor(() => expect(screen.getByRole('button', { name: 'סמן כהושלם' })).toBeEnabled())
  })

  it('shows the saved completion state', async () => {
    const client = fakeApi.__seedClient()
    await fakeApi.markStageComplete(client.id, 3)
    renderStage(<StageCompletionButton stage={3} />, { clientId: client.id })
    expect(await screen.findByRole('button', { name: 'שלב הושלם' })).toBeEnabled()
  })

  it('toggles completion, persists it and reports the change', async () => {
    const client = fakeApi.__seedClient()
    const onChange = vi.fn()
    const user = userEvent.setup()
    const { remount } = renderStage(
      <StageCompletionButton stage={2} onCompletionChange={onChange} />,
      { clientId: client.id },
    )
    const button = await screen.findByRole('button', { name: 'סמן כהושלם' })
    await waitFor(() => expect(button).toBeEnabled())

    await user.click(button)
    expect(await screen.findByRole('button', { name: 'שלב הושלם' })).toBeInTheDocument()
    expect(onChange).toHaveBeenLastCalledWith(true)
    expect(await fakeApi.getCompletedStages(client.id)).toEqual([2])

    remount()
    expect(await screen.findByRole('button', { name: 'שלב הושלם' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'שלב הושלם' }))
    expect(await screen.findByRole('button', { name: 'סמן כהושלם' })).toBeInTheDocument()
    expect(await fakeApi.getCompletedStages(client.id)).toEqual([])
  })

  it('alerts and keeps the previous state when saving fails', async () => {
    const alertMock = vi.fn()
    vi.stubGlobal('alert', alertMock)
    const client = fakeApi.__seedClient()
    fakeApi.markStageComplete.mockRejectedValueOnce(new Error('network'))
    const onChange = vi.fn()
    const user = userEvent.setup()
    renderStage(<StageCompletionButton stage={1} onCompletionChange={onChange} />, {
      clientId: client.id,
    })
    const button = await screen.findByRole('button', { name: 'סמן כהושלם' })
    await waitFor(() => expect(button).toBeEnabled())

    await user.click(button)

    await waitFor(() => expect(alertMock).toHaveBeenCalledWith('שגיאה בעדכון סטטוס השלב'))
    expect(screen.getByRole('button', { name: 'סמן כהושלם' })).toBeEnabled()
    expect(onChange).not.toHaveBeenCalled()
    expect(await fakeApi.getCompletedStages(client.id)).toEqual([])
  })
})
