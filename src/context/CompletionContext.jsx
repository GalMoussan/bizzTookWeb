import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import * as api from '../lib/api.js'

const CompletionContext = createContext(null)

/** Completed stages for the active client (replaces the 'stage-completion-changed' window event). */
export function CompletionProvider({ clientId, children }) {
  const [completedStages, setCompletedStages] = useState([])
  const [loadedFor, setLoadedFor] = useState(null)

  useEffect(() => {
    setCompletedStages([])
    setLoadedFor(null)
    if (!clientId) return
    let active = true
    api
      .getCompletedStages(clientId)
      .then((stages) => {
        if (!active) return
        setCompletedStages(stages)
        setLoadedFor(clientId)
      })
      .catch((error) => console.error('Failed to load completed stages:', error))
    return () => {
      active = false
    }
  }, [clientId])

  /** Persists and updates the context. Throws on failure. */
  const setStageComplete = useCallback(
    async (stage, complete) => {
      if (complete) await api.markStageComplete(clientId, stage)
      else await api.unmarkStageComplete(clientId, stage)
      setCompletedStages((prev) => {
        const without = prev.filter((s) => s !== stage)
        return complete ? [...without, stage].sort((a, b) => a - b) : without
      })
    },
    [clientId],
  )

  const value = useMemo(
    () => ({ completedStages, isLoaded: loadedFor === clientId, setStageComplete }),
    [completedStages, loadedFor, clientId, setStageComplete],
  )
  return <CompletionContext.Provider value={value}>{children}</CompletionContext.Provider>
}

export function useCompletion() {
  const ctx = useContext(CompletionContext)
  if (!ctx) throw new Error('useCompletion must be used inside CompletionProvider')
  return ctx
}
