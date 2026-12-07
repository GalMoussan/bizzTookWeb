import { Check } from 'lucide-react'
import { useStageData, readStageData, readScales } from '../hooks/useStageData.js'
import { useGeneration } from '../hooks/useGeneration.js'
import StageCompletionButton from '../components/StageCompletionButton.jsx'
import GenerateButton from '../components/GenerateButton.jsx'
import ErrorBanner from '../components/ErrorBanner.jsx'
import OutputPanel from '../components/OutputPanel.jsx'
import { TextAreaField, TextInputField } from '../components/Fields.jsx'
import { STAGE_DELIVERY, STAGE_SOLUTION } from '../constants/stages.js'

const CHECKLIST_ITEMS = [
  'הכרתי את העסק ואת אופן הפעילות',
  'וידאתי באיזה פלטפורמה הלקוח משתמש',
  'שאלתי על משתמש ארגוני בגוגל',
  'מיפיתי שימוש בפגישות ושיחות',
  'מיפיתי סביבת עבודה וכלים',
  'זיהיתי עומס תפעולי מול עומס קוגניטיבי',
  'מילאתי טבלת חיסכון בזמן במלואה',
  'יש לי נתונים מספקים לבחירת פתרון',
  'בחרתי פתרון מרכזי אחד עם נימוק',
  'שיחת אפיון מפורטת בוצעה',
  'מסמך אפיון אושר על ידי בעל העסק',
  'הפתרון נבנה ונבדק על דאטה אמיתי',
  'הוקלט וידאו הדרכה',
  'בעל העסק הפעיל בעצמו את הפתרון בנוכחותי',
  'הועברו גישות ותיעוד מלא',
]

/** Parses the persisted `checklist_items` JSON; anything invalid → empty set. */
function parseChecked(raw) {
  if (!raw) return new Set()
  try {
    const items = JSON.parse(raw)
    return new Set(Array.isArray(items) ? items.filter((i) => Number.isInteger(i)) : [])
  } catch {
    return new Set()
  }
}

export default function Stage5Delivery({ clientId }) {
  const { stageData, updateField } = useStageData(clientId, STAGE_DELIVERY)
  const { generatedDoc, isLoadingDoc, isGenerating, error, generate } = useGeneration(
    clientId,
    STAGE_DELIVERY,
    'delivery_document',
  )

  const checkedItems = parseChecked(stageData.checklist_items)

  const toggleItem = (index) => {
    const next = new Set(checkedItems)
    if (next.has(index)) next.delete(index)
    else next.add(index)
    updateField('checklist_items', JSON.stringify(Array.from(next)))
  }

  const handleGenerate = () =>
    generate(async () => {
      const [stage2, stage5, scaleData] = await Promise.all([
        readStageData(clientId, STAGE_SOLUTION),
        readStageData(clientId, STAGE_DELIVERY),
        readScales(clientId),
      ])
      return { stageData: { ...stage2, ...stage5 }, scaleData }
    })

  const completedCount = checkedItems.size
  const totalCount = CHECKLIST_ITEMS.length
  const progressPercent = (completedCount / totalCount) * 100

  return (
    <div className="stage-page" style={{ maxWidth: '48rem' }}>
      <div className="mb-8">
        <h1 className="stage-title mb-2">מסירה</h1>
        <p className="stage-subtitle">שלב 5 — רשימת בדיקה לייעוץ מקצועי ומסירה מלאה</p>
      </div>

      <div className="mb-8 glass-card p-5">
        <div className="flex items-center justify-between mb-3">
          <span className="text-sm font-semibold" style={{ color: 'var(--text-secondary)' }}>
            התקדמות
          </span>
          <span className="text-sm font-bold" style={{ color: 'var(--accent)' }}>
            {completedCount} / {totalCount} הושלמו
          </span>
        </div>
        <div className="progress-track">
          <div className="progress-fill" style={{ width: `${progressPercent}%` }} />
        </div>
      </div>

      <div className="mb-8">
        <h2 className="text-xl font-semibold mb-4" style={{ color: 'var(--text-primary)' }}>
          רשימת בדיקה
        </h2>
        <div className="space-y-2">
          {CHECKLIST_ITEMS.map((item, index) => {
            const isChecked = checkedItems.has(index)
            return (
              <button
                key={index}
                type="button"
                aria-pressed={isChecked}
                onClick={() => toggleItem(index)}
                className={`checklist-item ${isChecked ? 'checklist-item--checked' : ''}`}
              >
                <div className={`checklist-checkbox ${isChecked ? 'checklist-checkbox--checked' : ''}`}>
                  {isChecked && <Check size={14} color="white" aria-hidden="true" />}
                </div>
                <span
                  className="flex-1 text-sm"
                  style={{
                    color: isChecked ? 'var(--text-primary)' : 'var(--text-secondary)',
                    textDecoration: isChecked ? 'line-through' : 'none',
                    opacity: isChecked ? 0.7 : 1,
                  }}
                >
                  {index + 1}. {item}
                </span>
              </button>
            )
          })}
        </div>
      </div>

      <div className="space-y-6">
        <h2 className="text-xl font-semibold" style={{ color: 'var(--text-primary)' }}>
          הערות מסירה
        </h2>

        <TextAreaField
          label="מה הושג בתהליך?"
          value={stageData.delivery_achieved || ''}
          onChange={(value) => updateField('delivery_achieved', value)}
          rows={6}
        />

        <TextAreaField
          label="פוטנציאל שיפור עתידי"
          value={stageData.delivery_future || ''}
          onChange={(value) => updateField('delivery_future', value)}
          rows={4}
        />

        <TextInputField
          label="תאריך פגישת מעקב"
          value={stageData.delivery_checkin_date || ''}
          onChange={(value) => updateField('delivery_checkin_date', value)}
          placeholder="לדוגמה: 15.05.2024"
          className="input-field max-w-xs"
        />
      </div>

      {completedCount === totalCount && (
        <div className="celebration-card">
          <div className="text-3xl mb-3">🎉</div>
          <h3 className="text-lg font-bold mb-2" style={{ color: 'var(--accent)' }}>
            כל הכבוד!
          </h3>
          <p style={{ color: 'var(--text-secondary)' }}>
            השלמת את כל שלבי הייעוץ. הלקוח מוכן למסירה מלאה.
          </p>
        </div>
      )}

      <div className="mt-8 space-y-4">
        <GenerateButton label="צור מסמך מסירה" onClick={handleGenerate} isGenerating={isGenerating} />
        <ErrorBanner error={error} />
        <OutputPanel content={generatedDoc} isLoading={isLoadingDoc || isGenerating} />
      </div>

      <div className="mt-8 flex justify-center">
        <StageCompletionButton stage={STAGE_DELIVERY} />
      </div>
    </div>
  )
}
