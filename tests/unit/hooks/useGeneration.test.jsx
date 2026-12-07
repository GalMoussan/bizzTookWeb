import { act, renderHook, waitFor } from '@testing-library/react'
import { useGeneration } from '../../../src/hooks/useGeneration.js'
import * as saveQueue from '../../../src/lib/saveQueue.js'
import * as fakeApi from '../../fakes/fakeApi.js'

vi.mock('../../../src/lib/api.js', () => import('../../fakes/fakeApi.js'))

let client

beforeEach(() => {
  fakeApi.__reset()
  saveQueue.__resetForTests()
  client = fakeApi.__seedClient('דנה', 'מאפייה')
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

afterEach(() => {
  vi.restoreAllMocks()
})

async function renderLoaded(stage = 2, docType = 'solution') {
  const hook = renderHook(({ type }) => useGeneration(client.id, stage, type), {
    initialProps: { type: docType },
  })
  await waitFor(() => expect(hook.result.current.isLoadingDoc).toBe(false))
  return hook
}

const buildData = async () => ({ stageData: { a: '1' }, scaleData: { s: 3 } })

describe('useGeneration', () => {
  it('generates, saves and shows the doc with the client name in the payload', async () => {
    const { result } = await renderLoaded()

    await act(() => result.current.generate(buildData))

    expect(fakeApi.generateDoc).toHaveBeenCalledWith({
      clientId: client.id,
      stage: 2,
      clientName: 'דנה',
      businessName: 'מאפייה',
      stageData: { a: '1' },
      scaleData: { s: 3 },
    })
    expect(result.current.generatedDoc).toBe('מסמך שלב 2 עבור דנה')
    expect(await fakeApi.getLatestDoc(client.id, 2, 'solution')).toBe('מסמך שלב 2 עבור דנה')
    expect(result.current.error).toBeNull()
    expect(result.current.isGenerating).toBe(false)
  })

  it('sends an empty business name when the client has none', async () => {
    client = fakeApi.__seedClient('רון', '')
    const { result } = await renderLoaded()
    await act(() => result.current.generate(buildData))
    expect(fakeApi.generateDoc.mock.calls[0][0].businessName).toBe('')
  })

  it('flushes pending field saves before generating', async () => {
    const { result } = await renderLoaded()
    saveQueue.scheduleField(client.id, 2, 'notes', 'הקלדה אחרונה')

    await act(() => result.current.generate(buildData))

    expect(fakeApi.saveField).toHaveBeenCalledWith(client.id, 2, 'notes', 'הקלדה אחרונה')
    expect(fakeApi.saveField.mock.invocationCallOrder[0]).toBeLessThan(
      fakeApi.generateDoc.mock.invocationCallOrder[0],
    )
  })

  it('is generating while the request is in flight', async () => {
    let release
    fakeApi.generateDoc.mockImplementationOnce(
      () => new Promise((resolve) => (release = () => resolve('תוצאה'))),
    )
    const { result } = await renderLoaded()

    let pending
    act(() => {
      pending = result.current.generate(buildData)
    })
    await waitFor(() => expect(fakeApi.generateDoc).toHaveBeenCalled())
    expect(result.current.isGenerating).toBe(true)

    await act(async () => {
      release()
      await pending
    })
    expect(result.current.isGenerating).toBe(false)
    expect(result.current.generatedDoc).toBe('תוצאה')
  })

  it('keeps the previous doc and exposes the error on failure (B8)', async () => {
    fakeApi.__seedDoc(client.id, 2, 'solution', 'מסמך קודם')
    const { result } = await renderLoaded()
    expect(result.current.generatedDoc).toBe('מסמך קודם')

    fakeApi.generateDoc.mockRejectedValueOnce(new Error('מפתח API לא תקין'))
    await act(() => result.current.generate(buildData))

    expect(result.current.generatedDoc).toBe('מסמך קודם')
    expect(result.current.error).toBeInstanceOf(Error)
    expect(result.current.error.message).toBe('מפתח API לא תקין')
    expect(fakeApi.saveDoc).not.toHaveBeenCalled()
    expect(await fakeApi.getLatestDoc(client.id, 2, 'solution')).toBe('מסמך קודם')
    expect(result.current.isGenerating).toBe(false)
  })

  it('passes the NO_API_KEY code through and clearError resets it', async () => {
    const err = Object.assign(new Error(fakeApi.NO_API_KEY_MESSAGE), { code: fakeApi.NO_API_KEY_CODE })
    fakeApi.generateDoc.mockRejectedValueOnce(err)
    const { result } = await renderLoaded()

    await act(() => result.current.generate(buildData))
    expect(result.current.error.code).toBe('NO_API_KEY')

    act(() => result.current.clearError())
    expect(result.current.error).toBeNull()
  })

  it('a new generate clears the previous error', async () => {
    fakeApi.generateDoc.mockRejectedValueOnce(new Error('נכשל'))
    const { result } = await renderLoaded()
    await act(() => result.current.generate(buildData))
    expect(result.current.error).not.toBeNull()

    await act(() => result.current.generate(buildData))
    expect(result.current.error).toBeNull()
    expect(result.current.generatedDoc).toBe('מסמך שלב 2 עבור דנה')
  })

  it('does not show a result for a doc type the user switched away from', async () => {
    let release
    fakeApi.generateDoc.mockImplementationOnce(
      () => new Promise((resolve) => (release = () => resolve('הצעת מחיר'))),
    )
    fakeApi.__seedDoc(client.id, 4, 'spec', 'אפיון שמור')
    const { result, rerender } = await renderLoaded(4, 'quote')

    let pending
    act(() => {
      pending = result.current.generate(buildData)
    })
    await waitFor(() => expect(fakeApi.generateDoc).toHaveBeenCalled())

    rerender({ type: 'spec' })
    await waitFor(() => expect(result.current.generatedDoc).toBe('אפיון שמור'))

    await act(async () => {
      release()
      await pending
    })
    expect(result.current.generatedDoc).toBe('אפיון שמור')
    // The finished doc is still saved under its own type.
    expect(await fakeApi.getLatestDoc(client.id, 4, 'quote')).toBe('הצעת מחיר')
  })

  it('switching doc type clears a shown error', async () => {
    fakeApi.generateDoc.mockRejectedValueOnce(new Error('נכשל'))
    const { result, rerender } = await renderLoaded(4, 'spec')
    await act(() => result.current.generate(buildData))
    expect(result.current.error).not.toBeNull()

    rerender({ type: 'quote' })
    expect(result.current.error).toBeNull()
  })
})
