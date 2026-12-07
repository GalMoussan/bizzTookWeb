import { screen, fireEvent, waitFor } from '@testing-library/react'
import { renderStage } from '../../helpers/renderStage.jsx'
import Stage5Delivery from '../../../src/stages/Stage5Delivery.jsx'

vi.mock('../../../src/lib/api.js', () => import('../../fakes/fakeApi.js'))
import * as fakeApi from '../../fakes/fakeApi.js'
import * as saveQueue from '../../../src/lib/saveQueue.js'

beforeEach(() => {
  fakeApi.__reset()
  saveQueue.__resetForTests()
})

const fieldValue = (clientId, key) =>
  fakeApi.__state().stageData.find((r) => r.client_id === clientId && r.stage === 5 && r.field_key === key)
    ?.field_value

const item = (name) => screen.getByRole('button', { name: new RegExp(name) })

async function setup() {
  const client = fakeApi.__seedClient()
  const view = renderStage(<Stage5Delivery clientId={client.id} />, { clientId: client.id })
  await screen.findByText('0 / 15 הושלמו')
  return { client, view }
}

describe('Stage5Delivery', () => {
  it('persists checklist toggles as a JSON index array and restores them after remount', async () => {
    const { client, view } = await setup()
    fireEvent.click(item('הוקלט וידאו הדרכה'))
    fireEvent.click(item('הכרתי את העסק'))
    expect(screen.getByText('2 / 15 הושלמו')).toBeInTheDocument()
    fireEvent.click(item('הוקלט וידאו הדרכה'))
    fireEvent.click(item('הועברו גישות'))
    await saveQueue.flush()
    expect(fieldValue(client.id, 'checklist_items')).toBe('[0,14]')

    view.remount()
    await screen.findByText('2 / 15 הושלמו')
    expect(item('הכרתי את העסק')).toHaveAttribute('aria-pressed', 'true')
    expect(item('הוקלט וידאו הדרכה')).toHaveAttribute('aria-pressed', 'false')
  })

  it('treats invalid persisted JSON as nothing checked', async () => {
    const client = fakeApi.__seedClient()
    fakeApi.__seedField(client.id, 5, 'checklist_items', 'not json')
    renderStage(<Stage5Delivery clientId={client.id} />, { clientId: client.id })
    expect(await screen.findByText('0 / 15 הושלמו')).toBeInTheDocument()
  })

  it('shows the celebration only when all 15 items are checked', async () => {
    const client = fakeApi.__seedClient()
    fakeApi.__seedField(client.id, 5, 'checklist_items', JSON.stringify([...Array(14).keys()]))
    renderStage(<Stage5Delivery clientId={client.id} />, { clientId: client.id })
    await screen.findByText('14 / 15 הושלמו')
    expect(screen.queryByText('כל הכבוד!')).not.toBeInTheDocument()

    fireEvent.click(item('הועברו גישות'))
    expect(screen.getByText('15 / 15 הושלמו')).toBeInTheDocument()
    expect(screen.getByText('כל הכבוד!')).toBeInTheDocument()
    expect(screen.getByText('השלמת את כל שלבי הייעוץ. הלקוח מוכן למסירה מלאה.')).toBeInTheDocument()

    fireEvent.click(item('הועברו גישות'))
    expect(screen.queryByText('כל הכבוד!')).not.toBeInTheDocument()
  })

  it('persists delivery notes and the check-in date', async () => {
    const { client, view } = await setup()
    fireEvent.change(screen.getByLabelText('מה הושג בתהליך?'), { target: { value: 'חסכנו 10 שעות' } })
    fireEvent.change(screen.getByLabelText('פוטנציאל שיפור עתידי'), { target: { value: 'אוטומציה נוספת' } })
    const date = screen.getByLabelText('תאריך פגישת מעקב')
    expect(date).toHaveAttribute('placeholder', 'לדוגמה: 15.05.2024')
    fireEvent.change(date, { target: { value: '15.05.2024' } })
    await saveQueue.flush()
    expect(fieldValue(client.id, 'delivery_achieved')).toBe('חסכנו 10 שעות')
    expect(fieldValue(client.id, 'delivery_future')).toBe('אוטומציה נוספת')
    expect(fieldValue(client.id, 'delivery_checkin_date')).toBe('15.05.2024')

    view.remount()
    expect(await screen.findByDisplayValue('חסכנו 10 שעות')).toBeInTheDocument()
    expect(screen.getByDisplayValue('15.05.2024')).toBeInTheDocument()
  })

  it('generates a delivery document with stage-2 and stage-5 data', async () => {
    const client = fakeApi.__seedClient('דנה', 'מאפייה')
    fakeApi.__seedField(client.id, 2, 'solution_choice', 'סוכן AI')
    fakeApi.__seedScale(client.id, 'q1', 4)
    renderStage(<Stage5Delivery clientId={client.id} />, { clientId: client.id })
    await screen.findByText('0 / 15 הושלמו')
    fireEvent.click(item('הוקלט וידאו הדרכה'))
    fireEvent.click(screen.getByRole('button', { name: /צור מסמך מסירה/ }))

    expect(await screen.findByText('מסמך שלב 5 עבור דנה')).toBeInTheDocument()
    const payload = fakeApi.generateDoc.mock.calls[0][0]
    expect(payload.stage).toBe(5)
    expect(payload.stageData).toMatchObject({ solution_choice: 'סוכן AI', checklist_items: '[12]' })
    expect(payload.scaleData).toEqual({ q1: 4 })
    const saved = fakeApi.__state().docs.find((d) => d.doc_type === 'delivery_document')
    expect(saved).toMatchObject({ stage: 5, content: 'מסמך שלב 5 עבור דנה' })
  })

  it('shows an error banner and keeps the previous document on failure', async () => {
    const client = fakeApi.__seedClient()
    fakeApi.__seedDoc(client.id, 5, 'delivery_document', 'מסמך קודם')
    fakeApi.generateDoc.mockRejectedValueOnce(new Error('השרת נכשל'))
    renderStage(<Stage5Delivery clientId={client.id} />, { clientId: client.id })
    await screen.findByText('מסמך קודם')
    fireEvent.click(screen.getByRole('button', { name: /צור מסמך מסירה/ }))

    expect(await screen.findByText('השרת נכשל')).toBeInTheDocument()
    await waitFor(() => expect(screen.getByText('מסמך קודם')).toBeInTheDocument())
    expect(fakeApi.__state().docs.filter((d) => d.doc_type === 'delivery_document')).toHaveLength(1)
  })
})
