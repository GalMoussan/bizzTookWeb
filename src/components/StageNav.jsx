import { Check } from 'lucide-react'
import { STAGE_LABELS, STAGE_COUNT } from '../constants/stages.js'

const stages = Array.from({ length: STAGE_COUNT }, (_, i) => {
  const number = i + 1
  return { number, label: STAGE_LABELS[number] }
})

export default function StageNav({ currentStage, onStageChange, completedStages }) {
  return (
    <nav className="stage-nav stage-nav--scroll" aria-label="שלבים">
      {stages.map((stage) => {
        const isActive = currentStage === stage.number
        const isCompleted = completedStages.includes(stage.number)

        const pillClass = [
          'stage-pill',
          isActive && 'stage-pill--active',
          isCompleted && !isActive && 'stage-pill--completed',
        ]
          .filter(Boolean)
          .join(' ')

        return (
          <button
            key={stage.number}
            type="button"
            onClick={() => onStageChange(stage.number)}
            className={pillClass}
            aria-current={isActive ? 'step' : undefined}
          >
            <span>
              {stage.number}. {stage.label}
            </span>
            {isCompleted && !isActive && <Check size={14} aria-hidden="true" />}
          </button>
        )
      })}
    </nav>
  )
}
