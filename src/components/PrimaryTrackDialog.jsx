import { useEffect, useId } from 'react'

export const PRIMARY_TRACK_OPTIONS = [
  { value: 'timeless', label: 'Timeless' },
  { value: 'gws', label: 'Google Workspace' },
  { value: 'agent', label: 'סוכן / אפליקציה' },
]

export function primaryTrackLabel(value) {
  return PRIMARY_TRACK_OPTIONS.find((o) => o.value === value)?.label || ''
}

/** Modal asking for the primary track when the consultant picks `שילוב`. */
export default function PrimaryTrackDialog({ open, value, onSelect, onCancel }) {
  const titleId = useId()

  useEffect(() => {
    if (!open) return undefined
    const onKey = (e) => {
      if (e.key === 'Escape') onCancel()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onCancel])

  if (!open) return null

  return (
    <div className="modal-overlay" onClick={onCancel}>
      <div
        className="modal-content"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id={titleId} className="text-xl font-semibold mb-4" style={{ color: 'var(--text-primary)' }}>
          בחר את המסלול העיקרי לאפיון
        </h2>
        <div className="flex gap-2 flex-wrap mb-4">
          {PRIMARY_TRACK_OPTIONS.map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => onSelect(option.value)}
              className={`solution-pill ${value === option.value ? 'solution-pill--selected' : ''}`}
              style={{ flex: 'none', padding: '0.625rem 1.25rem' }}
            >
              {option.label}
            </button>
          ))}
        </div>
        <div className="flex justify-end">
          <button type="button" onClick={onCancel} className="btn-secondary">
            ביטול
          </button>
        </div>
      </div>
    </div>
  )
}
