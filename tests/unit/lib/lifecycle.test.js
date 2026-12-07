import { installLifecycleFlush } from '../../../src/lib/lifecycle.js'
import * as saveQueue from '../../../src/lib/saveQueue.js'
import { setKeepalive } from '../../../src/lib/supabase.js'
import * as fakeApi from '../../fakes/fakeApi.js'

vi.mock('../../../src/lib/api.js', () => import('../../fakes/fakeApi.js'))
vi.mock('../../../src/lib/supabase.js', () => ({ setKeepalive: vi.fn(), supabase: {} }))

let client
let uninstall

function setVisibility(state) {
  Object.defineProperty(document, 'visibilityState', { value: state, configurable: true })
}

beforeEach(() => {
  vi.useFakeTimers()
  fakeApi.__reset()
  saveQueue.__resetForTests()
  setKeepalive.mockClear()
  client = fakeApi.__seedClient()
  uninstall = installLifecycleFlush(window)
})

afterEach(() => {
  uninstall()
  delete document.visibilityState
  vi.useRealTimers()
})

describe('installLifecycleFlush', () => {
  it('flushes pending saves with keepalive on pagehide, then turns keepalive off', async () => {
    saveQueue.scheduleField(client.id, 1, 'biz_desc', 'אחרון')
    window.dispatchEvent(new Event('pagehide'))

    expect(setKeepalive).toHaveBeenNthCalledWith(1, true)
    await vi.waitFor(() => expect(setKeepalive).toHaveBeenNthCalledWith(2, false))
    expect(fakeApi.saveField).toHaveBeenCalledWith(client.id, 1, 'biz_desc', 'אחרון')
    expect(await fakeApi.getStageData(client.id, 1)).toEqual({ biz_desc: 'אחרון' })
  })

  it('flushes when the document becomes hidden but not when it becomes visible', async () => {
    saveQueue.scheduleField(client.id, 1, 'biz_desc', 'ערך')

    setVisibility('visible')
    document.dispatchEvent(new Event('visibilitychange'))
    await vi.advanceTimersByTimeAsync(0)
    expect(setKeepalive).not.toHaveBeenCalled()
    expect(fakeApi.saveField).not.toHaveBeenCalled()

    setVisibility('hidden')
    document.dispatchEvent(new Event('visibilitychange'))
    expect(setKeepalive).toHaveBeenCalledWith(true)
    await vi.waitFor(() => expect(fakeApi.saveField).toHaveBeenCalledTimes(1))
  })

  it('the returned function uninstalls both listeners', async () => {
    uninstall()
    saveQueue.scheduleField(client.id, 1, 'biz_desc', 'ערך')
    window.dispatchEvent(new Event('pagehide'))
    setVisibility('hidden')
    document.dispatchEvent(new Event('visibilitychange'))
    await vi.advanceTimersByTimeAsync(0)

    expect(setKeepalive).not.toHaveBeenCalled()
    expect(fakeApi.saveField).not.toHaveBeenCalled()
  })
})
