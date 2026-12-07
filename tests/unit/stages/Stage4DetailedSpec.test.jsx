import { act, fireEvent, screen, waitFor } from '@testing-library/react'
import Stage4DetailedSpec from '../../../src/stages/Stage4DetailedSpec.jsx'
import { renderStage } from '../../helpers/renderStage.jsx'
import * as fakeApi from '../../fakes/fakeApi.js'
import * as saveQueue from '../../../src/lib/saveQueue.js'

vi.mock('../../../src/lib/api.js', () => import('../../fakes/fakeApi.js'))

beforeEach(() => {
  fakeApi.__reset()
  saveQueue.__resetForTests()
})

const settle = () => act(() => new Promise((r) => setTimeout(r, 0)))

const TAB = { timeless: 'Timeless', gws: 'Google Workspace', agent: 'סוכן / אפליקציה' }

const FIELDS = [
  ['timeless', 'tl_meeting_types', 'סוגי פגישות שה-Agent יופעל עליהן'],
  ['timeless', 'tl_trigger', 'הטריגר להפעלת Timeless'],
  ['timeless', 'tl_filter', 'האם כל פגישה מופעלת, או רק מסוג מסוים?'],
  ['timeless', 'tl_approval', 'האם נדרש אישור אנושי לפני שיצא פלט?'],
  ['timeless', 'tl_summary_structure', 'סיכום פנימי — מבנה נדרש'],
  ['timeless', 'tl_followup_format', 'פולואפ ללקוח — פורמט ותזמון'],
  ['timeless', 'tl_tasks_definition', 'משימות — מה נחשב משימה? לאן הולכת?'],
  ['timeless', 'tl_insights', 'תובנות — מה חשוב לזהות?'],
  ['timeless', 'tl_tone', 'טון ושפה של המסמכים'],
  ['timeless', 'tl_actions', 'פעולות אוטומטיות לאחר פגישה'],
  ['timeless', 'tl_tools', 'כלים מעורבים'],
  ['timeless', 'tl_kpis', 'KPIs — מה מגדיר הצלחה?'],
  ['timeless', 'tl_limits', 'גבולות — מה Timeless לא צריך לעשות?'],
  ['gws', 'gws_source_of_truth', 'מאגר האמת'],
  ['gws', 'gws_entities', 'ישויות עיקריות + שדה ID לכל אחת'],
  ['gws', 'gws_schema', 'מבנה טבלאות / גיליונות'],
  ['gws', 'gws_trigger', 'הטריגר'],
  ['gws', 'gws_true_false', 'תנאי TRUE / FALSE + לוגיקה'],
  ['gws', 'gws_workflow_steps', 'שלבי הזרימה Step by Step'],
  ['gws', 'gws_actions', 'פעולות אוטומטיות (Gmail / Drive / Sheets)'],
  ['gws', 'gws_outputs', 'פלטים סופיים'],
  ['gws', 'gws_approval_flow', 'תהליך אישור (אם נדרש)'],
  ['gws', 'gws_appsheet_needed', 'האם נדרש ממשק עבודה?'],
  ['gws', 'gws_views', 'מסכים (Views) נדרשים'],
  ['gws', 'gws_action_buttons', 'כפתורי פעולה'],
  ['gws', 'gws_roles', 'הרשאות ותפקידים'],
  ['agent', 'ag_main_action', 'הפעולה המרכזית של הפתרון'],
  ['agent', 'ag_user_context', 'מי המשתמש? באיזו סביבה?'],
  ['agent', 'ag_kpis', "KPIs + מה ה'אסון' להימנע?"],
  ['agent', 'ag_inputs', 'קלטים'],
  ['agent', 'ag_outputs', 'פלט'],
  ['agent', 'ag_tone_dna', 'טון וסגנון (DNA)'],
  ['agent', 'ag_constants_vars', 'קבועים מול משתנים'],
  ['agent', 'ag_limits', 'גבולות גזרה'],
  ['agent', 'ag_good_examples', 'דוגמאות לתוצר מוצלח'],
  ['agent', 'ag_raw_materials', 'חומרי גלם זמינים'],
  ['agent', 'ag_edge_cases', 'מקרי קצה'],
]

async function mount(client) {
  const view = renderStage(<Stage4DetailedSpec clientId={client.id} />, { clientId: client.id })
  await settle()
  return view
}

const tab = (track) => screen.getByRole('tab', { name: TAB[track] })

describe('Stage4DetailedSpec', () => {
  it.each(FIELDS)('persists %s field %s after remount', async (track, key, label) => {
    const client = fakeApi.__seedClient()
    const view = await mount(client)
    fireEvent.click(tab(track))
    fireEvent.change(screen.getByLabelText(label), { target: { value: `ערך ${key}` } })
    await saveQueue.flush()

    expect(await fakeApi.getStageData(client.id, 4)).toEqual({ [key]: `ערך ${key}` })
    view.remount()
    await settle()
    fireEvent.click(tab(track))
    expect(screen.getByLabelText(label)).toHaveValue(`ערך ${key}`)
  })

  it('persists the agent_type pill after remount', async () => {
    const client = fakeApi.__seedClient()
    const view = await mount(client)
    fireEvent.click(tab('agent'))
    fireEvent.click(screen.getByRole('button', { name: 'ניתוח קבצים' }))
    await saveQueue.flush()

    expect(await fakeApi.getStageData(client.id, 4)).toEqual({ agent_type: 'ניתוח קבצים' })
    view.remount()
    await settle()
    fireEvent.click(tab('agent'))
    expect(screen.getByRole('button', { name: 'ניתוח קבצים' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('renders hints and row counts from the inventory', async () => {
    const client = fakeApi.__seedClient()
    await mount(client)
    expect(screen.getByText('ביומן / ידני / תיוג')).toBeInTheDocument()
    expect(screen.getByLabelText('הטריגר להפעלת Timeless')).toHaveAttribute('rows', '2')
    expect(screen.getByLabelText('כלים מעורבים')).toHaveAttribute('rows', '4')
    fireEvent.click(tab('gws'))
    expect(screen.getByLabelText('שלבי הזרימה Step by Step')).toHaveAttribute('rows', '6')
  })

  it.each([
    [{ solution_choice: 'Timeless' }, 'timeless'],
    [{ solution_choice: 'GWS Automations' }, 'gws'],
    [{ solution_choice: 'Agent/App' }, 'agent'],
    [{ solution_choice: 'שילוב', primary_track: 'GWS Automations' }, 'gws'],
    [{ solution_choice: 'שילוב', primary_track: 'Agent/App' }, 'agent'],
    [{ solution_choice: 'שילוב' }, 'timeless'],
    [{}, 'timeless'],
  ])('auto-selects the track from stage 2 %o → %s', async (stage2, expected) => {
    const client = fakeApi.__seedClient()
    for (const [k, v] of Object.entries(stage2)) fakeApi.__seedField(client.id, 2, k, v)
    await mount(client)
    await waitFor(() => expect(tab(expected)).toHaveAttribute('aria-selected', 'true'))
    const label = { timeless: 'Timeless', gws: 'GWS', agent: 'Agent' }[expected]
    expect(screen.getByRole('button', { name: `צור מסמך אפיון ${label}` })).toBeInTheDocument()
  })

  it('shows the saved doc for each track tab', async () => {
    const client = fakeApi.__seedClient()
    fakeApi.__seedDoc(client.id, 4, 'detailed_spec_timeless', 'מסמך טיימלס')
    fakeApi.__seedDoc(client.id, 4, 'detailed_spec_agent', 'מסמך סוכן')
    await mount(client)

    expect(await screen.findByText('מסמך טיימלס')).toBeInTheDocument()
    fireEvent.click(tab('agent'))
    expect(await screen.findByText('מסמך סוכן')).toBeInTheDocument()
    expect(screen.queryByText('מסמך טיימלס')).not.toBeInTheDocument()
    fireEvent.click(tab('gws'))
    await waitFor(() => expect(screen.queryByText('מסמך סוכן')).not.toBeInTheDocument())
  })

  it('generates with merged stage data, active_track and scales, saving per track', async () => {
    const client = fakeApi.__seedClient('דנה', 'סטודיו')
    fakeApi.__seedField(client.id, 1, 'biz_desc', 'תיאור')
    fakeApi.__seedField(client.id, 2, 'solution_choice', 'GWS Automations')
    fakeApi.__seedScale(client.id, 'scale_meetings', 3)
    await mount(client)
    await waitFor(() => expect(tab('gws')).toHaveAttribute('aria-selected', 'true'))

    fireEvent.change(screen.getByLabelText('הטריגר'), { target: { value: 'טופס' } })
    fireEvent.click(screen.getByRole('button', { name: 'צור מסמך אפיון GWS' }))

    await waitFor(() => expect(fakeApi.generateDoc).toHaveBeenCalledTimes(1))
    expect(fakeApi.generateDoc.mock.calls[0][0]).toMatchObject({
      clientId: client.id,
      stage: 4,
      clientName: 'דנה',
      businessName: 'סטודיו',
      stageData: {
        biz_desc: 'תיאור',
        solution_choice: 'GWS Automations',
        gws_trigger: 'טופס',
        active_track: 'gws',
      },
      scaleData: { scale_meetings: 3 },
    })
    expect(await screen.findByText('מסמך שלב 4 עבור דנה')).toBeInTheDocument()
    expect(await fakeApi.getLatestDoc(client.id, 4, 'detailed_spec_gws')).toBe('מסמך שלב 4 עבור דנה')
  })

  it('shows an inline error and keeps the saved doc when generation fails', async () => {
    const client = fakeApi.__seedClient()
    fakeApi.__seedDoc(client.id, 4, 'detailed_spec_timeless', 'מסמך קודם')
    fakeApi.generateDoc.mockRejectedValueOnce(new Error('נכשל'))
    await mount(client)
    await screen.findByText('מסמך קודם')

    fireEvent.click(screen.getByRole('button', { name: 'צור מסמך אפיון Timeless' }))
    expect(await screen.findByText(/נכשל/)).toBeInTheDocument()
    expect(screen.getByText('מסמך קודם')).toBeInTheDocument()
  })
})
