import { describe, it, expect } from 'vitest'
import { buildPrompt, mapAnthropicError } from '../../../api/_lib/prompts.js'

const STAGE1_FIELDS = [
  'biz_desc', 'biz_age', 'biz_day', 'team_structure', 'main_challenge',
  'meeting_types', 'meeting_format', 'meeting_sensitive', 'meeting_post', 'meeting_count',
  'meeting_time_weekly', 'tools_daily', 'google_workspace_user', 'ai_subscription',
  'data_scatter', 'email_sheets_hours', 'recurring_processes', 'heavy_processes',
  'process_triggers', 'ops_hours_weekly', 'heavy_task_desc', 'heavy_task_type',
  'heavy_task_frequency', 'sensitive_data', 'dont_happen',
]
const STAGE1_SCALES = ['scale_meetings', 'scale_tools', 'scale_ops', 'scale_task', 'scale_digital_comfort']
const ROI_CATS = ['meetings', 'ops', 'email', 'sheets', 'manual', 'specific']

const TIMELESS = [
  'tl_meeting_types', 'tl_trigger', 'tl_filter', 'tl_approval', 'tl_summary_structure',
  'tl_followup_format', 'tl_tasks_definition', 'tl_insights', 'tl_tone', 'tl_actions',
  'tl_tools', 'tl_kpis', 'tl_limits',
]
const GWS = [
  'gws_source_of_truth', 'gws_entities', 'gws_schema', 'gws_trigger', 'gws_true_false',
  'gws_workflow_steps', 'gws_actions', 'gws_outputs', 'gws_approval_flow',
  'gws_appsheet_needed', 'gws_views', 'gws_action_buttons', 'gws_roles',
]
const AGENT = [
  'agent_type', 'ag_main_action', 'ag_user_context', 'ag_kpis', 'ag_inputs', 'ag_outputs',
  'ag_tone_dna', 'ag_constants_vars', 'ag_limits', 'ag_good_examples', 'ag_raw_materials',
  'ag_edge_cases',
]

const sentinel = (key) => `«${key}»`
const sentinels = (keys) => Object.fromEntries(keys.map((k) => [k, sentinel(k)]))

function expectAll(prompt, keys) {
  for (const k of keys) expect(prompt, k).toContain(sentinel(k))
}

describe('buildPrompt', () => {
  it('stage 1 includes every field, scale and ROI value (B5)', () => {
    const roiFields = ROI_CATS.flatMap((c) => [`roi_${c}_desc`, `roi_${c}_hours`])
    const stageData = sentinels([...STAGE1_FIELDS, ...roiFields])
    const scaleData = {}
    STAGE1_SCALES.forEach((k, i) => (scaleData[k] = i + 1))
    ROI_CATS.forEach((c, i) => {
      scaleData[`roi_${c}_imp`] = (i % 5) + 1
      scaleData[`roi_${c}_pot`] = ((i + 2) % 5) + 1
    })
    const prompt = buildPrompt(1, 'דנה', 'עסק', stageData, scaleData)

    expect(prompt).toContain('לקוח בשם דנה מעסק "עסק"')
    expectAll(prompt, [...STAGE1_FIELDS, ...roiFields])
    expect(prompt).toContain(`- חשיבות לשיפור: 1/5`)
    expect(prompt).toContain(`- נוחות דיגיטלית: 5/5`)
    const lines = prompt.split('\n')
    ROI_CATS.forEach((c) => {
      const line = lines.find((l) => l.includes(sentinel(`roi_${c}_hours`)))
      expect(line).toContain(`חשיבות ${scaleData[`roi_${c}_imp`]}/5`)
      expect(line).toContain(`פוטנציאל ${scaleData[`roi_${c}_pot`]}/5`)
      expect(line).toContain(`| תיאור: ${sentinel(`roi_${c}_desc`)}`)
    })
  })

  it('stage 1 meetings ROI reads roi_meetings_imp/pot, not roi_meet_* (B5)', () => {
    const prompt = buildPrompt(1, 'a', 'b', {}, { roi_meet_imp: 2, roi_meetings_imp: 4, roi_meetings_pot: 3 })
    expect(prompt).toContain("- פגישות: 0 שע' | חשיבות 4/5 | פוטנציאל 3/5 | תיאור: ")
  })

  it('stage 1 uses placeholders for missing data', () => {
    const prompt = buildPrompt(1, 'a', 'b', {}, {})
    expect(prompt).toContain('- תיאור: לא צוין')
    expect(prompt).toContain('- חשיבות לשיפור: לא דורג/5')
  })

  it('stage 2 includes eligibility, notes (B6), choice, reason and requirements', () => {
    const keys = [
      'timeless_eligibility', 'timeless_notes', 'gws_eligibility', 'gws_notes',
      'agent_eligibility', 'agent_notes', 'solution_choice', 'choice_reason', 'client_requirements',
    ]
    const prompt = buildPrompt(2, 'דנה', 'עסק', sentinels(keys), {})
    expectAll(prompt, keys)
    expect(prompt).toContain(`- GWS Automations: ${sentinel('gws_eligibility')} - ${sentinel('gws_notes')}`)
    expect(prompt).not.toContain('מסלול עיקרי')
  })

  it('stage 2 adds the primary-track line right after the choice when שילוב', () => {
    const prompt = buildPrompt(2, 'a', 'b', { solution_choice: 'שילוב', primary_track: 'gws' }, {})
    expect(prompt).toContain('הפתרון שנבחר: שילוב\n- מסלול עיקרי (בשילוב): gws\nנימוק הבחירה:')
  })

  it.each([
    ['timeless', TIMELESS, 'ל-Timeless'],
    ['gws', GWS, 'ל-Google Workspace Automations'],
    ['agent', AGENT, 'ל-Agent/App'],
  ])('stage 4 %s track includes every key', (track, keys, title) => {
    const prompt = buildPrompt(4, 'a', 'b', { ...sentinels(keys), active_track: track }, {})
    expect(prompt).toContain(title)
    expectAll(prompt, keys)
  })

  it('stage 4 defaults to the timeless track', () => {
    expect(buildPrompt(4, 'a', 'b', {}, {})).toContain('ל-Timeless')
  })

  it('stage 5 counts checklist_items (B12) and includes delivery fields', () => {
    const keys = ['delivery_achieved', 'delivery_future', 'delivery_checkin_date']
    const prompt = buildPrompt(5, 'a', 'b', { ...sentinels(keys), checklist_items: '[0,3,7]' }, { checklist_1: 1 })
    expectAll(prompt, keys)
    expect(prompt).toContain('- פריטים שהושלמו: 3/15')
  })

  it.each([[undefined], ['not json'], ['{}']])('stage 5 counts 0 for checklist_items=%s', (raw) => {
    const stageData = raw === undefined ? {} : { checklist_items: raw }
    expect(buildPrompt(5, 'a', 'b', stageData, {})).toContain('- פריטים שהושלמו: 0/15')
  })

  it.each([3, 0, 6, '1'])('throws for unsupported stage %s', (stage) => {
    expect(() => buildPrompt(stage, 'a', 'b', {}, {})).toThrow('Invalid stage')
  })
})

describe('mapAnthropicError', () => {
  it.each([
    [{ status: 401 }, 502, 'מפתח API לא תקין. בדוק את ההגדרות.'],
    [{ status: 429 }, 429, 'חריגה ממגבלת הקצב. נסה שוב בעוד מספר רגעים.'],
    [{ status: 503 }, 502, 'שגיאה בשירות Anthropic. נסה שוב מאוחר יותר.'],
    [{ status: 400, message: 'bad' }, 502, 'יצירת המסמך נכשלה: bad'],
    [new Error('boom'), 502, 'יצירת המסמך נכשלה: boom'],
  ])('maps %o', (err, status, error) => {
    expect(mapAnthropicError(err)).toEqual({ status, error })
  })
})
