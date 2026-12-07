import { useId, useState } from 'react'
import { Plus, Minus, Layers, Columns3 } from 'lucide-react'

export const MIN_ACTORS = 1
export const MAX_ACTORS = 8

/** Actor names are owned (and persisted) by the parent: `actorNames` + `onActorNamesChange`. */
export default function BpmnLevelTemplate({
  processName,
  bottomNotes,
  actorNames,
  onProcessNameChange,
  onBottomNotesChange,
  onActorNamesChange,
  onApplyTemplate,
  onAddActorToDiagram,
  diagramHasActors,
}) {
  const [newActorName, setNewActorName] = useState('')
  const id = useId()

  const addActor = () => {
    if (actorNames.length >= MAX_ACTORS) return
    onActorNamesChange([...actorNames, `ערוץ ${actorNames.length + 1}`])
  }

  const removeActor = () => {
    if (actorNames.length <= MIN_ACTORS) return
    onActorNamesChange(actorNames.slice(0, -1))
  }

  const updateActorName = (index, value) => {
    onActorNamesChange(actorNames.map((name, i) => (i === index ? value : name)))
  }

  const handleApplyTemplate = () => {
    const trimmedActors = actorNames.map((n) => n.trim()).filter(Boolean)
    if (trimmedActors.length < MIN_ACTORS) {
      alert('נדרש לפחות ערוץ אחד בטור הימני')
      return
    }

    const confirmed = window.confirm('יצירת תבנית תחליף את מבנה התרשים הנוכחי. להמשיך?')
    if (!confirmed) return

    onApplyTemplate({
      actorNames: trimmedActors,
      bottomNotes,
    })
  }

  const handleAddActorToDiagram = () => {
    const name = newActorName.trim() || `ערוץ ${actorNames.length + 1}`
    const added = onAddActorToDiagram(name)
    if (added) {
      onActorNamesChange([...actorNames, name])
      setNewActorName('')
    } else {
      alert('לא נמצא טור ערוצים. צור תבנית קודם.')
    }
  }

  return (
    <div className="glass-card p-5 mb-6 space-y-4">
      <div className="flex items-center gap-2">
        <Layers size={18} style={{ color: 'var(--accent)' }} />
        <h3 className="font-semibold" style={{ color: 'var(--text-primary)' }}>
          תבנית תרשים
        </h3>
      </div>

      <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
        קנבס פתוח משמאל לבניית התהליך + טור ימני לערוצים/גורמים. גרור Tasks מהפאלטה לאזור השמאלי.
      </p>

      <div>
        <label className="field-label" htmlFor={`${id}-process-name`}>שם התהליך</label>
        <input
          id={`${id}-process-name`}
          type="text"
          className="input-field"
          value={processName}
          onChange={(e) => onProcessNameChange(e.target.value)}
          placeholder="לדוגמה: תהליך שירות לקוח"
        />
      </div>

      <div className="space-y-2" role="group" aria-labelledby={`${id}-actors`}>
        <span id={`${id}-actors`} className="field-label flex items-center gap-1">
          <Columns3 size={14} />
          טור ימני — ערוצים / גורמים
        </span>
        {actorNames.map((name, index) => (
          <div key={index} className="flex items-center gap-2">
            <span className="text-xs font-semibold w-6 text-center flex-shrink-0" style={{ color: 'var(--text-muted)' }}>
              {index + 1}
            </span>
            <input
              type="text"
              className="input-field"
              value={name}
              onChange={(e) => updateActorName(index, e.target.value)}
              placeholder={`ערוץ ${index + 1}`}
              aria-label={`ערוץ ${index + 1}`}
            />
          </div>
        ))}
        <div className="flex gap-2 pt-1">
          <button type="button" className="btn-secondary" onClick={addActor} disabled={actorNames.length >= MAX_ACTORS} style={{ padding: '0.4rem 0.75rem', fontSize: '0.75rem' }}>
            <Plus size={12} /> ערוץ
          </button>
          <button type="button" className="btn-secondary" onClick={removeActor} disabled={actorNames.length <= MIN_ACTORS} style={{ padding: '0.4rem 0.75rem', fontSize: '0.75rem' }} aria-label="−">
            <Minus size={12} />
          </button>
        </div>
      </div>

      <div>
        <label className="field-label" htmlFor={`${id}-notes`}>תיבת הערות בתחתית התרשים</label>
        <textarea
          id={`${id}-notes`}
          className="input-field"
          rows={2}
          value={bottomNotes}
          onChange={(e) => onBottomNotesChange(e.target.value)}
          placeholder="תיאור השירות, זמנים, כללים..."
        />
      </div>

      <button type="button" className="btn-primary" onClick={handleApplyTemplate}>
        <Layers size={16} />
        צור תבנית על הקנבס
      </button>

      {diagramHasActors && (
        <div className="flex flex-wrap items-end gap-2 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
          <div className="flex-1 min-w-[200px]">
            <label className="field-label" htmlFor={`${id}-new-actor`}>הוסף ערוץ לטור הימני</label>
            <input
              id={`${id}-new-actor`}
              type="text"
              className="input-field"
              value={newActorName}
              onChange={(e) => setNewActorName(e.target.value)}
              placeholder={`ערוץ ${actorNames.length + 1}`}
            />
          </div>
          <button type="button" className="btn-secondary" onClick={handleAddActorToDiagram} style={{ marginBottom: '1px' }}>
            <Plus size={14} />
            הוסף ערוץ
          </button>
        </div>
      )}
    </div>
  )
}
