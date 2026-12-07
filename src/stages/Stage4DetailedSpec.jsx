import { useEffect, useState } from 'react'
import SectionAccordion from '../components/SectionAccordion.jsx'
import OutputPanel from '../components/OutputPanel.jsx'
import StageCompletionButton from '../components/StageCompletionButton.jsx'
import GenerateButton from '../components/GenerateButton.jsx'
import ErrorBanner from '../components/ErrorBanner.jsx'
import { TextAreaField } from '../components/Fields.jsx'
import { useStageData, readStageData, readScales } from '../hooks/useStageData.js'
import { useGeneration } from '../hooks/useGeneration.js'
import { STAGE_DISCOVERY, STAGE_SOLUTION, STAGE_SPEC } from '../constants/stages.js'

const TRACKS = [
  { value: 'timeless', label: 'Timeless', docLabel: 'Timeless' },
  { value: 'gws', label: 'Google Workspace', docLabel: 'GWS' },
  { value: 'agent', label: 'סוכן / אפליקציה', docLabel: 'Agent' },
]

const SOLUTION_TO_TRACK = {
  Timeless: 'timeless',
  'GWS Automations': 'gws',
  'Agent/App': 'agent',
}

const AGENT_TYPES = [
  'אפליקציה (AI Studio)',
  'סוכן שיווק/תוכן',
  'ניתוח קבצים',
  'החלפת משימה ידנית',
  'סוכן ידע',
]

const TIMELESS_SECTIONS = [
  {
    title: 'א. מיפוי פגישות',
    fields: [
      { key: 'tl_meeting_types', label: 'סוגי פגישות שה-Agent יופעל עליהן' },
      { key: 'tl_trigger', label: 'הטריגר להפעלת Timeless', hint: 'ביומן / ידני / תיוג', rows: 2 },
      { key: 'tl_filter', label: 'האם כל פגישה מופעלת, או רק מסוג מסוים?' },
      { key: 'tl_approval', label: 'האם נדרש אישור אנושי לפני שיצא פלט?', rows: 2 },
    ],
  },
  {
    title: 'ב. הגדרת פלטים',
    fields: [
      { key: 'tl_summary_structure', label: 'סיכום פנימי — מבנה נדרש', hint: 'למי / פירוט / מיקום שמירה' },
      { key: 'tl_followup_format', label: 'פולואפ ללקוח — פורמט ותזמון' },
      { key: 'tl_tasks_definition', label: 'משימות — מה נחשב משימה? לאן הולכת?' },
      { key: 'tl_insights', label: 'תובנות — מה חשוב לזהות?' },
      { key: 'tl_tone', label: 'טון ושפה של המסמכים', rows: 2 },
    ],
  },
  {
    title: 'ג. אינטגרציות',
    fields: [
      { key: 'tl_actions', label: 'פעולות אוטומטיות לאחר פגישה' },
      { key: 'tl_tools', label: 'כלים מעורבים' },
      { key: 'tl_kpis', label: 'KPIs — מה מגדיר הצלחה?' },
      { key: 'tl_limits', label: 'גבולות — מה Timeless לא צריך לעשות?' },
    ],
  },
]

const GWS_SECTIONS = [
  {
    title: 'א. מודל נתונים',
    fields: [
      { key: 'gws_source_of_truth', label: 'מאגר האמת', hint: 'Sheets / AppSheet / חיצוני', rows: 2 },
      { key: 'gws_entities', label: 'ישויות עיקריות + שדה ID לכל אחת' },
      { key: 'gws_schema', label: 'מבנה טבלאות / גיליונות' },
    ],
  },
  {
    title: 'ב. זרימת עבודה',
    fields: [
      { key: 'gws_trigger', label: 'הטריגר', rows: 2 },
      { key: 'gws_true_false', label: 'תנאי TRUE / FALSE + לוגיקה' },
      { key: 'gws_workflow_steps', label: 'שלבי הזרימה Step by Step', rows: 6 },
      { key: 'gws_actions', label: 'פעולות אוטומטיות (Gmail / Drive / Sheets)' },
      { key: 'gws_outputs', label: 'פלטים סופיים' },
      { key: 'gws_approval_flow', label: 'תהליך אישור (אם נדרש)' },
    ],
  },
  {
    title: 'ג. AppSheet (אם רלוונטי)',
    fields: [
      { key: 'gws_appsheet_needed', label: 'האם נדרש ממשק עבודה?', rows: 2 },
      { key: 'gws_views', label: 'מסכים (Views) נדרשים' },
      { key: 'gws_action_buttons', label: 'כפתורי פעולה' },
      { key: 'gws_roles', label: 'הרשאות ותפקידים' },
    ],
  },
]

const AGENT_SECTIONS = [
  {
    title: 'א. הגדרת הפתרון',
    agentType: true,
    fields: [
      { key: 'ag_main_action', label: 'הפעולה המרכזית של הפתרון' },
      { key: 'ag_user_context', label: 'מי המשתמש? באיזו סביבה?', rows: 2 },
      { key: 'ag_kpis', label: "KPIs + מה ה'אסון' להימנע?" },
    ],
  },
  {
    title: 'ב. קלט, פלט וטון',
    fields: [
      { key: 'ag_inputs', label: 'קלטים', hint: 'טקסט / מספרים / קבצים / רשימה' },
      { key: 'ag_outputs', label: 'פלט', hint: 'PDF / טקסט / טבלה / מסמך' },
      { key: 'ag_tone_dna', label: 'טון וסגנון (DNA)', hint: '5 מילים שמשתמשים / 5 שלא' },
      { key: 'ag_constants_vars', label: 'קבועים מול משתנים' },
      { key: 'ag_limits', label: 'גבולות גזרה' },
    ],
  },
  {
    title: 'ג. דוגמאות וחומרים',
    fields: [
      { key: 'ag_good_examples', label: 'דוגמאות לתוצר מוצלח' },
      { key: 'ag_raw_materials', label: 'חומרי גלם זמינים' },
      { key: 'ag_edge_cases', label: 'מקרי קצה' },
    ],
  },
]

const SECTIONS_BY_TRACK = { timeless: TIMELESS_SECTIONS, gws: GWS_SECTIONS, agent: AGENT_SECTIONS }

const TRACK_VALUES = new Set(['timeless', 'gws', 'agent'])

function trackFromSolution(stage2) {
  const choice = stage2.solution_choice || ''
  // Stage 2's שילוב dialog stores primary_track as the track value itself.
  if (choice === 'שילוב') {
    return TRACK_VALUES.has(stage2.primary_track) ? stage2.primary_track : 'timeless'
  }
  return SOLUTION_TO_TRACK[choice] || 'timeless'
}

export default function Stage4DetailedSpec({ clientId }) {
  const { stageData, updateField } = useStageData(clientId, STAGE_SPEC)
  const [activeTrack, setActiveTrack] = useState('timeless')
  const { generatedDoc, isLoadingDoc, isGenerating, error, generate } = useGeneration(
    clientId,
    STAGE_SPEC,
    `detailed_spec_${activeTrack}`
  )

  // Auto-select track based on Stage 2 solution choice (tab choice itself isn't persisted)
  useEffect(() => {
    let cancelled = false
    readStageData(clientId, STAGE_SOLUTION)
      .then((data2) => {
        if (!cancelled) setActiveTrack(trackFromSolution(data2))
      })
      .catch((err) => console.error('Failed to load stage 2 data:', err))
    return () => {
      cancelled = true
    }
  }, [clientId])

  const handleGenerate = () =>
    generate(async () => {
      const [stage1Data, stage2Data, scaleData] = await Promise.all([
        readStageData(clientId, STAGE_DISCOVERY),
        readStageData(clientId, STAGE_SOLUTION),
        readScales(clientId),
      ])
      return {
        stageData: { ...stage1Data, ...stage2Data, ...stageData, active_track: activeTrack },
        scaleData,
      }
    })

  const agentType = stageData.agent_type || ''
  const docLabel = TRACKS.find((t) => t.value === activeTrack).docLabel

  return (
    <div className="stage-page">
      <div className="mb-8">
        <h1 className="stage-title mb-2">אפיון מפורט</h1>
        <p className="stage-subtitle">שלב 4 — אפיון מפורט לפי הפתרון שנבחר</p>
      </div>

      <div className="track-tabs" role="tablist">
        {TRACKS.map((track) => (
          <button
            key={track.value}
            type="button"
            role="tab"
            aria-selected={activeTrack === track.value}
            onClick={() => setActiveTrack(track.value)}
            className={`track-tab ${activeTrack === track.value ? 'track-tab--active' : ''}`}
          >
            {track.label}
          </button>
        ))}
      </div>

      <div className="space-y-6" key={activeTrack}>
        {SECTIONS_BY_TRACK[activeTrack].map((section) => (
          <SectionAccordion key={section.title} title={section.title}>
            <div className="space-y-4">
              {section.agentType && (
                <div role="group" aria-labelledby="stage4-agent-type-label">
                  <span
                    id="stage4-agent-type-label"
                    className="block text-sm font-medium mb-2"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    סוג Agent
                  </span>
                  <div className="flex gap-2 flex-wrap">
                    {AGENT_TYPES.map((option) => (
                      <button
                        key={option}
                        type="button"
                        aria-pressed={agentType === option}
                        onClick={() => updateField('agent_type', option)}
                        className={`solution-pill ${agentType === option ? 'solution-pill--selected' : ''}`}
                        style={{ flex: 'none' }}
                      >
                        {option}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {section.fields.map((field) => (
                <TextAreaField
                  key={field.key}
                  label={field.label}
                  hint={field.hint}
                  rows={field.rows ?? 4}
                  value={stageData[field.key] || ''}
                  onChange={(v) => updateField(field.key, v)}
                />
              ))}
            </div>
          </SectionAccordion>
        ))}
      </div>

      <div className="mb-8 mt-8">
        <ErrorBanner error={error} />
        <GenerateButton
          label={`צור מסמך אפיון ${docLabel}`}
          onClick={handleGenerate}
          isGenerating={isGenerating}
        />
      </div>

      {(generatedDoc || isLoadingDoc) && <OutputPanel content={generatedDoc} isLoading={isLoadingDoc} />}

      <div className="mt-8 flex justify-center">
        <StageCompletionButton stage={STAGE_SPEC} />
      </div>
    </div>
  )
}
