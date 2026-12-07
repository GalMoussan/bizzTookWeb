import { useCallback, useEffect, useRef, useState } from 'react'
import * as api from '../lib/api.js'
import * as saveQueue from '../lib/saveQueue.js'

/**
 * Loads one stage's fields plus the client's scales, and saves from the *change*
 * (never from an effect): `updateField` debounces through the save queue,
 * `updateScale` writes immediately (`null` deletes). Pending writes are flushed
 * on unmount and whenever clientId/stage change.
 */
export function useStageData(clientId, stage) {
  const [stageData, setStageData] = useState({})
  const [scaleData, setScaleData] = useState({})
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState(null)
  const requestRef = useRef(0)
  // Keys the user edited while the initial load was in flight; their local value wins.
  const dirtyFields = useRef(new Set())
  const dirtyScales = useRef(new Set())

  useEffect(() => {
    const request = ++requestRef.current
    dirtyFields.current = new Set()
    dirtyScales.current = new Set()
    setStageData({})
    setScaleData({})
    setIsLoading(true)
    setLoadError(null)

    Promise.all([api.getStageData(clientId, stage), api.getScales(clientId)])
      .then(([loadedFields, loadedScales]) => {
        if (request !== requestRef.current) return
        setStageData((local) => mergeDirty(loadedFields, local, dirtyFields.current))
        setScaleData((local) => mergeDirty(loadedScales, local, dirtyScales.current))
      })
      .catch((error) => {
        if (request !== requestRef.current) return
        console.error('Failed to load client data:', error)
        setLoadError(error)
      })
      .finally(() => {
        if (request === requestRef.current) setIsLoading(false)
      })

    return () => {
      saveQueue.flush()
    }
  }, [clientId, stage])

  const updateField = useCallback(
    (key, value) => {
      dirtyFields.current.add(key)
      setStageData((prev) => ({ ...prev, [key]: value }))
      saveQueue.scheduleField(clientId, stage, key, value)
    },
    [clientId, stage],
  )

  const updateScale = useCallback(
    (key, value) => {
      dirtyScales.current.add(key)
      setScaleData((prev) => {
        if (value !== null) return { ...prev, [key]: value }
        const next = { ...prev }
        delete next[key]
        return next
      })
      saveQueue.saveScaleNow(clientId, key, value)
    },
    [clientId],
  )

  return { stageData, scaleData, isLoading, loadError, updateField, updateScale }
}

function mergeDirty(loaded, local, dirtyKeys) {
  const merged = { ...loaded }
  for (const key of dirtyKeys) {
    if (key in local) merged[key] = local[key]
    else delete merged[key]
  }
  return merged
}

/** Reads another stage's saved fields after flushing pending writes. */
export async function readStageData(clientId, stage) {
  await saveQueue.flush()
  return api.getStageData(clientId, stage)
}

/** Reads all scales after flushing pending writes. */
export async function readScales(clientId) {
  await saveQueue.flush()
  return api.getScales(clientId)
}
