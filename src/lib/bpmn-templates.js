export const DEFAULT_ACTOR_NAMES = [
  'לקוח',
  'נייד',
  'שירות',
  'GPT',
]

const LANE_HEIGHT = 110
const ACTOR_COL_WIDTH = 100
const POOL_X = 100
const POOL_Y = 60
const MAIN_POOL_WIDTH = 860
const POOL_HEADER = 30
const NOTES_HEIGHT = 72

const TOTAL_POOL_WIDTH = MAIN_POOL_WIDTH + ACTOR_COL_WIDTH
const INNER_POOL_WIDTH = TOTAL_POOL_WIDTH - POOL_HEADER
const MAIN_LANE_WIDTH = INNER_POOL_WIDTH - ACTOR_COL_WIDTH
const ACTOR_LANE_X = POOL_X + POOL_HEADER + MAIN_LANE_WIDTH

/** @typedef {{ processName: string, actorNames: string[], bottomNotes?: string }} SwimlaneTemplateOptions */

export function createDefaultActorNames(count) {
  const names = [...DEFAULT_ACTOR_NAMES]
  while (names.length < count) {
    names.push(`ערוץ ${names.length + 1}`)
  }
  return names.slice(0, count)
}

export function generateSwimlaneGridXml(options) {
  const actorNames = options.actorNames.slice(0, 8)
  const actorCount = Math.max(1, actorNames.length)

  const safeProcessName = escapeXml(options.processName || 'תהליך עסקי')
  const safeNotes = escapeXml(
    options.bottomNotes ||
      'הערות תהליך: תאר כאן זמנים, אחריות, וכללי עבודה (30–45 דקות, שלבים חוזרים וכו\')'
  )

  const canvasHeight = actorCount * LANE_HEIGHT
  const rowLaneHeight = Math.floor(canvasHeight / actorCount)

  const rowLaneModelXml = actorNames
    .map((name, index) => {
      const rowId = `RowLane_${index + 1}`
      const mainId = `MainLane_${index + 1}`
      const actorId = `ActorLane_${index + 1}`
      return `      <bpmn:lane id="${rowId}" name=" ">
        <bpmn:childLaneSet id="ChildLaneSet_${index + 1}">
          <bpmn:lane id="${mainId}" name=" " />
          <bpmn:lane id="${actorId}" name="${escapeXml(name)}" />
        </bpmn:childLaneSet>
      </bpmn:lane>`
    })
    .join('\n')

  const rowLaneShapes = actorNames
    .map((_, index) => {
      const rowId = `RowLane_${index + 1}`
      const mainId = `MainLane_${index + 1}`
      const actorId = `ActorLane_${index + 1}`
      const y = POOL_Y + index * rowLaneHeight
      const h = index === actorCount - 1
        ? canvasHeight - index * rowLaneHeight
        : rowLaneHeight

      return `      <bpmndi:BPMNShape id="${rowId}_di" bpmnElement="${rowId}" isHorizontal="true">
        <dc:Bounds x="${POOL_X + POOL_HEADER}" y="${y}" width="${INNER_POOL_WIDTH}" height="${h}" />
      </bpmndi:BPMNShape>
      <bpmndi:BPMNShape id="${mainId}_di" bpmnElement="${mainId}" isHorizontal="false">
        <dc:Bounds x="${POOL_X + POOL_HEADER}" y="${y}" width="${MAIN_LANE_WIDTH}" height="${h}" />
      </bpmndi:BPMNShape>
      <bpmndi:BPMNShape id="${actorId}_di" bpmnElement="${actorId}" isHorizontal="false" bioc:stroke="#6d4c41" bioc:fill="#a1887f">
        <dc:Bounds x="${ACTOR_LANE_X}" y="${y}" width="${ACTOR_COL_WIDTH}" height="${h}" />
      </bpmndi:BPMNShape>`
    })
    .join('\n')

  const notesY = POOL_Y + canvasHeight + 12

  return `<?xml version="1.0" encoding="UTF-8"?>
<bpmn:definitions xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xmlns:bpmn="http://www.omg.org/spec/BPMN/20100524/MODEL" xmlns:bpmndi="http://www.omg.org/spec/BPMN/20100524/DI" xmlns:dc="http://www.omg.org/spec/DD/20100524/DC" xmlns:bioc="http://bpmn.io/schema/bpmn/biocolor/1.0" id="Definitions_1" targetNamespace="http://bpmn.io/schema/bpmn">
  <bpmn:collaboration id="Collaboration_1">
    <bpmn:participant id="Participant_1" name="${safeProcessName}" processRef="Process_1" />
  </bpmn:collaboration>
  <bpmn:process id="Process_1" isExecutable="false">
    <bpmn:laneSet id="LaneSet_1">
${rowLaneModelXml}
    </bpmn:laneSet>
    <bpmn:textAnnotation id="Notes_Annotation">
      <bpmn:text>${safeNotes}</bpmn:text>
    </bpmn:textAnnotation>
  </bpmn:process>
  <bpmndi:BPMNDiagram id="BPMNDiagram_1">
    <bpmndi:BPMNPlane id="BPMNPlane_1" bpmnElement="Collaboration_1">
      <bpmndi:BPMNShape id="Participant_1_di" bpmnElement="Participant_1" isHorizontal="false">
        <dc:Bounds x="${POOL_X}" y="${POOL_Y}" width="${TOTAL_POOL_WIDTH}" height="${canvasHeight}" />
      </bpmndi:BPMNShape>
${rowLaneShapes}
      <bpmndi:BPMNShape id="Notes_Annotation_di" bpmnElement="Notes_Annotation">
        <dc:Bounds x="${POOL_X + POOL_HEADER}" y="${notesY}" width="${INNER_POOL_WIDTH}" height="${NOTES_HEIGHT}" />
      </bpmndi:BPMNShape>
    </bpmndi:BPMNPlane>
  </bpmndi:BPMNDiagram>
</bpmn:definitions>`
}

function escapeXml(value) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}