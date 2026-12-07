import { useCallback, useEffect, useRef, useState } from 'react'
import * as api from '../lib/api.js'
import * as saveQueue from '../lib/saveQueue.js'
import { useGeneratedDoc } from './useGeneratedDoc.js'

/**
 * Shared generate flow for stages 1, 2, 4, 5.
 * `generate(buildData)` flushes pending saves, awaits `buildData()` → { stageData, scaleData },
 * calls /api/generate, persists the doc, then shows it. On failure the previously saved doc
 * stays visible and `error` holds the Error (error.code === 'NO_API_KEY' when no key is set).
 */
export function useGeneration(clientId, stage, docType) {
  const { generatedDoc, setGeneratedDoc, isLoadingDoc } = useGeneratedDoc(clientId, stage, docType)
  const [isGenerating, setIsGenerating] = useState(false)
  const [error, setError] = useState(null)
  const targetRef = useRef(docType)

  useEffect(() => {
    targetRef.current = docType
    setError(null)
  }, [docType])

  const generate = useCallback(
    async (buildData) => {
      setIsGenerating(true)
      setError(null)
      try {
        await saveQueue.flush()
        const [client, data] = await Promise.all([api.getClient(clientId), buildData()])
        const content = await api.generateDoc({
          clientId,
          stage,
          clientName: client.name,
          businessName: client.business_name || '',
          stageData: data.stageData,
          scaleData: data.scaleData,
        })
        await api.saveDoc(clientId, stage, docType, content)
        if (targetRef.current === docType) setGeneratedDoc(content)
      } catch (err) {
        console.error('Generation failed:', err)
        if (targetRef.current === docType) setError(err)
      } finally {
        setIsGenerating(false)
      }
    },
    [clientId, stage, docType, setGeneratedDoc],
  )

  const clearError = useCallback(() => setError(null), [])

  return { generatedDoc, isLoadingDoc, isGenerating, error, generate, clearError }
}
