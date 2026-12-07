import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import ClientSidebar, { getInitials } from '../../../src/components/ClientSidebar.jsx'
import * as saveQueue from '../../../src/lib/saveQueue.js'
import * as fakeApi from '../../fakes/fakeApi.js'

vi.mock('../../../src/lib/api.js', () => import('../../fakes/fakeApi.js'))

let downloads

beforeEach(() => {
  fakeApi.__reset()
  saveQueue.__resetForTests()
  downloads = []
  URL.createObjectURL = vi.fn(() => 'blob:mock')
  URL.revokeObjectURL = vi.fn()
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function click() {
    downloads.push(this.download)
  })
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

function renderSidebar(props = {}) {
  const onClientSelect = vi.fn()
  const onSettingsClick = vi.fn()
  const onSignOut = vi.fn()
  const utils = render(
    <ClientSidebar
      activeClientId={null}
      onClientSelect={onClientSelect}
      onSettingsClick={onSettingsClick}
      onSignOut={onSignOut}
      {...props}
    />,
  )
  return { ...utils, onClientSelect, onSettingsClick, onSignOut }
}

function rowNames() {
  return screen.getAllByTestId('client-row').map((row) => row.querySelector('.font-semibold').textContent)
}

describe('getInitials', () => {
  it('uses the first letter of the first two words, else the first two characters', () => {
    expect(getInitials('דנה כהן לוי')).toBe('דכ')
    expect(getInitials('  רון   שמש ')).toBe('רש')
    expect(getInitials('מיכל')).toBe('מי')
  })
})

describe('ClientSidebar', () => {
  it('lists clients (most recently updated first) with initials and business name', async () => {
    fakeApi.__seedClient('דנה כהן', 'מאפייה')
    fakeApi.__seedClient('רון', '')
    renderSidebar()

    await waitFor(() => expect(rowNames()).toEqual(['רון', 'דנה כהן']))
    const [ron, dana] = screen.getAllByTestId('client-row')
    expect(within(dana).getByText('דכ')).toBeInTheDocument()
    expect(within(dana).getByText('מאפייה')).toBeInTheDocument()
    expect(within(ron).getByText('רו')).toBeInTheDocument()
  })

  it('marks the active client and selects another one on click', async () => {
    const a = fakeApi.__seedClient('א')
    const b = fakeApi.__seedClient('ב')
    const user = userEvent.setup()
    const { onClientSelect } = renderSidebar({ activeClientId: a.id })

    const activeButton = await screen.findByRole('button', { name: /^א/, current: true })
    await user.click(activeButton)
    expect(onClientSelect).not.toHaveBeenCalled()

    await user.click(screen.getByRole('button', { name: /^ב/ }))
    expect(onClientSelect).toHaveBeenCalledWith(b.id)
  })

  it('creates a client, prepends it to the list and selects it', async () => {
    fakeApi.__seedClient('קיים')
    const user = userEvent.setup()
    const { onClientSelect } = renderSidebar()
    await waitFor(() => expect(rowNames()).toEqual(['קיים']))

    await user.click(screen.getByRole('button', { name: 'לקוח חדש' }))
    const dialog = screen.getByRole('dialog', { name: 'לקוח חדש' })
    const submit = within(dialog).getByRole('button', { name: 'צור לקוח' })
    expect(submit).toBeDisabled()

    await user.type(within(dialog).getByLabelText('שם הלקוח'), '  חדש  ')
    await user.type(within(dialog).getByLabelText('שם העסק'), 'עסק')
    await user.click(submit)

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(fakeApi.createClient).toHaveBeenCalledWith('חדש', 'עסק')
    expect(rowNames()).toEqual(['חדש', 'קיים'])
    const created = fakeApi.__state().clients.find((c) => c.name === 'חדש')
    expect(onClientSelect).toHaveBeenCalledWith(created.id)
  })

  it('cancel closes the create dialog without creating', async () => {
    const user = userEvent.setup()
    renderSidebar()
    await user.click(screen.getByRole('button', { name: 'לקוח חדש' }))
    await user.click(screen.getByRole('button', { name: 'ביטול' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(fakeApi.createClient).not.toHaveBeenCalled()
  })

  it('deleting the active client selects the first REMAINING client (B7)', async () => {
    fakeApi.__seedClient('ישן')
    const middle = fakeApi.__seedClient('אמצעי')
    const newest = fakeApi.__seedClient('חדש')
    const user = userEvent.setup()
    const { onClientSelect } = renderSidebar({ activeClientId: newest.id })
    await waitFor(() => expect(rowNames()).toEqual(['חדש', 'אמצעי', 'ישן']))

    await user.click(screen.getByRole('button', { name: 'מחק לקוח חדש' }))
    const dialog = screen.getByRole('dialog', { name: 'מחק לקוח?' })
    expect(dialog).toHaveTextContent('האם אתה בטוח שברצונך למחוק את חדש?')
    await user.click(within(dialog).getByRole('button', { name: 'מחק' }))

    await waitFor(() => expect(rowNames()).toEqual(['אמצעי', 'ישן']))
    expect(onClientSelect).toHaveBeenCalledTimes(1)
    expect(onClientSelect).toHaveBeenCalledWith(middle.id)
    expect(fakeApi.__state().clients.map((c) => c.name)).toEqual(['ישן', 'אמצעי'])
  })

  it('deleting the only client selects null', async () => {
    const only = fakeApi.__seedClient('יחיד')
    const user = userEvent.setup()
    const { onClientSelect } = renderSidebar({ activeClientId: only.id })
    await user.click(await screen.findByRole('button', { name: 'מחק לקוח יחיד' }))
    await user.click(screen.getByRole('button', { name: 'מחק' }))

    await waitFor(() => expect(onClientSelect).toHaveBeenCalledWith(null))
    expect(screen.queryAllByTestId('client-row')).toHaveLength(0)
  })

  it('deleting a non-active client keeps the selection', async () => {
    const active = fakeApi.__seedClient('פעיל')
    fakeApi.__seedClient('אחר')
    const user = userEvent.setup()
    const { onClientSelect } = renderSidebar({ activeClientId: active.id })
    await user.click(await screen.findByRole('button', { name: 'מחק לקוח אחר' }))
    await user.click(screen.getByRole('button', { name: 'מחק' }))

    await waitFor(() => expect(rowNames()).toEqual(['פעיל']))
    expect(onClientSelect).not.toHaveBeenCalled()
  })

  it('cancelling delete keeps the client', async () => {
    fakeApi.__seedClient('נשאר')
    const user = userEvent.setup()
    renderSidebar()
    await user.click(await screen.findByRole('button', { name: 'מחק לקוח נשאר' }))
    await user.click(screen.getByRole('button', { name: 'ביטול' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(fakeApi.deleteClient).not.toHaveBeenCalled()
    expect(rowNames()).toEqual(['נשאר'])
  })

  it('export button downloads the client JSON', async () => {
    const client = fakeApi.__seedClient('דנה')
    const user = userEvent.setup()
    const { onClientSelect } = renderSidebar()
    await user.click(await screen.findByRole('button', { name: 'יצוא נתוני לקוח דנה' }))

    await waitFor(() => expect(downloads).toHaveLength(1))
    expect(downloads[0]).toMatch(/^דנה_\d{4}-\d{2}-\d{2}\.json$/)
    expect(fakeApi.exportClientData).toHaveBeenCalledWith(client.id)
    expect(onClientSelect).not.toHaveBeenCalled()
  })

  it('alerts when the export fails', async () => {
    const alertMock = vi.fn()
    vi.stubGlobal('alert', alertMock)
    fakeApi.__seedClient('דנה')
    fakeApi.exportClientData.mockRejectedValueOnce(new Error('boom'))
    const user = userEvent.setup()
    renderSidebar()
    await user.click(await screen.findByRole('button', { name: 'יצוא נתוני לקוח דנה' }))

    await waitFor(() => expect(alertMock).toHaveBeenCalledWith('יצוא הנתונים נכשל'))
    expect(downloads).toHaveLength(0)
  })

  it('settings button calls onSettingsClick', async () => {
    const user = userEvent.setup()
    const { onSettingsClick } = renderSidebar()
    await user.click(screen.getByRole('button', { name: 'הגדרות' }))
    expect(onSettingsClick).toHaveBeenCalledTimes(1)
  })

  it('shows the user email and a sign-out button that calls onSignOut', async () => {
    const user = userEvent.setup()
    const { onSignOut } = renderSidebar({ userEmail: 'dana@example.com' })
    expect(screen.getByText('dana@example.com')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'התנתק' }))
    expect(onSignOut).toHaveBeenCalledTimes(1)
  })

  it('hides the sign-out row without a user email', () => {
    renderSidebar()
    expect(screen.queryByRole('button', { name: 'התנתק' })).toBeNull()
  })
})
