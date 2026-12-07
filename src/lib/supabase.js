import { createClient } from '@supabase/supabase-js'

// While the page is being hidden/unloaded, small writes use `keepalive` so the
// final flush survives navigation. Kept off otherwise: browsers cap the total
// in-flight keepalive body size (64 KB) and large BPMN XML writes would fail.
const KEEPALIVE_MAX_BYTES = 60_000
let keepaliveEnabled = false

export function setKeepalive(enabled) {
  keepaliveEnabled = enabled
}

function fetchWithOptionalKeepalive(input, init = {}) {
  if (
    keepaliveEnabled &&
    init.method &&
    init.method !== 'GET' &&
    typeof init.body === 'string' &&
    init.body.length < KEEPALIVE_MAX_BYTES
  ) {
    return fetch(input, { ...init, keepalive: true })
  }
  return fetch(input, init)
}

export const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY,
  {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    global: { fetch: fetchWithOptionalKeepalive },
  },
)
