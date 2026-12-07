import * as saveQueue from '../../../src/lib/saveQueue.js'
import * as fakeApi from '../../fakes/fakeApi.js'

vi.mock('../../../src/lib/api.js', () => import('../../fakes/fakeApi.js'))

let client

beforeEach(() => {
  vi.useFakeTimers()
  fakeApi.__reset()
  saveQueue.__resetForTests()
  client = fakeApi.__seedClient()
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

function deferred() {
  let resolve
  let reject
  const promise = new Promise((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

describe('saveQueue field debounce', () => {
  it('sends only the last value after 300 ms of quiet', async () => {
    saveQueue.scheduleField(client.id, 1, 'biz_desc', 'א')
    await vi.advanceTimersByTimeAsync(200)
    saveQueue.scheduleField(client.id, 1, 'biz_desc', 'אב')
    await vi.advanceTimersByTimeAsync(200)
    saveQueue.scheduleField(client.id, 1, 'biz_desc', 'אבג')

    await vi.advanceTimersByTimeAsync(299)
    expect(fakeApi.saveField).not.toHaveBeenCalled()

    await vi.advanceTimersByTimeAsync(1)
    expect(fakeApi.saveField).toHaveBeenCalledTimes(1)
    expect(fakeApi.saveField).toHaveBeenCalledWith(client.id, 1, 'biz_desc', 'אבג')
    expect(await fakeApi.getStageData(client.id, 1)).toEqual({ biz_desc: 'אבג' })
  })

  it('flush() sends pending writes immediately and resolves after they land', async () => {
    saveQueue.scheduleField(client.id, 2, 'notes', 'טקסט')
    expect(saveQueue.hasPending()).toBe(true)

    await saveQueue.flush()

    expect(fakeApi.saveField).toHaveBeenCalledWith(client.id, 2, 'notes', 'טקסט')
    expect(await fakeApi.getStageData(client.id, 2)).toEqual({ notes: 'טקסט' })
    expect(saveQueue.hasPending()).toBe(false)

    // The debounce timer was cancelled: nothing is sent twice.
    await vi.advanceTimersByTimeAsync(1000)
    expect(fakeApi.saveField).toHaveBeenCalledTimes(1)
  })

  it('debounces different keys independently', async () => {
    saveQueue.scheduleField(client.id, 1, 'a', '1')
    saveQueue.scheduleField(client.id, 1, 'b', '2')
    saveQueue.scheduleField(client.id, 3, 'a', '3')
    await vi.advanceTimersByTimeAsync(300)

    expect(fakeApi.saveField).toHaveBeenCalledTimes(3)
    expect(await fakeApi.getStageData(client.id, 1)).toEqual({ a: '1', b: '2' })
    expect(await fakeApi.getStageData(client.id, 3)).toEqual({ a: '3' })
  })

  it('flush() with nothing pending resolves without writing', async () => {
    await saveQueue.flush()
    expect(fakeApi.saveField).not.toHaveBeenCalled()
    expect(saveQueue.getStatus()).toBe('idle')
  })
})

describe('saveQueue ordering', () => {
  it('never lets an older write for the same id land after a newer one', async () => {
    const first = deferred()
    fakeApi.saveScale.mockImplementationOnce(() => first.promise)

    const p1 = saveQueue.saveScaleNow(client.id, 'scale_x', 2)
    const p2 = saveQueue.saveScaleNow(client.id, 'scale_x', 4)
    await vi.advanceTimersByTimeAsync(0)

    // The second write waits for the first one to finish.
    expect(fakeApi.saveScale).toHaveBeenCalledTimes(1)
    expect(saveQueue.hasPending()).toBe(true)

    first.resolve()
    await Promise.all([p1, p2])

    expect(fakeApi.saveScale).toHaveBeenCalledTimes(2)
    expect(fakeApi.saveScale.mock.calls[1]).toEqual([client.id, 'scale_x', 4])
    expect(await fakeApi.getScales(client.id)).toEqual({ scale_x: 4 })
  })

  it('a slow write for one id does not block another id', async () => {
    const slow = deferred()
    fakeApi.saveScale.mockImplementationOnce(() => slow.promise)

    saveQueue.saveScaleNow(client.id, 'scale_a', 1)
    await saveQueue.saveScaleNow(client.id, 'scale_b', 5)

    expect(await fakeApi.getScales(client.id)).toEqual({ scale_b: 5 })
    slow.resolve()
    await saveQueue.flush()
  })

  it('saveScaleNow(null) deletes the rating', async () => {
    fakeApi.__seedScale(client.id, 'scale_x', 3)
    await saveQueue.saveScaleNow(client.id, 'scale_x', null)
    expect(fakeApi.saveScale).toHaveBeenCalledWith(client.id, 'scale_x', null)
    expect(await fakeApi.getScales(client.id)).toEqual({})
  })
})

describe('saveQueue status', () => {
  it('goes idle → saving → saved and notifies subscribers', async () => {
    const seen = []
    saveQueue.subscribe((s) => seen.push(s))
    expect(saveQueue.getStatus()).toBe('idle')

    const p = saveQueue.saveScaleNow(client.id, 'scale_x', 3)
    expect(saveQueue.getStatus()).toBe('saving')
    await p

    expect(saveQueue.getStatus()).toBe('saved')
    expect(seen).toEqual(['saving', 'saved'])
  })

  it('unsubscribe stops notifications', async () => {
    const listener = vi.fn()
    const unsubscribe = saveQueue.subscribe(listener)
    unsubscribe()
    await saveQueue.saveScaleNow(client.id, 'scale_x', 3)
    expect(listener).not.toHaveBeenCalled()
  })

  it('retries a failed write once after 2 s, then reports error until a write succeeds', async () => {
    fakeApi.saveField.mockRejectedValueOnce(new Error('network')).mockRejectedValueOnce(new Error('network'))

    saveQueue.scheduleField(client.id, 1, 'biz_desc', 'ערך')
    await vi.advanceTimersByTimeAsync(300)
    expect(fakeApi.saveField).toHaveBeenCalledTimes(1)
    // First failure is silent while the retry is queued.
    expect(saveQueue.getStatus()).toBe('idle')
    expect(saveQueue.hasPending()).toBe(true)

    await vi.advanceTimersByTimeAsync(1999)
    expect(fakeApi.saveField).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(1)
    expect(fakeApi.saveField).toHaveBeenCalledTimes(2)
    expect(saveQueue.getStatus()).toBe('error')

    // No further automatic retries.
    await vi.advanceTimersByTimeAsync(10_000)
    expect(fakeApi.saveField).toHaveBeenCalledTimes(2)
    expect(saveQueue.getStatus()).toBe('error')

    // Still queued: the next flush sends it, and success clears the error.
    await saveQueue.flush()
    expect(fakeApi.saveField).toHaveBeenCalledTimes(3)
    expect(saveQueue.getStatus()).toBe('saved')
    expect(await fakeApi.getStageData(client.id, 1)).toEqual({ biz_desc: 'ערך' })
  })

  it('a retry that succeeds lands the value and ends in saved', async () => {
    fakeApi.saveScale.mockRejectedValueOnce(new Error('network'))
    await saveQueue.saveScaleNow(client.id, 'scale_x', 2)
    expect(await fakeApi.getScales(client.id)).toEqual({})

    await vi.advanceTimersByTimeAsync(2000)
    expect(fakeApi.saveScale).toHaveBeenCalledTimes(2)
    expect(saveQueue.getStatus()).toBe('saved')
    expect(await fakeApi.getScales(client.id)).toEqual({ scale_x: 2 })
  })

  it('a newer value supersedes a failed one (no stale retry)', async () => {
    fakeApi.saveField.mockImplementationOnce(async () => {
      saveQueue.scheduleField(client.id, 1, 'k', 'חדש')
      throw new Error('network')
    })
    saveQueue.scheduleField(client.id, 1, 'k', 'ישן')
    await vi.advanceTimersByTimeAsync(300)
    await vi.advanceTimersByTimeAsync(2000)

    expect(fakeApi.saveField.mock.calls.map((c) => c[3])).toEqual(['ישן', 'חדש'])
    expect(await fakeApi.getStageData(client.id, 1)).toEqual({ k: 'חדש' })
  })
})
