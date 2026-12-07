import { useId } from 'react'

/** Labelled textarea (label is linked via htmlFor/id). */
export function TextAreaField({ label, hint, value, onChange, rows = 3, placeholder, className = 'input-field' }) {
  const id = useId()
  const hintId = `${id}-hint`
  return (
    <div>
      <label
        htmlFor={id}
        className="field-label"
        style={{ marginBottom: hint ? '0.25rem' : undefined }}
      >
        {label}
      </label>
      {hint && (
        <p id={hintId} className="text-xs mb-2" style={{ color: 'var(--text-muted)' }}>
          {hint}
        </p>
      )}
      <textarea
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        rows={rows}
        placeholder={placeholder}
        aria-describedby={hint ? hintId : undefined}
        className={className}
      />
    </div>
  )
}

/** Labelled single-line text input (label is linked via htmlFor/id). */
export function TextInputField({ label, value, onChange, placeholder, className = 'input-field' }) {
  const id = useId()
  return (
    <div>
      <label htmlFor={id} className="field-label">
        {label}
      </label>
      <input
        id={id}
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={className}
      />
    </div>
  )
}
