import { useEffect, useRef, useCallback, forwardRef, useImperativeHandle } from 'react'
import BpmnModeler from 'bpmn-js/lib/Modeler'
import { ZoomIn, ZoomOut, Maximize2, Download, Upload, RotateCcw } from 'lucide-react'
import { EMPTY_BPMN_XML } from '../lib/bpmn-defaults.js'

import 'bpmn-js/dist/assets/diagram-js.css'
import 'bpmn-js/dist/assets/bpmn-js.css'
import 'bpmn-js/dist/assets/bpmn-font/css/bpmn-embedded.css'

/**
 * Props: `xml` (imported once on mount), `onChange(xml)` (user edits, 500 ms after the
 * last command; template/file import; reset), `onReady()` (after the initial import).
 * Ref: `importDiagram(xml) → Promise`, `addActor(name) → boolean`, `hasActors() → boolean`.
 */
const BpmnModelerCanvas = forwardRef(function BpmnModelerCanvas({ xml, onChange, onReady }, ref) {
  const containerRef = useRef(null)
  const modelerRef = useRef(null)
  const saveTimeoutRef = useRef(undefined)
  const isImportingRef = useRef(false)
  const fileInputRef = useRef(null)
  // The mount effect subscribes once; read the latest callbacks through refs.
  const onChangeRef = useRef(onChange)
  const onReadyRef = useRef(onReady)
  useEffect(() => {
    onChangeRef.current = onChange
    onReadyRef.current = onReady
  })

  const scheduleSave = useCallback(() => {
    clearTimeout(saveTimeoutRef.current)
    saveTimeoutRef.current = setTimeout(async () => {
      if (!modelerRef.current || isImportingRef.current) return
      try {
        const result = await modelerRef.current.saveXML({ format: true })
        if (result.xml) onChangeRef.current(result.xml)
      } catch (error) {
        console.error('BPMN save failed:', error)
      }
    }, 500)
  }, [])

  const fitViewport = useCallback(() => {
    const modeler = modelerRef.current
    if (!modeler) return
    modeler.get('canvas').zoom('fit-viewport')
  }, [])

  const importDiagram = useCallback(
    async (diagramXml) => {
      const modeler = modelerRef.current
      if (!modeler) return
      isImportingRef.current = true
      try {
        await modeler.importXML(diagramXml)
        fitViewport()
        const result = await modeler.saveXML({ format: true })
        if (result.xml) onChangeRef.current(result.xml)
      } catch (error) {
        console.error('BPMN import failed:', error)
        throw error
      } finally {
        isImportingRef.current = false
      }
    },
    [fitViewport],
  )

  const hasActors = useCallback(() => {
    const modeler = modelerRef.current
    if (!modeler) return false
    const elementRegistry = modeler.get('elementRegistry')
    return (
      elementRegistry.filter(
        (el) =>
          el.type === 'lane' &&
          ((el.id?.includes('RowLane') ?? false) || (el.id?.includes('ActorLane') ?? false)),
      ).length > 0
    )
  }, [])

  const addActor = useCallback(
    (laneName) => {
      const modeler = modelerRef.current
      if (!modeler) return false

      const elementRegistry = modeler.get('elementRegistry')
      const modeling = modeler.get('modeling')

      const rowLanes = elementRegistry.filter(
        (el) => el.type === 'lane' && (el.id?.includes('RowLane') ?? false),
      )
      const actorLanes = elementRegistry.filter(
        (el) => el.type === 'lane' && (el.id?.includes('ActorLane') ?? false),
      )
      const lanesForAdd = rowLanes.length > 0 ? rowLanes : actorLanes
      if (lanesForAdd.length === 0) return false

      const targetLane = lanesForAdd.reduce((bottom, lane) => (lane.y > bottom.y ? lane : bottom))
      const newLane = modeling.addLane(targetLane, 'bottom')
      if (laneName.trim()) {
        modeling.updateProperties(newLane, { name: laneName.trim() })
      }

      scheduleSave()
      return true
    },
    [scheduleSave],
  )

  useImperativeHandle(ref, () => ({ importDiagram, addActor, hasActors }), [
    importDiagram,
    addActor,
    hasActors,
  ])

  const zoom = useCallback((direction) => {
    const modeler = modelerRef.current
    if (!modeler) return
    const canvas = modeler.get('canvas')
    const currentZoom = canvas.zoom()
    const next = direction === 'in' ? currentZoom * 1.2 : currentZoom / 1.2
    canvas.zoom(Math.min(Math.max(next, 0.2), 4))
  }, [])

  const exportXml = useCallback(async () => {
    const modeler = modelerRef.current
    if (!modeler) return
    try {
      const result = await modeler.saveXML({ format: true })
      if (!result.xml) return
      const blob = new Blob([result.xml], { type: 'application/xml' })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = 'business-process.bpmn'
      link.click()
      URL.revokeObjectURL(url)
    } catch (error) {
      console.error('BPMN export failed:', error)
    }
  }, [])

  const resetDiagram = useCallback(async () => {
    const modeler = modelerRef.current
    if (!modeler) return
    if (!window.confirm('לאפס את התרשים לדיאגרמה ריקה?')) return
    isImportingRef.current = true
    try {
      await modeler.importXML(EMPTY_BPMN_XML)
      fitViewport()
      onChangeRef.current(EMPTY_BPMN_XML)
    } catch (error) {
      console.error('BPMN reset failed:', error)
    } finally {
      isImportingRef.current = false
    }
  }, [fitViewport])

  const importFromFile = useCallback(
    async (file) => {
      if (!modelerRef.current) return
      try {
        const text = await file.text()
        await importDiagram(text)
        onReadyRef.current?.()
      } catch {
        alert('ייבוא הקובץ נכשל — קובץ BPMN לא תקין')
      }
    },
    [importDiagram],
  )

  useEffect(() => {
    if (!containerRef.current) return

    const modeler = new BpmnModeler({
      container: containerRef.current,
      keyboard: { bindTo: document },
    })
    modelerRef.current = modeler
    let disposed = false

    // Initial import never calls onChange: loading the saved diagram is not a user edit.
    const loadDiagram = async () => {
      isImportingRef.current = true
      try {
        await modeler.importXML(xml?.trim() ? xml : EMPTY_BPMN_XML)
        if (!disposed) fitViewport()
      } catch (error) {
        console.error('BPMN load failed, using empty diagram:', error)
        if (disposed) return
        await modeler.importXML(EMPTY_BPMN_XML)
        fitViewport()
      } finally {
        isImportingRef.current = false
        if (!disposed) onReadyRef.current?.()
      }
    }

    loadDiagram()
    modeler.on('commandStack.changed', scheduleSave)

    return () => {
      disposed = true
      clearTimeout(saveTimeoutRef.current)
      modeler.destroy()
      modelerRef.current = null
    }
    // Mount-only: the parent remounts (key) per client; later `xml` updates are our own output.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div className="bpmn-editor">
      <div className="bpmn-editor__toolbar">
        <span className="bpmn-editor__toolbar-label">עורך BPMN</span>
        <div className="bpmn-editor__toolbar-actions">
          <button type="button" className="btn-secondary bpmn-toolbar-btn" onClick={() => zoom('in')} title="הגדל" aria-label="הגדל">
            <ZoomIn size={16} />
          </button>
          <button type="button" className="btn-secondary bpmn-toolbar-btn" onClick={() => zoom('out')} title="הקטן" aria-label="הקטן">
            <ZoomOut size={16} />
          </button>
          <button type="button" className="btn-secondary bpmn-toolbar-btn" onClick={fitViewport} title="התאם למסך" aria-label="התאם למסך">
            <Maximize2 size={16} />
          </button>
          <button type="button" className="btn-secondary bpmn-toolbar-btn" onClick={() => fileInputRef.current?.click()} title="ייבוא">
            <Upload size={16} />
            ייבוא
          </button>
          <button type="button" className="btn-secondary bpmn-toolbar-btn" onClick={exportXml} title="ייצוא">
            <Download size={16} />
            ייצוא
          </button>
          <button type="button" className="btn-secondary bpmn-toolbar-btn" onClick={resetDiagram} title="איפוס">
            <RotateCcw size={16} />
            איפוס
          </button>
        </div>
        <input
          ref={fileInputRef}
          type="file"
          accept=".bpmn,.xml"
          className="hidden"
          aria-label="ייבוא"
          onChange={(e) => {
            const file = e.target.files?.[0]
            if (file) importFromFile(file)
            e.target.value = ''
          }}
        />
      </div>
      <div ref={containerRef} className="bpmn-editor__canvas" />
    </div>
  )
})

export default BpmnModelerCanvas
