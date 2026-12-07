import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import Stage1Discovery from '../../../src/stages/Stage1Discovery.jsx'
import { renderStage } from '../../helpers/renderStage.jsx'
import * as fakeApi from '../../fakes/fakeApi.js'
import * as saveQueue from '../../../src/lib/saveQueue.js'

vi.mock('../../../src/lib/api.js', () => import('../../fakes/fakeApi.js'))

beforeEach(() => {
  fakeApi.__reset()
  saveQueue.__resetForTests()
})

const TEXT_FIELDS = [
  ['biz_desc', 'ספר/י בקצרה על העסק — מה עושים ולמי?'],
  ['biz_age', 'כמה זמן העסק קיים?'],
  ['biz_day', 'איך נראה היום שלך כבעל/ת העסק?'],
  ['team_structure', 'מבנה הצוות — לבד / תפקידים?'],
  ['main_challenge', 'האתגר המרכזי בניהול העסק היום'],
  ['meeting_types', 'אילו סוגי פגישות מתקיימות? (מכירה / שירות / ניהול / ספקים / צוות)'],
  ['meeting_format', 'באיזה פורמט? (זום / פרונטלי / טלפון)'],
  ['meeting_sensitive', 'האם יש מידע רגיש שאסור להקליט?'],
  ['meeting_post', 'מה קורה אחרי פגישה? האם יוצא תוצר?'],
  ['meeting_count', 'כמה פגישות משמעותיות בשבוע?'],
  ['meeting_time_weekly', 'כמה זמן על סיכומים + פולואפ בשבוע?'],
  ['tools_daily', 'כלים בשימוש יומיומי (Gmail / Sheets / Drive / CRM / אחר)'],
  ['google_workspace_user', 'האם יש משתמש ארגוני בגוגל (דומיין אישי)?'],
  ['ai_subscription', 'האם יש מנוי בתשלום לכלי AI? באיזה תדירות?'],
  ['data_scatter', 'תחושת פיזור מידע בין כלים?'],
  ['email_sheets_hours', 'כמה שעות בשבוע על מיילים? ועל קבצים/טבלאות?'],
  ['recurring_processes', 'תהליכים חוזרים בעסק (קליטת לקוח / לידים / אדמין)'],
  ['heavy_processes', "אילו תהליכים מרגישים 'כבדים'?"],
  ['process_triggers', 'האם יש טריגרים: מייל / שיטס / יומן / טופס / מסמך חדש?'],
  ['ops_hours_weekly', 'שעות שבועיות על ניהול תפעולי ואדמין'],
  ['heavy_task_desc', 'משימה אחת שגוזלת הכי הרבה זמן'],
  ['heavy_task_type', 'אופי המשימה (כתיבה / ניסוח / סיכום / ניתוח)'],
  ['heavy_task_frequency', 'האם חוזרת? כמה שעות בשבוע?'],
  ['sensitive_data', 'האם יש מידע רגיש שלא לעלות למודל?'],
  ['dont_happen', 'מה חשוב שלא יקרה בתהליך?'],
]

const SCALES = [
  ['scale_meetings', 'חשיבות לשיפור ההתנהלות סביב פגישות (1–5)'],
  ['scale_tools', 'חשיבות לייעול הכלים (1–5)'],
  ['scale_ops', 'חשיבות לייעול הניהול (1–5)'],
  ['scale_task', 'חשיבות לשיפור המשימה (1–5)'],
  ['scale_digital_comfort', 'רמת נוחות עם כלים דיגיטליים (1–5)'],
]

const ROI = [
  ['meetings', 'פגישות ושיחות'],
  ['ops', 'ניהול תפעולי'],
  ['email', 'עבודה עם מיילים'],
  ['sheets', 'עבודה עם טבלאות'],
  ['manual', 'משימות ידניות חוזרות'],
  ['specific', 'משימה ספציפית'],
]
const ROI_TEXT = ROI.flatMap(([cat, label]) => [
  [`roi_${cat}_desc`, `${label} — תיאור`],
  [`roi_${cat}_hours`, `${label} — שעות/שבוע`],
])
const ROI_SCALES = ROI.flatMap(([cat, label]) => [
  [`roi_${cat}_imp`, `${label} — חשיבות`],
  [`roi_${cat}_pot`, `${label} — פוטנציאל`],
])

const fieldsOf = (clientId) =>
  Object.fromEntries(
    fakeApi
      .__state()
      .stageData.filter((r) => r.client_id === clientId && r.stage === 1)
      .map((r) => [r.field_key, r.field_value]),
  )
const scalesOf = (clientId) =>
  Object.fromEntries(
    fakeApi
      .__state()
      .scales.filter((s) => s.client_id === clientId)
      .map((s) => [s.scale_key, s.value]),
  )

async function mount(clientId) {
  const utils = renderStage(<Stage1Discovery clientId={clientId} />, { clientId })
  await waitFor(() => expect(fakeApi.getScales).toHaveBeenCalled())
  await waitFor(() => expect(fakeApi.getLatestDoc).toHaveBeenCalled())
  return utils
}

describe('Stage1Discovery', () => {
  it('writes nothing on mount', async () => {
    const client = fakeApi.__seedClient()
    fakeApi.__seedField(client.id, 1, 'biz_desc', 'קיים')
    await mount(client.id)
    expect(await screen.findByDisplayValue('קיים')).toBeTruthy()
    await saveQueue.flush()
    expect(fakeApi.saveField).not.toHaveBeenCalled()
    expect(fakeApi.saveScale).not.toHaveBeenCalled()
  })

  it('persists every section field, scale and ROI control across a remount', async () => {
    const client = fakeApi.__seedClient()
    const { remount } = await mount(client.id)

    const texts = [...TEXT_FIELDS, ...ROI_TEXT]
    texts.forEach(([key, label]) => {
      fireEvent.change(screen.getByLabelText(label), { target: { value: `ערך ${key}` } })
    })
    const scales = [...SCALES, ...ROI_SCALES]
    scales.forEach(([, label], i) => {
      const group = screen.getByRole('group', { name: label })
      fireEvent.click(within(group).getByRole('button', { name: String((i % 5) + 1) }))
    })

    await saveQueue.flush()
    expect(fieldsOf(client.id)).toEqual(
      Object.fromEntries(texts.map(([key]) => [key, `ערך ${key}`])),
    )
    expect(scalesOf(client.id)).toEqual(
      Object.fromEntries(scales.map(([key], i) => [key, (i % 5) + 1])),
    )
    expect(scalesOf(client.id).roi_meetings_imp).toBe(1)

    remount()
    await waitFor(() =>
      expect(screen.getByLabelText(TEXT_FIELDS[0][1]).value).toBe(`ערך ${TEXT_FIELDS[0][0]}`),
    )
    texts.forEach(([key, label]) => {
      expect(screen.getByLabelText(label).value).toBe(`ערך ${key}`)
    })
    scales.forEach(([, label], i) => {
      const group = screen.getByRole('group', { name: label })
      expect(
        within(group).getByRole('button', { name: String((i % 5) + 1) }).getAttribute('aria-pressed'),
      ).toBe('true')
    })
  })

  it('clicking a selected scale again deletes it', async () => {
    const client = fakeApi.__seedClient()
    fakeApi.__seedScale(client.id, 'roi_meetings_imp', 3)
    await mount(client.id)
    const group = screen.getByRole('group', { name: 'פגישות ושיחות — חשיבות' })
    await waitFor(() =>
      expect(within(group).getByRole('button', { name: '3' }).getAttribute('aria-pressed')).toBe('true'),
    )
    fireEvent.click(within(group).getByRole('button', { name: '3' }))
    await saveQueue.flush()
    expect(scalesOf(client.id)).toEqual({})
  })

  it('generates with this stage data, shows the doc and persists it', async () => {
    const client = fakeApi.__seedClient('דנה', 'מאפייה')
    fakeApi.__seedScale(client.id, 'scale_tools', 4)
    const { remount } = await mount(client.id)
    fireEvent.change(screen.getByLabelText('כמה זמן העסק קיים?'), { target: { value: '5 שנים' } })
    fakeApi.generateDoc.mockImplementationOnce(async () => 'סיכום חדש')

    fireEvent.click(screen.getByRole('button', { name: /ייצר סיכום שיחת היכרות/ }))
    expect(await screen.findByText('סיכום חדש')).toBeTruthy()

    const payload = fakeApi.generateDoc.mock.calls[0][0]
    expect(payload).toMatchObject({
      clientId: client.id,
      stage: 1,
      clientName: 'דנה',
      businessName: 'מאפייה',
      stageData: { biz_age: '5 שנים' },
      scaleData: { scale_tools: 4 },
    })

    remount()
    expect(await screen.findByText('סיכום חדש')).toBeTruthy()
  })

  it('on failure shows the error and keeps the previously saved doc', async () => {
    const client = fakeApi.__seedClient()
    fakeApi.__seedDoc(client.id, 1, 'discovery_summary', 'סיכום קודם')
    await mount(client.id)
    expect(await screen.findByText('סיכום קודם')).toBeTruthy()
    fakeApi.generateDoc.mockImplementationOnce(async () => {
      throw new Error('נכשל')
    })

    fireEvent.click(screen.getByRole('button', { name: /ייצר סיכום שיחת היכרות/ }))
    expect((await screen.findByRole('alert')).textContent).toContain('נכשל')
    expect(screen.getByText('סיכום קודם')).toBeTruthy()
    expect(fakeApi.__state().docs.map((d) => d.content)).toEqual(['סיכום קודם'])
  })
})
