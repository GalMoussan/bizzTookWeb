import { downloadText, exportClient, exportFileName } from '../../../src/lib/exportClient.js'
import * as saveQueue from '../../../src/lib/saveQueue.js'
import * as fakeApi from '../../fakes/fakeApi.js'

vi.mock('../../../src/lib/api.js', () => import('../../fakes/fakeApi.js'))

let downloads

beforeEach(() => {
  fakeApi.__reset()
  saveQueue.__resetForTests()
  downloads = []
  URL.createObjectURL = vi.fn((blob) => {
    downloads.push({ blob })
    return `blob:mock/${downloads.length}`
  })
  URL.revokeObjectURL = vi.fn()
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function click() {
    const entry = downloads.at(-1)
    entry.href = this.href
    entry.download = this.download
    entry.attached = document.body.contains(this)
  })
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('exportFileName', () => {
  it('uses the sanitized name and the local date', () => {
    expect(exportFileName('דנה כהן', new Date(2026, 2, 5))).toBe('דנה כהן_2026-03-05.json')
    expect(exportFileName('../a/b:c', new Date(2026, 11, 31))).toBe('abc_2026-12-31.json')
  })

  it('falls back to "client" when nothing survives sanitizing', () => {
    expect(exportFileName('../', new Date(2026, 0, 1))).toBe('client_2026-01-01.json')
  })
})

describe('downloadText', () => {
  it('clicks a temporary link with the file name and revokes the URL afterwards', async () => {
    downloadText('a.json', '{"x":1}')
    expect(downloads).toHaveLength(1)
    expect(downloads[0].download).toBe('a.json')
    expect(downloads[0].href).toBe('blob:mock/1')
    expect(downloads[0].attached).toBe(true)
    expect(document.querySelector('a')).toBeNull()
    expect(await downloads[0].blob.text()).toBe('{"x":1}')
    expect(downloads[0].blob.type).toBe('application/json')

    await vi.waitFor(() => expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:mock/1'))
  })
})

describe('exportClient', () => {
  it('flushes pending saves, then downloads the client JSON', async () => {
    const client = fakeApi.__seedClient('דנה', 'מאפייה')
    fakeApi.__seedScale(client.id, 'scale_tools', 4)
    fakeApi.__seedDoc(client.id, 1, 'discovery', 'מסמך')
    await fakeApi.markStageComplete(client.id, 1)
    saveQueue.scheduleField(client.id, 1, 'biz_desc', 'לא נשמר עדיין')

    const fileName = await exportClient(client.id, client.name)

    const today = new Date()
    const expectedDate = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`
    expect(fileName).toBe(`דנה_${expectedDate}.json`)
    expect(downloads).toHaveLength(1)
    expect(downloads[0].download).toBe(fileName)

    const exported = JSON.parse(await downloads[0].blob.text())
    expect(exported.client).toMatchObject({ id: client.id, name: 'דנה', business_name: 'מאפייה' })
    expect(exported.stageData).toEqual({ 1: { biz_desc: 'לא נשמר עדיין' } })
    expect(exported.scales).toEqual({ scale_tools: 4 })
    expect(exported.docs).toEqual([expect.objectContaining({ doc_type: 'discovery', content: 'מסמך' })])
    expect(exported.completedStages).toEqual([1])
    expect(typeof exported.exportedAt).toBe('string')

    expect(fakeApi.saveField.mock.invocationCallOrder[0]).toBeLessThan(
      fakeApi.exportClientData.mock.invocationCallOrder[0],
    )
  })

  it('propagates export failures without downloading', async () => {
    fakeApi.exportClientData.mockRejectedValueOnce(new Error('boom'))
    await expect(exportClient(1, 'x')).rejects.toThrow('boom')
    expect(downloads).toHaveLength(0)
  })
})
