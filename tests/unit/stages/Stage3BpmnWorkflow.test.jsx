import { forwardRef, useImperativeHandle, useState } from 'react'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import Stage3BpmnWorkflow from '../../../src/stages/Stage3BpmnWorkflow.jsx'
import * as saveQueue from '../../../src/lib/saveQueue.js'
import * as fakeApi from '../../fakes/fakeApi.js'
import { renderStage } from '../../helpers/renderStage.jsx'

vi.mock('../../../src/lib/api.js', () => import('../../fakes/fakeApi.js'))

const modelerMounts = []
const importDiagram = vi.fn()

// Same props/ref API as the real bpmn-js wrapper; a button stands in for a user edit.
vi.mock('../../../src/components/BpmnModeler.jsx', () => ({
  default: forwardRef(function FakeModeler({ xml, onChange, onReady }, ref) {
    const [mountXml] = useState(() => {
      modelerMounts.push(xml)
      return xml
    })
    const [hasLanes, setHasLanes] = useState(false)
    useImperativeHandle(ref, () => ({
      importDiagram: async (next) => {
        importDiagram(next)
        setHasLanes(true)
        onChange(next)
      },
      addActor: () => hasLanes,
      hasActors: () => hasLanes,
    }))
    useState(() => queueMicrotask(() => onReady?.()))
    return (
      <div>
        <pre data-testid="modeler-xml">{mountXml}</pre>
        <button type="button" onClick={() => onChange('<edited/>')}>fake-edit</button>
      </div>
    )
  }),
}))

beforeEach(() => {
  fakeApi.__reset()
  saveQueue.__resetForTests()
  modelerMounts.length = 0
  importDiagram.mockClear()
})

const actorInputs = () => screen.getAllByRole('textbox', { name: /^ערוץ \d+$/ })

async function setup() {
  const client = fakeApi.__seedClient()
  const view = renderStage(<Stage3BpmnWorkflow clientId={client.id} />, { clientId: client.id })
  await screen.findByText('מיפוי תהליך עסקי')
  return { client, view }
}

describe('Stage3BpmnWorkflow', () => {
  it('passes the saved XML to the modeler after load and writes nothing on mount', async () => {
    const client = fakeApi.__seedClient()
    fakeApi.__seedField(client.id, 3, 'bpmn_xml', '<saved/>')
    renderStage(<Stage3BpmnWorkflow clientId={client.id} />, { clientId: client.id })

    expect(screen.getByText('טוען עורך תהליכים...')).toBeInTheDocument()
    expect(await screen.findByTestId('modeler-xml')).toHaveTextContent('<saved/>')
    expect(modelerMounts).toEqual(['<saved/>'])
    await saveQueue.flush()
    expect(fakeApi.saveField).not.toHaveBeenCalled()
  })

  it('persists text fields, actor names and diagram XML across a remount', async () => {
    const { client, view } = await setup()

    fireEvent.change(screen.getByLabelText('שם התהליך'), { target: { value: 'שירות' } })
    fireEvent.change(screen.getByLabelText('תיאור קצר (פנימי)'), { target: { value: 'תיאור' } })
    fireEvent.change(screen.getByLabelText('תיבת הערות בתחתית התרשים'), { target: { value: 'הערות' } })
    fireEvent.change(actorInputs()[0], { target: { value: 'מנהל' } })
    fireEvent.click(screen.getByRole('button', { name: 'ערוץ' }))
    fireEvent.click(screen.getByText('fake-edit'))

    await saveQueue.flush()
    expect(await fakeApi.getStageData(client.id, 3)).toEqual({
      process_name: 'שירות',
      process_description: 'תיאור',
      bpmn_bottom_notes: 'הערות',
      bpmn_actor_names: JSON.stringify(['מנהל', 'נייד', 'שירות', 'GPT', 'ערוץ 5']),
      bpmn_xml: '<edited/>',
    })

    view.remount()
    expect(await screen.findByLabelText('שם התהליך')).toHaveValue('שירות')
    expect(screen.getByLabelText('תיאור קצר (פנימי)')).toHaveValue('תיאור')
    expect(screen.getByLabelText('תיבת הערות בתחתית התרשים')).toHaveValue('הערות')
    expect(actorInputs().map((i) => i.value)).toEqual(['מנהל', 'נייד', 'שירות', 'GPT', 'ערוץ 5'])
    expect(screen.getByTestId('modeler-xml')).toHaveTextContent('<edited/>')
  })

  it('limits the actor list to 1..8 with defaults', async () => {
    await setup()
    expect(actorInputs().map((i) => i.value)).toEqual(['לקוח', 'נייד', 'שירות', 'GPT'])

    const add = screen.getByRole('button', { name: 'ערוץ' })
    for (let i = 0; i < 6; i++) fireEvent.click(add)
    expect(actorInputs()).toHaveLength(8)
    expect(actorInputs()[7]).toHaveValue('ערוץ 8')
    expect(add).toBeDisabled()

    const remove = screen.getByRole('button', { name: '−' })
    for (let i = 0; i < 10; i++) fireEvent.click(remove)
    expect(actorInputs().map((i) => i.value)).toEqual(['לקוח'])
    expect(remove).toBeDisabled()
  })

  it('applies a template from the actor list after confirmation and saves the XML', async () => {
    const { client } = await setup()
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    fireEvent.click(screen.getByRole('button', { name: 'צור תבנית על הקנבס' }))

    await waitFor(() => expect(importDiagram).toHaveBeenCalledTimes(1))
    expect(importDiagram.mock.calls[0][0]).toContain('name="GPT"')
    expect(await screen.findByRole('button', { name: 'הוסף ערוץ' })).toBeInTheDocument()
    await saveQueue.flush()
    expect((await fakeApi.getStageData(client.id, 3)).bpmn_xml).toContain('ActorLane_4')
  })
})
