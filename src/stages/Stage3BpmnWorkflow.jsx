import { useRef, useState } from 'react'
import { Workflow } from 'lucide-react'
import BpmnModelerCanvas from '../components/BpmnModeler.jsx'
import BpmnLevelTemplate, { MAX_ACTORS, MIN_ACTORS } from '../components/BpmnLevelTemplate.jsx'
import StageCompletionButton from '../components/StageCompletionButton.jsx'
import { useStageData } from '../hooks/useStageData.js'
import { STAGE_BPMN } from '../constants/stages.js'
import { EMPTY_BPMN_XML } from '../lib/bpmn-defaults.js'
import { createDefaultActorNames, generateSwimlaneGridXml } from '../lib/bpmn-templates.js'

function parseActorNames(raw) {
  try {
    const parsed = JSON.parse(raw)
    if (
      Array.isArray(parsed) &&
      parsed.length >= MIN_ACTORS &&
      parsed.length <= MAX_ACTORS &&
      parsed.every((name) => typeof name === 'string')
    ) {
      return parsed
    }
  } catch {
    // missing or malformed → defaults
  }
  return createDefaultActorNames(4)
}

export default function Stage3BpmnWorkflow({ clientId }) {
  const modelerRef = useRef(null)
  const [diagramHasActors, setDiagramHasActors] = useState(false)

  const { stageData, isLoading, updateField } = useStageData(clientId, STAGE_BPMN)

  const bpmnXml = stageData.bpmn_xml || ''
  const processName = stageData.process_name || ''
  const processDescription = stageData.process_description || ''
  const bottomNotes = stageData.bpmn_bottom_notes || ''
  const actorNames = parseActorNames(stageData.bpmn_actor_names)

  const refreshActorState = () => {
    setDiagramHasActors(modelerRef.current?.hasActors() ?? false)
  }

  const handleApplyTemplate = async (config) => {
    try {
      const xml = generateSwimlaneGridXml({
        processName,
        actorNames: config.actorNames,
        bottomNotes: config.bottomNotes || bottomNotes,
      })
      await modelerRef.current?.importDiagram(xml)
      refreshActorState()
    } catch {
      alert('יצירת התבנית נכשלה')
    }
  }

  const handleAddActorToDiagram = (actorName) => {
    const added = modelerRef.current?.addActor(actorName) ?? false
    if (added) refreshActorState()
    return added
  }

  // The modeler only mounts after the load finished, so it imports the saved diagram.
  if (isLoading) {
    return (
      <div className="stage-page">
        <p style={{ color: 'var(--text-secondary)' }}>טוען עורך תהליכים...</p>
      </div>
    )
  }

  return (
    <div className="stage-page stage-page--wide">
      <div className="mb-6">
        <div className="flex items-center gap-3 mb-2">
          <div className="empty-state__icon" style={{ width: '2.5rem', height: '2.5rem', marginBottom: 0 }}>
            <Workflow size={20} style={{ color: 'var(--accent)' }} />
          </div>
          <div>
            <h1 className="stage-title">מיפוי תהליך עסקי</h1>
            <p className="stage-subtitle">שלב 3 — בניית תרשים BPMN לתהליכי העסק</p>
          </div>
        </div>
      </div>

      <BpmnLevelTemplate
        processName={processName}
        bottomNotes={bottomNotes}
        actorNames={actorNames}
        onProcessNameChange={(name) => updateField('process_name', name)}
        onBottomNotesChange={(notes) => updateField('bpmn_bottom_notes', notes)}
        onActorNamesChange={(names) => updateField('bpmn_actor_names', JSON.stringify(names))}
        onApplyTemplate={handleApplyTemplate}
        onAddActorToDiagram={handleAddActorToDiagram}
        diagramHasActors={diagramHasActors}
      />

      <div className="glass-card p-5 mb-6">
        <label className="field-label" htmlFor="stage3-process-description">תיאור קצר (פנימי)</label>
        <input
          id="stage3-process-description"
          type="text"
          className="input-field"
          value={processDescription}
          onChange={(e) => updateField('process_description', e.target.value)}
          placeholder="מה התהליך מכסה ומי מעורב?"
        />
        <p className="text-xs mt-3" style={{ color: 'var(--text-muted)' }}>
          גרור <strong>Task</strong> לאזור השמאלי הפנוי. לשם — לחיצה כפולה. הטור הימני = לקוח / נייד / שירות / GPT (ניתן להוסיף ערוצים).
        </p>
      </div>

      <BpmnModelerCanvas
        ref={modelerRef}
        key={clientId}
        xml={bpmnXml || EMPTY_BPMN_XML}
        onReady={refreshActorState}
        onChange={(xml) => {
          updateField('bpmn_xml', xml)
          refreshActorState()
        }}
      />

      <div className="mt-8 flex justify-center">
        <StageCompletionButton stage={STAGE_BPMN} />
      </div>
    </div>
  )
}
