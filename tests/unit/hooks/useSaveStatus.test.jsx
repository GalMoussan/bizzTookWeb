import { act, renderHook, waitFor } from '@testing-library/react'
import { useSaveStatus } from '../../../src/hooks/useSaveStatus.js'
import * as saveQueue from '../../../src/lib/saveQueue.js'
import * as fakeApi from '../../fakes/fakeApi.js'

vi.mock('../../../src/lib/api.js', () => import('../../fakes/fakeApi.js'))

beforeEach(() => {
  fakeApi.__reset()
  saveQueue.__resetForTests()
})

describe('useSaveStatus', () => {
  it('tracks the save queue status', async () => {
    const client = fakeApi.__seedClient()
    let release
    fakeApi.saveScale.mockImplementationOnce(() => new Promise((resolve) => (release = resolve)))

    const { result } = renderHook(() => useSaveStatus())
    expect(result.current).toBe('idle')

    let pending
    act(() => {
      pending = saveQueue.saveScaleNow(client.id, 'scale_x', 3)
    })
    expect(result.current).toBe('saving')
    await waitFor(() => expect(fakeApi.saveScale).toHaveBeenCalled())
    expect(result.current).toBe('saving')

    await act(async () => {
      release()
      await pending
    })
    expect(result.current).toBe('saved')
  })
})
