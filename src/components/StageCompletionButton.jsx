import { useState } from 'react'
import { Check, Circle } from 'lucide-react'
import { useCompletion } from '../context/CompletionContext.jsx'

export default function StageCompletionButton({ stage, onCompletionChange }) {
  const { completedStages, isLoaded, setStageComplete } = useCompletion()
  const [isLoading, setIsLoading] = useState(false)
  const isComplete = completedStages.includes(stage)

  const toggleCompletion = async () => {
    setIsLoading(true)
    try {
      await setStageComplete(stage, !isComplete)
      onCompletionChange?.(!isComplete)
    } catch (error) {
      console.error('Failed to toggle completion:', error)
      alert('שגיאה בעדכון סטטוס השלב')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <button
      type="button"
      onClick={toggleCompletion}
      disabled={isLoading || !isLoaded}
      className={`btn-complete ${isComplete ? 'btn-complete--done' : ''}`}
    >
      {isComplete ? (
        <>
          <Check size={20} />
          <span>שלב הושלם</span>
        </>
      ) : (
        <>
          <Circle size={20} />
          <span>סמן כהושלם</span>
        </>
      )}
    </button>
  )
}
