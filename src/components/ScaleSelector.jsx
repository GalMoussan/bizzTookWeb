import { useId } from 'react'

/** 1–5 rating buttons. Clicking the selected value clears it (`null`). */
export default function ScaleSelector({ value, onChange, label, ariaLabel, size = 'normal' }) {
  const buttonSize = size === 'small' ? 28 : 36
  const labelId = useId()

  const handleClick = (num) => {
    onChange(value === num ? null : num)
  }

  return (
    <div className="flex items-center gap-2">
      {label && (
        <span id={labelId} className="text-sm" style={{ color: 'var(--text-secondary)' }}>
          {label}
        </span>
      )}
      <div
        className="flex gap-1"
        role="group"
        aria-labelledby={label ? labelId : undefined}
        aria-label={label ? undefined : ariaLabel}
      >
        {[1, 2, 3, 4, 5].map((num) => (
          <button
            key={num}
            type="button"
            onClick={() => handleClick(num)}
            aria-pressed={value === num}
            className={`scale-btn ${value === num ? 'scale-btn--selected' : ''}`}
            style={{
              width: `${buttonSize}px`,
              height: `${buttonSize}px`,
              fontSize: size === 'small' ? '12px' : '14px',
            }}
          >
            {num}
          </button>
        ))}
      </div>
    </div>
  )
}
