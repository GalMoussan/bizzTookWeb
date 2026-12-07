import SectionAccordion from '../components/SectionAccordion.jsx'
import ScaleSelector from '../components/ScaleSelector.jsx'
import OutputPanel from '../components/OutputPanel.jsx'
import StageCompletionButton from '../components/StageCompletionButton.jsx'
import GenerateButton from '../components/GenerateButton.jsx'
import ErrorBanner from '../components/ErrorBanner.jsx'
import { TextAreaField, TextInputField } from '../components/Fields.jsx'
import { useStageData } from '../hooks/useStageData.js'
import { useGeneration } from '../hooks/useGeneration.js'
import { STAGE_DISCOVERY } from '../constants/stages.js'

const SECTIONS = [
  {
    title: 'א. פתיחה והיכרות',
    items: [
      ['area', 'biz_desc', 'ספר/י בקצרה על העסק — מה עושים ולמי?'],
      ['input', 'biz_age', 'כמה זמן העסק קיים?'],
      ['area', 'biz_day', 'איך נראה היום שלך כבעל/ת העסק?'],
      ['area', 'team_structure', 'מבנה הצוות — לבד / תפקידים?'],
      ['area', 'main_challenge', 'האתגר המרכזי בניהול העסק היום'],
    ],
  },
  {
    title: 'ב. פגישות ושיחות',
    items: [
      ['area', 'meeting_types', 'אילו סוגי פגישות מתקיימות? (מכירה / שירות / ניהול / ספקים / צוות)'],
      ['input', 'meeting_format', 'באיזה פורמט? (זום / פרונטלי / טלפון)'],
      ['area', 'meeting_sensitive', 'האם יש מידע רגיש שאסור להקליט?'],
      ['area', 'meeting_post', 'מה קורה אחרי פגישה? האם יוצא תוצר?'],
      ['input', 'meeting_count', 'כמה פגישות משמעותיות בשבוע?'],
      ['input', 'meeting_time_weekly', 'כמה זמן על סיכומים + פולואפ בשבוע?'],
      ['scale', 'scale_meetings', 'חשיבות לשיפור ההתנהלות סביב פגישות (1–5)'],
    ],
  },
  {
    title: 'ג. סביבת עבודה וכלים',
    items: [
      ['area', 'tools_daily', 'כלים בשימוש יומיומי (Gmail / Sheets / Drive / CRM / אחר)'],
      ['input', 'google_workspace_user', 'האם יש משתמש ארגוני בגוגל (דומיין אישי)?'],
      ['area', 'ai_subscription', 'האם יש מנוי בתשלום לכלי AI? באיזה תדירות?'],
      ['area', 'data_scatter', 'תחושת פיזור מידע בין כלים?'],
      ['input', 'email_sheets_hours', 'כמה שעות בשבוע על מיילים? ועל קבצים/טבלאות?'],
      ['scale', 'scale_tools', 'חשיבות לייעול הכלים (1–5)'],
    ],
  },
  {
    title: 'ד. תהליכים תפעוליים',
    items: [
      ['area', 'recurring_processes', 'תהליכים חוזרים בעסק (קליטת לקוח / לידים / אדמין)'],
      ['area', 'heavy_processes', "אילו תהליכים מרגישים 'כבדים'?"],
      ['area', 'process_triggers', 'האם יש טריגרים: מייל / שיטס / יומן / טופס / מסמך חדש?'],
      ['input', 'ops_hours_weekly', 'שעות שבועיות על ניהול תפעולי ואדמין'],
      ['scale', 'scale_ops', 'חשיבות לייעול הניהול (1–5)'],
    ],
  },
  {
    title: 'ה. משימות ספציפיות גוזלות זמן',
    items: [
      ['area', 'heavy_task_desc', 'משימה אחת שגוזלת הכי הרבה זמן'],
      ['input', 'heavy_task_type', 'אופי המשימה (כתיבה / ניסוח / סיכום / ניתוח)'],
      ['input', 'heavy_task_frequency', 'האם חוזרת? כמה שעות בשבוע?'],
      ['scale', 'scale_task', 'חשיבות לשיפור המשימה (1–5)'],
    ],
  },
  {
    title: 'ו. מוכנות ושיתוף פעולה',
    items: [
      ['scale', 'scale_digital_comfort', 'רמת נוחות עם כלים דיגיטליים (1–5)', 'first'],
      ['area', 'sensitive_data', 'האם יש מידע רגיש שלא לעלות למודל?'],
      ['area', 'dont_happen', 'מה חשוב שלא יקרה בתהליך?'],
    ],
  },
]

const ROI_CATEGORIES = [
  { key: 'meetings', label: 'פגישות ושיחות' },
  { key: 'ops', label: 'ניהול תפעולי' },
  { key: 'email', label: 'עבודה עם מיילים' },
  { key: 'sheets', label: 'עבודה עם טבלאות' },
  { key: 'manual', label: 'משימות ידניות חוזרות' },
  { key: 'specific', label: 'משימה ספציפית' },
]

export default function Stage1Discovery({ clientId }) {
  const { stageData, scaleData, updateField, updateScale } = useStageData(clientId, STAGE_DISCOVERY)
  const { generatedDoc, isGenerating, error, generate } = useGeneration(
    clientId,
    STAGE_DISCOVERY,
    'discovery_summary',
  )

  const handleGenerate = () => generate(async () => ({ stageData, scaleData }))

  const renderItem = ([kind, key, label, variant]) => {
    if (kind === 'scale') {
      return (
        <div key={key} className={variant === 'first' ? undefined : 'pt-2'}>
          <ScaleSelector
            label={label}
            value={scaleData[key] || null}
            onChange={(v) => updateScale(key, v)}
          />
        </div>
      )
    }
    const Field = kind === 'area' ? TextAreaField : TextInputField
    return (
      <Field
        key={key}
        label={label}
        value={stageData[key] || ''}
        onChange={(v) => updateField(key, v)}
      />
    )
  }

  return (
    <div className="stage-page">
      <div className="mb-8">
        <h2 className="stage-title mb-2">שיחת היכרות</h2>
        <p className="stage-subtitle">שלב 1 — היכרות עם העסק, תהליכים ואתגרים</p>
      </div>

      {SECTIONS.map((section, i) => (
        <SectionAccordion key={section.title} title={section.title} defaultOpen={i === 0}>
          <div className="space-y-4">{section.items.map(renderItem)}</div>
        </SectionAccordion>
      ))}

      <div className="mt-8">
        <h3 className="text-lg font-semibold mb-4" style={{ color: 'var(--text-primary)' }}>
          טבלת חיסכון בזמן (ROI)
        </h3>

        <div className="roi-table">
          <div className="roi-table__header">
            <div>קטגוריה</div>
            <div>תיאור</div>
            <div>שעות/שבוע</div>
            <div>חשיבות</div>
            <div>פוטנציאל</div>
          </div>

          {ROI_CATEGORIES.map((cat) => (
            <div key={cat.key} className="roi-table__row">
              <div className="text-sm font-medium">{cat.label}</div>
              <div>
                <textarea
                  aria-label={`${cat.label} — תיאור`}
                  value={stageData[`roi_${cat.key}_desc`] || ''}
                  onChange={(e) => updateField(`roi_${cat.key}_desc`, e.target.value)}
                  rows={2}
                  className="roi-input resize-none"
                  placeholder="תיאור..."
                />
              </div>
              <div>
                <input
                  type="text"
                  aria-label={`${cat.label} — שעות/שבוע`}
                  value={stageData[`roi_${cat.key}_hours`] || ''}
                  onChange={(e) => updateField(`roi_${cat.key}_hours`, e.target.value)}
                  className="roi-input text-center"
                  placeholder="0"
                />
              </div>
              <div className="flex items-center justify-center">
                <ScaleSelector
                  ariaLabel={`${cat.label} — חשיבות`}
                  value={scaleData[`roi_${cat.key}_imp`] || null}
                  onChange={(v) => updateScale(`roi_${cat.key}_imp`, v)}
                  size="small"
                />
              </div>
              <div className="flex items-center justify-center">
                <ScaleSelector
                  ariaLabel={`${cat.label} — פוטנציאל`}
                  value={scaleData[`roi_${cat.key}_pot`] || null}
                  onChange={(v) => updateScale(`roi_${cat.key}_pot`, v)}
                  size="small"
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-8 flex justify-center">
        <GenerateButton
          large
          label="ייצר סיכום שיחת היכרות"
          onClick={handleGenerate}
          isGenerating={isGenerating}
        />
      </div>

      {error && (
        <div className="mt-4">
          <ErrorBanner error={error} />
        </div>
      )}

      {(generatedDoc || isGenerating) && (
        <div className="mt-8">
          <OutputPanel content={generatedDoc} isLoading={isGenerating} />
        </div>
      )}

      <div className="mt-8 flex justify-center">
        <StageCompletionButton stage={STAGE_DISCOVERY} />
      </div>
    </div>
  )
}
