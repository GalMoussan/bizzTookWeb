import { act, renderHook, waitFor } from '@testing-library/react'
import { useStageData } from '../../../src/hooks/useStageData.js'
import * as saveQueue from '../../../src/lib/saveQueue.js'
import * as fakeApi from '../../fakes/fakeApi.js'

vi.mock('../../../src/lib/api.js', () => import('../../fakes/fakeApi.js'))

beforeEach(() => {
  fakeApi.__reset()
  saveQueue.__resetForTests()
})

describe('useStageData', () => {
  it('loads stage fields and scales without writing anything on mount (B1)', async () => {
    const client = fakeApi.__seedClient()
    fakeApi.__seedField(client.id, 1, 'biz_desc', 'תיאור')
    fakeApi.__seedScale(client.id, 'scale_meetings', 4)

    const { result } = renderHook(() => useStageData(client.id, 1))
    await waitFor(() => expect(result.current.isLoading).toBe(false))

    expect(result.current.stageData).toEqual({ biz_desc: 'תיאור' })
    expect(result.current.scaleData).toEqual({ scale_meetings: 4 })
    await saveQueue.flush()
    expect(fakeApi.saveField).not.toHaveBeenCalled()
    expect(fakeApi.saveScale).not.toHaveBeenCalled()
  })

  it('flushes the last pending keystroke on unmount (B2)', async () => {
    const client = fakeApi.__seedClient()
    const { result, unmount } = renderHook(() => useStageData(client.id, 1))
    await waitFor(() => expect(result.current.isLoading).toBe(false))

    act(() => result.current.updateField('biz_desc', 'אחרון'))
    unmount()
    await saveQueue.flush()

    expect(await fakeApi.getStageData(client.id, 1)).toEqual({ biz_desc: 'אחרון' })
  })

  it("never writes client A's ratings into client B when switching clients (B3)", async () => {
    const a = fakeApi.__seedClient('א')
    const b = fakeApi.__seedClient('ב')
    fakeApi.__seedScale(a.id, 'scale_tools', 5)

    const { result, rerender } = renderHook(({ id }) => useStageData(id, 1), {
      initialProps: { id: a.id },
    })
    await waitFor(() => expect(result.current.scaleData).toEqual({ scale_tools: 5 }))

    rerender({ id: b.id })
    await waitFor(() => expect(result.current.isLoading).toBe(false))
    await saveQueue.flush()

    expect(result.current.scaleData).toEqual({})
    expect(await fakeApi.getScales(b.id)).toEqual({})
    expect(fakeApi.saveScale).not.toHaveBeenCalled()
  })

  it('updateScale(null) deletes the rating', async () => {
    const client = fakeApi.__seedClient()
    fakeApi.__seedScale(client.id, 'scale_ops', 3)
    const { result } = renderHook(() => useStageData(client.id, 1))
    await waitFor(() => expect(result.current.scaleData).toEqual({ scale_ops: 3 }))

    await act(async () => result.current.updateScale('scale_ops', null))
    await saveQueue.flush()

    expect(result.current.scaleData).toEqual({})
    expect(await fakeApi.getScales(client.id)).toEqual({})
  })

  it('keeps edits made while the initial load is still in flight', async () => {
    const client = fakeApi.__seedClient()
    fakeApi.__seedField(client.id, 1, 'biz_age', 'שנה')
    let release
    fakeApi.getStageData.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          release = () => resolve({ biz_age: 'שנה', biz_desc: 'ישן' })
        }),
    )
    const { result } = renderHook(() => useStageData(client.id, 1))
    act(() => result.current.updateField('biz_desc', 'חדש'))
    await act(async () => release())
    await waitFor(() => expect(result.current.isLoading).toBe(false))

    expect(result.current.stageData).toEqual({ biz_age: 'שנה', biz_desc: 'חדש' })
  })
})

describe('readStageData / readScales', () => {
  beforeEach(() => {
    fakeApi.__reset()
    saveQueue.__resetForTests()
  })

  it('flush pending writes before reading another stage', async () => {
    const { readStageData, readScales } = await import('../../../src/hooks/useStageData.js')
    const client = fakeApi.__seedClient()
    saveQueue.scheduleField(client.id, 1, 'meeting_count', '7')
    saveQueue.saveScaleNow(client.id, 'scale_ops', 2)

    expect(await readStageData(client.id, 1)).toEqual({ meeting_count: '7' })
    expect(await readScales(client.id)).toEqual({ scale_ops: 2 })
  })
})
