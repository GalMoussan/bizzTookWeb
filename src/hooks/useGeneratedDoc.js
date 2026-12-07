import { useCallback, useEffect, useRef, useState } from 'react'
import * as api from '../lib/api.js'

/** Latest saved doc for (client, stage, docType). Reloads when any of them change. */
export function useGeneratedDoc(clientId, stage, docType) {
  const [generatedDoc, setGeneratedDoc] = useState('')
  const [isLoadingDoc, setIsLoadingDoc] = useState(true)
  const requestRef = useRef(0)

  const loadDoc = useCallback(async () => {
    const request = ++requestRef.current
    setIsLoadingDoc(true)
    setGeneratedDoc('')
    try {
      const content = await api.getLatestDoc(clientId, stage, docType)
      if (request === requestRef.current) setGeneratedDoc(content)
    } catch (error) {
      console.error('Failed to load generated doc:', error)
    } finally {
      if (request === requestRef.current) setIsLoadingDoc(false)
    }
  }, [clientId, stage, docType])

  useEffect(() => {
    loadDoc()
  }, [loadDoc])

  return { generatedDoc, setGeneratedDoc, isLoadingDoc }
}
