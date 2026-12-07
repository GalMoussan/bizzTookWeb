import { useEffect, useState } from 'react'
import { useSaveStatus } from '../hooks/useSaveStatus.js'

const SAVED_VISIBLE_MS = 1500

/** Fixed bottom-left: `שומר...` → `נשמר` (fades after 1.5 s) or persistent `שמירה נכשלה`. */
export default function SaveIndicator() {
  const status = useSaveStatus()
  const [savedVisible, setSavedVisible] = useState(false)

  useEffect(() => {
    if (status !== 'saved') {
      setSavedVisible(false)
      return
    }
    setSavedVisible(true)
    const timer = setTimeout(() => setSavedVisible(false), SAVED_VISIBLE_MS)
    return () => clearTimeout(timer)
  }, [status])

  let text = ''
  let modifier = 'save-indicator--hidden'
  if (status === 'saving') {
    text = 'שומר...'
    modifier = ''
  } else if (status === 'error') {
    text = 'שמירה נכשלה'
    modifier = 'save-indicator--error'
  } else if (status === 'saved') {
    text = 'נשמר'
    modifier = savedVisible ? 'save-indicator--saved' : 'save-indicator--saved save-indicator--hidden'
  }

  return (
    <div className={`save-indicator ${modifier}`} role="status" aria-live="polite">
      {text}
    </div>
  )
}
