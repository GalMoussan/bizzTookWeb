import { act, renderHook, waitFor } from '@testing-library/react'
import { CompletionProvider, useCompletion } from '../../../src/context/CompletionContext.jsx'
import * as fakeApi from '../../fakes/fakeApi.js'

vi.mock('../../../src/lib/api.js', () => import('../../fakes/fakeApi.js'))

beforeEach(() => {
  fakeApi.__reset()
})

afterEach(() => {
  vi.restoreAllMocks()
})

/** Renders useCompletion inside a provider; `rerender({ clientId })` switches the client. */
function renderCompletion(clientId) {
  let currentId = clientId
  const hook = renderHook(() => useCompletion(), {
    wrapper: ({ children }) => (
      <CompletionProvider clientId={currentId}>{children}</CompletionProvider>
    ),
  })
  return {
    ...hook,
    rerender({ clientId: nextId }) {
      currentId = nextId
      hook.rerender()
    },
  }
}

describe('CompletionContext', () => {
  it('loads the completed stages for the client', async () => {
    const client = fakeApi.__seedClient()
    await fakeApi.markStageComplete(client.id, 3)
    await fakeApi.markStageComplete(client.id, 1)

    const { result } = renderCompletion(client.id)
    expect(result.current.isLoaded).toBe(false)
    await waitFor(() => expect(result.current.isLoaded).toBe(true))
    expect(result.current.completedStages).toEqual([1, 3])
  })

  it('setStageComplete persists and keeps the list sorted', async () => {
    const client = fakeApi.__seedClient()
    await fakeApi.markStageComplete(client.id, 4)
    const { result } = renderCompletion(client.id)
    await waitFor(() => expect(result.current.isLoaded).toBe(true))

    await act(() => result.current.setStageComplete(2, true))
    expect(result.current.completedStages).toEqual([2, 4])
    // Marking twice does not duplicate.
    await act(() => result.current.setStageComplete(2, true))
    expect(result.current.completedStages).toEqual([2, 4])

    await act(() => result.current.setStageComplete(4, false))
    expect(result.current.completedStages).toEqual([2])
    expect(await fakeApi.getCompletedStages(client.id)).toEqual([2])
  })

  it('setStageComplete rejects and leaves state unchanged on failure', async () => {
    const client = fakeApi.__seedClient()
    fakeApi.markStageComplete.mockRejectedValueOnce(new Error('network'))
    const { result } = renderCompletion(client.id)
    await waitFor(() => expect(result.current.isLoaded).toBe(true))

    await act(async () => {
      await expect(result.current.setStageComplete(1, true)).rejects.toThrow('network')
    })
    expect(result.current.completedStages).toEqual([])
  })

  it('reloads for a new client and ignores the previous client’s late response', async () => {
    const a = fakeApi.__seedClient('א')
    const b = fakeApi.__seedClient('ב')
    await fakeApi.markStageComplete(b.id, 5)
    let releaseA
    fakeApi.getCompletedStages.mockImplementationOnce(
      () => new Promise((resolve) => (releaseA = () => resolve([1, 2]))),
    )

    const { result, rerender } = renderCompletion(a.id)
    rerender({ clientId: b.id })
    await waitFor(() => expect(result.current.isLoaded).toBe(true))
    expect(result.current.completedStages).toEqual([5])

    await act(async () => releaseA())
    expect(result.current.completedStages).toEqual([5])
  })

  it('stays unloaded with an empty list when loading fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    fakeApi.getCompletedStages.mockRejectedValueOnce(new Error('network'))
    const client = fakeApi.__seedClient()
    const { result } = renderCompletion(client.id)
    await waitFor(() => expect(console.error).toHaveBeenCalled())
    expect(result.current.isLoaded).toBe(false)
    expect(result.current.completedStages).toEqual([])
  })

  it('useCompletion throws outside the provider', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(() => renderHook(() => useCompletion())).toThrow(
      'useCompletion must be used inside CompletionProvider',
    )
  })
})
