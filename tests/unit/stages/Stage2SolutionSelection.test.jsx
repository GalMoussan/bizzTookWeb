import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import Stage2SolutionSelection from '../../../src/stages/Stage2SolutionSelection.jsx'
import { renderStage } from '../../helpers/renderStage.jsx'
import * as fakeApi from '../../fakes/fakeApi.js'
import * as saveQueue from '../../../src/lib/saveQueue.js'

vi.mock('../../../src/lib/api.js', () => import('../../fakes/fakeApi.js'))

beforeEach(() => {
  fakeApi.__reset()
  saveQueue.__resetForTests()
})

const card = (title) => screen.getByRole('group', { name: title })
const pill = (title, label) => within(card(title)).getByRole('button', { name: label })
const choice = (label) => within(screen.getByRole('group', { name: 'הפתרון המרכזי' })).getByRole('button', { name: label })
const notesOf = (title) => within(card(title).parentElement).getByLabelText('הערות')

async function setup(seed = () => {}) {
  const client = fakeApi.__seedClient()
  seed(client.id)
  const view = renderStage(<Stage2SolutionSelection clientId={client.id} />, { clientId: client.id })
  await screen.findByText('בחירת פתרון')
  await waitFor(() => expect(fakeApi.getStageData).toHaveBeenCalledWith(client.id, 1))
  return { client, view }
}

describe('Stage2SolutionSelection', () => {
  it('persists every stage-2 key across a remount', async () => {
    const { client, view } = await setup()
    fireEvent.click(pill('Timeless', 'עומד'))
    fireEvent.click(pill('GWS Automations', 'חלקית'))
    fireEvent.click(pill('Agent / App', 'לא עומד'))
    fireEvent.change(notesOf('Timeless'), { target: { value: 'הערה 1' } })
    fireEvent.change(notesOf('GWS Automations'), { target: { value: 'הערה 2' } })
    fireEvent.change(notesOf('Agent / App'), { target: { value: 'הערה 3' } })
    fireEvent.change(screen.getByLabelText('נימוק הבחירה'), { target: { value: 'נימוק' } })
    fireEvent.change(screen.getByLabelText('מה נדרש מבעל העסק לפני התחלה?'), { target: { value: 'גישות' } })
    fireEvent.click(choice('שילוב'))
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Google Workspace' }))
    await act(() => saveQueue.flush())

    expect(await fakeApi.getStageData(client.id, 2)).toEqual({
      timeless_eligibility: 'eligible',
      gws_eligibility: 'partial',
      agent_eligibility: 'not_eligible',
      timeless_notes: 'הערה 1',
      gws_notes: 'הערה 2',
      agent_notes: 'הערה 3',
      choice_reason: 'נימוק',
      client_requirements: 'גישות',
      solution_choice: 'שילוב',
      primary_track: 'gws',
    })

    view.remount()
    await waitFor(() => expect(screen.getByLabelText('נימוק הבחירה')).toHaveValue('נימוק'))
    expect(pill('Timeless', 'עומד')).toHaveAttribute('aria-pressed', 'true')
    expect(pill('GWS Automations', 'חלקית')).toHaveAttribute('aria-pressed', 'true')
    expect(pill('Agent / App', 'לא עומד')).toHaveAttribute('aria-pressed', 'true')
    expect(notesOf('Agent / App')).toHaveValue('הערה 3')
    expect(screen.getByText('מסלול עיקרי: Google Workspace')).toBeInTheDocument()
  })

  it('shows warnings from stage-1 data', async () => {
    await setup((id) => {
      fakeApi.__seedField(id, 1, 'meeting_count', '3')
      fakeApi.__seedField(id, 1, 'google_workspace_user', 'לא')
    })
    expect(await screen.findByText('⚠ נפח פגישות נמוך לסף Timeless')).toBeInTheDocument()
    expect(screen.getByText('⚠ אין משתמש ארגוני — האוטומציות מוגבלות')).toBeInTheDocument()
    expect(screen.getByText('✓ ברירת מחדל רחבה')).toBeInTheDocument()
  })

  it('hides warnings when stage-1 data passes the thresholds', async () => {
    await setup((id) => {
      fakeApi.__seedField(id, 1, 'meeting_count', '12')
      fakeApi.__seedField(id, 1, 'google_workspace_user', 'כן')
    })
    await waitFor(() => expect(screen.queryByText('⚠ נפח פגישות נמוך לסף Timeless')).not.toBeInTheDocument())
    expect(screen.queryByText('⚠ אין משתמש ארגוני — האוטומציות מוגבלות')).not.toBeInTheDocument()
    expect(screen.getByText('✓ ברירת מחדל רחבה')).toBeInTheDocument()
  })

  it('displays default eligibilities and sends them as effective values', async () => {
    const { client } = await setup((id) => {
      fakeApi.__seedField(id, 1, 'biz_desc', 'מאפייה')
      fakeApi.__seedField(id, 2, 'choice_reason', 'כי')
      fakeApi.__seedScale(id, 'scale_tools', 4)
    })
    await waitFor(() => expect(screen.getByLabelText('נימוק הבחירה')).toHaveValue('כי'))
    expect(pill('Timeless', 'לא עומד')).toHaveAttribute('aria-pressed', 'true')
    expect(pill('GWS Automations', 'לא עומד')).toHaveAttribute('aria-pressed', 'true')
    expect(pill('Agent / App', 'עומד')).toHaveAttribute('aria-pressed', 'true')

    fireEvent.click(screen.getByRole('button', { name: /צור מסמך בחירת פתרון/ }))
    await waitFor(() => expect(fakeApi.generateDoc).toHaveBeenCalledTimes(1))
    const arg = fakeApi.generateDoc.mock.calls[0][0]
    expect(arg.clientId).toBe(client.id)
    expect(arg.stage).toBe(2)
    expect(arg.stageData).toEqual({
      biz_desc: 'מאפייה',
      choice_reason: 'כי',
      timeless_eligibility: 'not_eligible',
      gws_eligibility: 'not_eligible',
      agent_eligibility: 'eligible',
    })
    expect(arg.scaleData).toEqual({ scale_tools: 4 })
  })

  it('cancelling the שילוב dialog keeps the previous choice; שנה reopens it', async () => {
    const { client } = await setup()
    fireEvent.click(choice('Timeless'))
    fireEvent.click(choice('שילוב'))
    const dialog = screen.getByRole('dialog', { name: 'בחר את המסלול העיקרי לאפיון' })
    fireEvent.click(within(dialog).getByRole('button', { name: 'ביטול' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(choice('Timeless')).toHaveAttribute('aria-pressed', 'true')
    await act(() => saveQueue.flush())
    expect((await fakeApi.getStageData(client.id, 2)).solution_choice).toBe('Timeless')

    fireEvent.click(choice('שילוב'))
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'סוכן / אפליקציה' }))
    expect(screen.getByText('מסלול עיקרי: סוכן / אפליקציה')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'שנה' }))
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Timeless' }))
    expect(screen.getByText('מסלול עיקרי: Timeless')).toBeInTheDocument()
    await act(() => saveQueue.flush())
    const saved = await fakeApi.getStageData(client.id, 2)
    expect(saved.solution_choice).toBe('שילוב')
    expect(saved.primary_track).toBe('timeless')
  })
})
