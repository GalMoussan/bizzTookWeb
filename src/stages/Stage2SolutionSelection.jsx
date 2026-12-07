import { useCallback, useEffect, useState } from 'react'
import { useStageData, readStageData, readScales } from '../hooks/useStageData.js'
import { useGeneration } from '../hooks/useGeneration.js'
import { STAGE_DISCOVERY, STAGE_SOLUTION } from '../constants/stages.js'
import OutputPanel from '../components/OutputPanel.jsx'
import StageCompletionButton from '../components/StageCompletionButton.jsx'
import GenerateButton from '../components/GenerateButton.jsx'
import ErrorBanner from '../components/ErrorBanner.jsx'
import { TextAreaField } from '../components/Fields.jsx'
import PrimaryTrackDialog, { primaryTrackLabel } from '../components/PrimaryTrackDialog.jsx'

const ELIGIBILITY_OPTIONS = [
  { value: 'not_eligible', label: 'לא עומד' },
  { value: 'partial', label: 'חלקית' },
  { value: 'eligible', label: 'עומד' },
]

const SOLUTION_OPTIONS = ['Timeless', 'GWS Automations', 'Agent/App', 'שילוב']
const COMBINATION = 'שילוב'

export default function Stage2SolutionSelection({ clientId }) {
  const { stageData, updateField } = useStageData(clientId, STAGE_SOLUTION)
  const { generatedDoc, isLoadingDoc, isGenerating, error, generate } = useGeneration(
    clientId,
    STAGE_SOLUTION,
    'solution_selection',
  )
  const [stage1Data, setStage1Data] = useState({})
  const [dialogOpen, setDialogOpen] = useState(false)

  useEffect(() => {
    let cancelled = false
    readStageData(clientId, STAGE_DISCOVERY)
      .then((data) => {
        if (!cancelled) setStage1Data(data)
      })
      .catch((err) => console.error('Failed to load stage 1 data:', err))
    return () => {
      cancelled = true
    }
  }, [clientId])

  const timelessEligibility = stageData.timeless_eligibility || 'not_eligible'
  const gwsEligibility = stageData.gws_eligibility || 'not_eligible'
  const agentEligibility = stageData.agent_eligibility || 'eligible'
  const solutionChoice = stageData.solution_choice || ''

  const meetingCount = parseInt(stage1Data.meeting_count || '0')
  const googleWorkspaceUser = stage1Data.google_workspace_user || ''

  const handleSolutionClick = (option) => {
    if (option === COMBINATION) setDialogOpen(true)
    else updateField('solution_choice', option)
  }

  const handleTrackSelect = (track) => {
    updateField('solution_choice', COMBINATION)
    updateField('primary_track', track)
    setDialogOpen(false)
  }

  const closeDialog = useCallback(() => setDialogOpen(false), [])

  const handleGenerate = () =>
    generate(async () => {
      const stage1 = await readStageData(clientId, STAGE_DISCOVERY)
      return {
        stageData: {
          ...stage1,
          ...stageData,
          timeless_eligibility: timelessEligibility,
          gws_eligibility: gwsEligibility,
          agent_eligibility: agentEligibility,
        },
        scaleData: await readScales(clientId),
      }
    })

  return (
    <div className="stage-page">
      <div className="mb-8">
        <h1 className="stage-title mb-2">בחירת פתרון</h1>
        <p className="stage-subtitle">שלב 2 — סינון לפי תנאי סף ובחירת הפתרון המרכזי</p>
      </div>

      {/* Section A: Eligibility Cards */}
      <div className="mb-8">
        <h2 className="text-xl font-semibold mb-4" style={{ color: 'var(--text-primary)' }}>
          א. סינון לפי תנאי סף
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <EligibilityCard
            title="Timeless"
            eligibility={timelessEligibility}
            onEligibilityChange={(value) => updateField('timeless_eligibility', value)}
            notes={stageData.timeless_notes || ''}
            onNotesChange={(value) => updateField('timeless_notes', value)}
            autoHint={
              meetingCount < 5 ? { type: 'warning', text: '⚠ נפח פגישות נמוך לסף Timeless' } : undefined
            }
          />
          <EligibilityCard
            title="GWS Automations"
            eligibility={gwsEligibility}
            onEligibilityChange={(value) => updateField('gws_eligibility', value)}
            notes={stageData.gws_notes || ''}
            onNotesChange={(value) => updateField('gws_notes', value)}
            autoHint={
              googleWorkspaceUser === 'לא'
                ? { type: 'warning', text: '⚠ אין משתמש ארגוני — האוטומציות מוגבלות' }
                : undefined
            }
          />
          <EligibilityCard
            title="Agent / App"
            eligibility={agentEligibility}
            onEligibilityChange={(value) => updateField('agent_eligibility', value)}
            notes={stageData.agent_notes || ''}
            onNotesChange={(value) => updateField('agent_notes', value)}
            autoHint={{ type: 'info', text: '✓ ברירת מחדל רחבה' }}
          />
        </div>
      </div>

      {/* Section B: Solution Choice */}
      <div className="mb-8">
        <h2 className="text-xl font-semibold mb-4" style={{ color: 'var(--text-primary)' }}>
          ב. בחירת פתרון מרכזי
        </h2>

        <div className="space-y-4">
          <div role="group" aria-labelledby="stage2-solution-label">
            <span
              id="stage2-solution-label"
              className="block text-sm font-medium mb-2"
              style={{ color: 'var(--text-secondary)' }}
            >
              הפתרון המרכזי
            </span>
            <div className="flex gap-2 flex-wrap">
              {SOLUTION_OPTIONS.map((option) => (
                <button
                  key={option}
                  type="button"
                  aria-pressed={solutionChoice === option}
                  onClick={() => handleSolutionClick(option)}
                  className={`solution-pill ${solutionChoice === option ? 'solution-pill--selected' : ''}`}
                  style={{ flex: 'none', padding: '0.625rem 1.25rem' }}
                >
                  {option}
                </button>
              ))}
            </div>
            {solutionChoice === COMBINATION && (
              <div className="hint-info mt-3 flex items-center gap-3">
                <span>מסלול עיקרי: {primaryTrackLabel(stageData.primary_track)}</span>
                <button
                  type="button"
                  onClick={() => setDialogOpen(true)}
                  className="underline text-sm"
                  style={{ color: 'var(--accent)' }}
                >
                  שנה
                </button>
              </div>
            )}
          </div>

          <TextAreaField
            label="נימוק הבחירה"
            value={stageData.choice_reason || ''}
            onChange={(value) => updateField('choice_reason', value)}
            placeholder="למה בחרת בפתרון הזה?"
            rows={4}
          />
          <TextAreaField
            label="מה נדרש מבעל העסק לפני התחלה?"
            value={stageData.client_requirements || ''}
            onChange={(value) => updateField('client_requirements', value)}
            placeholder="גישות, מידע, הכנות..."
            rows={4}
          />
        </div>
      </div>

      <div className="mb-8 space-y-3">
        <GenerateButton label="צור מסמך בחירת פתרון" onClick={handleGenerate} isGenerating={isGenerating} />
        <ErrorBanner error={error} />
      </div>

      {(generatedDoc || isLoadingDoc) && <OutputPanel content={generatedDoc} isLoading={isLoadingDoc} />}

      <div className="mt-8 flex justify-center">
        <StageCompletionButton stage={STAGE_SOLUTION} />
      </div>

      <PrimaryTrackDialog
        open={dialogOpen}
        value={solutionChoice === COMBINATION ? stageData.primary_track : undefined}
        onSelect={handleTrackSelect}
        onCancel={closeDialog}
      />
    </div>
  )
}

function EligibilityCard({ title, eligibility, onEligibilityChange, notes, onNotesChange, autoHint }) {
  return (
    <div className="glass-card p-5">
      <h3 className="font-bold mb-4" style={{ color: 'var(--text-primary)' }}>
        {title}
      </h3>

      <div className="flex gap-2 mb-3" role="group" aria-label={title}>
        {ELIGIBILITY_OPTIONS.map((option) => (
          <button
            key={option.value}
            type="button"
            aria-pressed={eligibility === option.value}
            onClick={() => onEligibilityChange(option.value)}
            className={`solution-pill ${eligibility === option.value ? 'solution-pill--selected' : ''}`}
          >
            {option.label}
          </button>
        ))}
      </div>

      {autoHint && (
        <div className={`mb-3 ${autoHint.type === 'warning' ? 'hint-warning' : 'hint-info'}`}>
          {autoHint.text}
        </div>
      )}

      <TextAreaField
        label="הערות"
        value={notes}
        onChange={onNotesChange}
        placeholder="הערות נוספות..."
        rows={3}
      />
    </div>
  )
}
