import { useId, useState } from 'react'
import { ChevronDown } from 'lucide-react'

export default function SectionAccordion({ title, badge, children, defaultOpen = false }) {
  const [isOpen, setIsOpen] = useState(defaultOpen)
  const panelId = useId()

  return (
    <div className="accordion-section">
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className={`accordion-header ${isOpen ? 'accordion-header--open' : ''}`}
        aria-expanded={isOpen}
        aria-controls={panelId}
      >
        <div className="flex items-center gap-3">
          <h3 className="text-base font-semibold">{title}</h3>
          {badge && (
            <span
              className={`accordion-badge ${badge === 'filled' ? 'accordion-badge--filled' : 'accordion-badge--empty'}`}
            >
              {badge === 'filled' ? 'מולא' : 'ריק'}
            </span>
          )}
        </div>
        <ChevronDown
          className="transition-transform duration-200"
          style={{
            transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)',
            color: 'var(--text-secondary)',
          }}
          size={20}
          aria-hidden="true"
        />
      </button>

      <div
        id={panelId}
        className="overflow-hidden transition-all duration-300 ease-out"
        style={{ maxHeight: isOpen ? '4000px' : '0' }}
        inert={isOpen ? undefined : ''}
      >
        <div className="px-6 pb-6 pt-2">{children}</div>
      </div>
    </div>
  )
}
