/**
 * Data + generation facade. Same method names and return shapes as the desktop
 * `window.electronAPI` (electron/preload.ts), backed by Supabase (RLS enforced)
 * and the same-origin /api/generate function.
 */
import { supabase } from './supabase.js'
import {
  validateClientId,
  validateStage,
  validateNonEmptyString,
  validateString,
  validateScaleValue,
} from './validators.js'
import { getApiKey, setApiKey, removeApiKey } from './apiKey.js'

export { getApiKey, setApiKey, removeApiKey }

export const NO_API_KEY_MESSAGE = 'לא הוגדר מפתח API. הגדר אותו בהגדרות.'
export const NO_API_KEY_CODE = 'NO_API_KEY'

const CLIENT_COLUMNS = 'id,name,business_name,created_at,updated_at'

function unwrap({ data, error }) {
  if (error) throw new Error(error.message)
  return data
}

function toMap(rows, keyCol, valueCol) {
  const result = {}
  for (const row of rows) result[row[keyCol]] = row[valueCol]
  return result
}

// ─── Clients ────────────────────────────────────────────────────────────

export async function getClients() {
  return unwrap(
    await supabase
      .from('clients')
      .select(CLIENT_COLUMNS)
      .order('updated_at', { ascending: false }),
  )
}

export async function getClient(id) {
  validateClientId(id)
  return unwrap(await supabase.from('clients').select(CLIENT_COLUMNS).eq('id', id).single())
}

export async function createClient(name, businessName) {
  const validName = validateNonEmptyString(name, 'Client name')
  const business = typeof businessName === 'string' ? businessName.trim() : ''
  return unwrap(
    await supabase
      .from('clients')
      .insert({ name: validName, business_name: business })
      .select(CLIENT_COLUMNS)
      .single(),
  )
}

export async function deleteClient(id) {
  validateClientId(id)
  unwrap(await supabase.from('clients').delete().eq('id', id))
}

// ─── Stage data ─────────────────────────────────────────────────────────

export async function saveField(clientId, stage, key, value) {
  validateClientId(clientId)
  validateStage(stage)
  validateNonEmptyString(key, 'Field key')
  validateString(value, 'Field value')
  unwrap(
    await supabase
      .from('stage_data')
      .upsert(
        { client_id: clientId, stage, field_key: key, field_value: value },
        { onConflict: 'client_id,stage,field_key' },
      ),
  )
}

export async function getStageData(clientId, stage) {
  validateClientId(clientId)
  validateStage(stage)
  const rows = unwrap(
    await supabase
      .from('stage_data')
      .select('field_key,field_value')
      .eq('client_id', clientId)
      .eq('stage', stage),
  )
  return toMap(rows, 'field_key', 'field_value')
}

export async function getAllStageData(clientId) {
  validateClientId(clientId)
  const rows = unwrap(
    await supabase
      .from('stage_data')
      .select('stage,field_key,field_value')
      .eq('client_id', clientId),
  )
  const result = {}
  for (const row of rows) {
    ;(result[row.stage] ??= {})[row.field_key] = row.field_value
  }
  return result
}

// ─── Scales ─────────────────────────────────────────────────────────────

/** `value === null` deletes the rating (desktop could not clear a rating). */
export async function saveScale(clientId, key, value) {
  validateClientId(clientId)
  validateNonEmptyString(key, 'Scale key')
  if (value === null) {
    unwrap(await supabase.from('scale_values').delete().match({ client_id: clientId, scale_key: key }))
    return
  }
  validateScaleValue(value)
  unwrap(
    await supabase
      .from('scale_values')
      .upsert(
        { client_id: clientId, scale_key: key, value },
        { onConflict: 'client_id,scale_key' },
      ),
  )
}

export async function getScales(clientId) {
  validateClientId(clientId)
  const rows = unwrap(
    await supabase.from('scale_values').select('scale_key,value').eq('client_id', clientId),
  )
  return toMap(rows, 'scale_key', 'value')
}

// ─── Generated docs ─────────────────────────────────────────────────────

export async function saveDoc(clientId, stage, type, content) {
  validateClientId(clientId)
  validateStage(stage)
  validateNonEmptyString(type, 'Doc type')
  validateString(content, 'Doc content')
  unwrap(
    await supabase
      .from('generated_docs')
      .insert({ client_id: clientId, stage, doc_type: type, content }),
  )
}

export async function getLatestDoc(clientId, stage, type) {
  validateClientId(clientId)
  validateStage(stage)
  const row = unwrap(
    await supabase
      .from('generated_docs')
      .select('content')
      .eq('client_id', clientId)
      .eq('stage', stage)
      .eq('doc_type', type)
      .order('generated_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
  )
  return row?.content ?? ''
}

export async function getDocs(clientId) {
  validateClientId(clientId)
  return unwrap(
    await supabase
      .from('generated_docs')
      .select('id,client_id,stage,doc_type,content,generated_at')
      .eq('client_id', clientId)
      .order('generated_at', { ascending: false }),
  )
}

// ─── Stage completion ───────────────────────────────────────────────────

export async function markStageComplete(clientId, stage) {
  validateClientId(clientId)
  validateStage(stage)
  unwrap(
    await supabase
      .from('stage_completion')
      .upsert(
        { client_id: clientId, stage },
        { onConflict: 'client_id,stage', ignoreDuplicates: true },
      ),
  )
}

export async function unmarkStageComplete(clientId, stage) {
  validateClientId(clientId)
  validateStage(stage)
  unwrap(await supabase.from('stage_completion').delete().match({ client_id: clientId, stage }))
}

export async function getCompletedStages(clientId) {
  validateClientId(clientId)
  const rows = unwrap(
    await supabase
      .from('stage_completion')
      .select('stage')
      .eq('client_id', clientId)
      .order('stage', { ascending: true }),
  )
  return rows.map((r) => r.stage)
}

export async function isStageComplete(clientId, stage) {
  validateClientId(clientId)
  validateStage(stage)
  const { count, error } = await supabase
    .from('stage_completion')
    .select('stage', { count: 'exact', head: true })
    .eq('client_id', clientId)
    .eq('stage', stage)
  if (error) throw new Error(error.message)
  return (count ?? 0) > 0
}

// ─── Export ─────────────────────────────────────────────────────────────

/** Same shape as desktop exportClientData, plus `completedStages`. Returns a JSON string. */
export async function exportClientData(clientId) {
  const [client, stageData, scales, docs, completedStages] = await Promise.all([
    getClient(clientId),
    getAllStageData(clientId),
    getScales(clientId),
    getDocs(clientId),
    getCompletedStages(clientId),
  ])
  return JSON.stringify(
    { client, stageData, scales, docs, completedStages, exportedAt: new Date().toISOString() },
    null,
    2,
  )
}

// ─── AI generation ──────────────────────────────────────────────────────

/**
 * payload: { clientId, stage, clientName, businessName, stageData, scaleData }
 * Resolves to the generated document text.
 */
export async function generateDoc(payload) {
  const key = getApiKey()
  if (!key) {
    const err = new Error(NO_API_KEY_MESSAGE)
    err.code = NO_API_KEY_CODE
    throw err
  }

  const { data } = await supabase.auth.getSession()
  const token = data?.session?.access_token
  if (!token) throw new Error('נדרשת התחברות')

  const { stage, clientName, businessName, stageData, scaleData } = payload
  let response
  try {
    response = await fetch('/api/generate', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'x-anthropic-api-key': key,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ stage, clientName, businessName, stageData, scaleData }),
    })
  } catch (error) {
    throw new Error(`יצירת המסמך נכשלה: ${error.message}`)
  }

  let body = null
  try {
    body = await response.json()
  } catch {
    // non-JSON body (e.g. platform timeout page)
  }

  if (!response.ok) {
    throw new Error(body?.error || `יצירת המסמך נכשלה: HTTP ${response.status}`)
  }
  if (typeof body?.content !== 'string') {
    throw new Error('יצירת המסמך נכשלה: תשובה לא תקינה מהשרת')
  }
  return body.content
}
