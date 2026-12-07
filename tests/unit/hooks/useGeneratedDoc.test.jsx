import { act, renderHook, waitFor } from '@testing-library/react'
import { useGeneratedDoc } from '../../../src/hooks/useGeneratedDoc.js'
import * as fakeApi from '../../fakes/fakeApi.js'

vi.mock('../../../src/lib/api.js', () => import('../../fakes/fakeApi.js'))

beforeEach(() => {
  fakeApi.__reset()
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('useGeneratedDoc', () => {
  it('loads the latest saved doc for the client, stage and type', async () => {
    const client = fakeApi.__seedClient()
    fakeApi.__seedDoc(client.id, 2, 'solution', 'ישן')
    fakeApi.__seedDoc(client.id, 2, 'solution', 'חדש')
    fakeApi.__seedDoc(client.id, 2, 'other', 'אחר')

    const { result } = renderHook(() => useGeneratedDoc(client.id, 2, 'solution'))
    expect(result.current.isLoadingDoc).toBe(true)
    await waitFor(() => expect(result.current.isLoadingDoc).toBe(false))

    expect(result.current.generatedDoc).toBe('חדש')
    expect(fakeApi.getLatestDoc).toHaveBeenCalledWith(client.id, 2, 'solution')
  })

  it('reloads when the doc type changes', async () => {
    const client = fakeApi.__seedClient()
    fakeApi.__seedDoc(client.id, 4, 'spec', 'אפיון')
    fakeApi.__seedDoc(client.id, 4, 'quote', 'הצעה')

    const { result, rerender } = renderHook(({ type }) => useGeneratedDoc(client.id, 4, type), {
      initialProps: { type: 'spec' },
    })
    await waitFor(() => expect(result.current.generatedDoc).toBe('אפיון'))

    rerender({ type: 'quote' })
    await waitFor(() => expect(result.current.generatedDoc).toBe('הצעה'))
    expect(result.current.isLoadingDoc).toBe(false)
  })

  it('ignores a stale response that arrives after a newer request', async () => {
    const client = fakeApi.__seedClient()
    fakeApi.__seedDoc(client.id, 4, 'quote', 'הצעה')
    let releaseStale
    fakeApi.getLatestDoc.mockImplementationOnce(
      () => new Promise((resolve) => (releaseStale = () => resolve('ישן ושגוי'))),
    )

    const { result, rerender } = renderHook(({ type }) => useGeneratedDoc(client.id, 4, type), {
      initialProps: { type: 'spec' },
    })
    rerender({ type: 'quote' })
    await waitFor(() => expect(result.current.generatedDoc).toBe('הצעה'))

    await act(async () => releaseStale())
    expect(result.current.generatedDoc).toBe('הצעה')
    expect(result.current.isLoadingDoc).toBe(false)
  })

  it('ends loading with an empty doc when the load fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    fakeApi.getLatestDoc.mockRejectedValueOnce(new Error('network'))
    const { result } = renderHook(() => useGeneratedDoc(1, 1, 'discovery'))
    await waitFor(() => expect(result.current.isLoadingDoc).toBe(false))
    expect(result.current.generatedDoc).toBe('')
  })

  it('setGeneratedDoc replaces the shown doc', async () => {
    const { result } = renderHook(() => useGeneratedDoc(1, 1, 'discovery'))
    await waitFor(() => expect(result.current.isLoadingDoc).toBe(false))
    act(() => result.current.setGeneratedDoc('ידני'))
    expect(result.current.generatedDoc).toBe('ידני')
  })
})
