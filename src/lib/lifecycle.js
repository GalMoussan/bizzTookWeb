import { flush } from './saveQueue.js'
import { setKeepalive } from './supabase.js'

/** Flush pending saves when the page is hidden or unloaded. Returns an uninstall function. */
export function installLifecycleFlush(target = window) {
  const flushForExit = () => {
    setKeepalive(true)
    flush().finally(() => setKeepalive(false))
  }
  const onVisibility = () => {
    if (document.visibilityState === 'hidden') flushForExit()
  }
  target.addEventListener('pagehide', flushForExit)
  document.addEventListener('visibilitychange', onVisibility)
  return () => {
    target.removeEventListener('pagehide', flushForExit)
    document.removeEventListener('visibilitychange', onVisibility)
  }
}
