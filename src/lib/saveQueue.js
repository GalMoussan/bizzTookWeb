/**
 * Debounced, ordered auto-save queue (module singleton).
 *
 * - Field writes are debounced 300 ms per `clientId:stage:key`; only the latest value is sent.
 * - Scale writes are sent immediately.
 * - Writes to the same id are chained, so an older value can never land after a newer one.
 * - `flush()` sends everything pending now and resolves once all in-flight writes settle.
 * - A failed write stays queued and is retried once after 2 s; if that fails too, it stays
 *   queued (sent again on the next flush) and the status is `error` until a write succeeds.
 */
import * as api from './api.js'

export const FIELD_DEBOUNCE_MS = 300
export const RETRY_DELAY_MS = 2000

/** id -> { run: () => Promise, attempt: number, timer: TimeoutId | null } */
const pending = new Map()
/** id -> Promise (tail of the write chain for that id; never rejects) */
const chains = new Map()
const listeners = new Set()
let inflight = 0
let status = 'idle'

function setStatus(next) {
  if (next === status) return
  status = next
  for (const listener of listeners) listener(status)
}

export function getStatus() {
  return status
}

/** Subscribe to `idle | saving | saved | error`. Returns an unsubscribe function. */
export function subscribe(listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function queue(id, run, attempt, delay) {
  const previous = pending.get(id)
  clearTimeout(previous?.timer)
  const entry = { run, attempt, timer: null }
  if (delay !== null) entry.timer = setTimeout(() => send(id), delay)
  pending.set(id, entry)
  return entry
}

function send(id) {
  const entry = pending.get(id)
  if (!entry) return chains.get(id) ?? Promise.resolve()
  clearTimeout(entry.timer)
  pending.delete(id)

  inflight += 1
  setStatus('saving')

  const previous = chains.get(id) ?? Promise.resolve()
  const tail = previous.then(async () => {
    try {
      await entry.run()
      inflight -= 1
      if (inflight === 0) setStatus('saved')
    } catch (error) {
      inflight -= 1
      console.error('Auto-save failed:', error)
      // A newer value for this id supersedes the failed one.
      if (!pending.has(id)) {
        if (entry.attempt === 0) {
          queue(id, entry.run, 1, RETRY_DELAY_MS)
        } else {
          queue(id, entry.run, 1, null)
        }
      }
      if (entry.attempt > 0) setStatus('error')
      else if (inflight === 0 && status === 'saving') setStatus('idle')
    }
  })
  chains.set(id, tail)
  tail.then(() => {
    if (chains.get(id) === tail) chains.delete(id)
  })
  return tail
}

export function scheduleField(clientId, stage, key, value) {
  const id = `field:${clientId}:${stage}:${key}`
  queue(id, () => api.saveField(clientId, stage, key, value), 0, FIELD_DEBOUNCE_MS)
}

/** Writes a scale immediately. `value === null` deletes the rating. */
export function saveScaleNow(clientId, key, value) {
  const id = `scale:${clientId}:${key}`
  queue(id, () => api.saveScale(clientId, key, value), 0, null)
  return send(id)
}

export function hasPending() {
  return pending.size > 0 || inflight > 0
}

/** Sends every pending write now; resolves when all in-flight writes have settled. */
export async function flush() {
  for (const id of [...pending.keys()]) send(id)
  await Promise.all([...chains.values()])
}

/** Test helper: drops all state. */
export function __resetForTests() {
  for (const entry of pending.values()) clearTimeout(entry.timer)
  pending.clear()
  chains.clear()
  listeners.clear()
  inflight = 0
  status = 'idle'
}
