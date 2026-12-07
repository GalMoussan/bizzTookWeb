/**
 * In-memory implementation of the full src/lib/api.js interface.
 *
 * Usage in a test file:
 *   vi.mock('../../src/lib/api.js', () => import('../fakes/fakeApi.js'))
 *   import * as fakeApi from '../fakes/fakeApi.js'
 *   beforeEach(() => fakeApi.__reset())
 *
 * Every method is a vi.fn spy, so tests can assert calls or override with mockImplementationOnce.
 */
import { vi } from 'vitest'

export const NO_API_KEY_MESSAGE = 'לא הוגדר מפתח API. הגדר אותו בהגדרות.'
export const NO_API_KEY_CODE = 'NO_API_KEY'

let db
let nextId
let clock

function freshDb() {
  return { clients: [], stageData: [], scales: [], docs: [], completion: [], apiKey: null }
}

function now() {
  clock += 1
  return new Date(Date.UTC(2026, 0, 1, 0, 0, clock)).toISOString()
}

function touch(clientId) {
  const client = db.clients.find((c) => c.id === clientId)
  if (client) client.updated_at = now()
}

function requireClient(id) {
  const client = db.clients.find((c) => c.id === id)
  if (!client) throw new Error('Client not found')
  return client
}

const defaultGenerate = async (payload) => `מסמך שלב ${payload.stage} עבור ${payload.clientName}`

export const __state = () => db

export function __reset() {
  db = freshDb()
  nextId = 1
  clock = 0
  for (const fn of Object.values(spies)) fn.mockClear()
  generateDoc.mockImplementation(defaultGenerate)
}

/** Seeds a client and returns it. */
export function __seedClient(name = 'לקוח בדיקה', businessName = 'עסק בדיקה') {
  const ts = now()
  const client = { id: nextId++, name, business_name: businessName, created_at: ts, updated_at: ts }
  db.clients.push(client)
  return { ...client }
}

export function __seedField(clientId, stage, key, value) {
  upsertField(clientId, stage, key, value)
}

export function __seedScale(clientId, key, value) {
  db.scales = db.scales.filter((s) => !(s.client_id === clientId && s.scale_key === key))
  db.scales.push({ client_id: clientId, scale_key: key, value })
}

export function __seedDoc(clientId, stage, docType, content) {
  db.docs.push({ id: nextId++, client_id: clientId, stage, doc_type: docType, content, generated_at: now() })
}

function upsertField(clientId, stage, key, value) {
  const row = db.stageData.find(
    (r) => r.client_id === clientId && r.stage === stage && r.field_key === key,
  )
  if (row) row.field_value = value
  else db.stageData.push({ client_id: clientId, stage, field_key: key, field_value: value })
}

export const getClients = vi.fn(async () =>
  [...db.clients].sort((a, b) => b.updated_at.localeCompare(a.updated_at)).map((c) => ({ ...c })),
)

export const getClient = vi.fn(async (id) => ({ ...requireClient(id) }))

export const createClient = vi.fn(async (name, businessName) => {
  if (typeof name !== 'string' || !name.trim()) throw new Error('Client name must be a non-empty string')
  return __seedClient(name.trim(), (businessName ?? '').trim())
})

export const deleteClient = vi.fn(async (id) => {
  db.clients = db.clients.filter((c) => c.id !== id)
  for (const table of ['stageData', 'scales', 'docs', 'completion']) {
    db[table] = db[table].filter((r) => r.client_id !== id)
  }
})

export const saveField = vi.fn(async (clientId, stage, key, value) => {
  requireClient(clientId)
  upsertField(clientId, stage, key, value)
  touch(clientId)
})

export const getStageData = vi.fn(async (clientId, stage) => {
  const result = {}
  for (const r of db.stageData) {
    if (r.client_id === clientId && r.stage === stage) result[r.field_key] = r.field_value
  }
  return result
})

export const getAllStageData = vi.fn(async (clientId) => {
  const result = {}
  for (const r of db.stageData) {
    if (r.client_id === clientId) (result[r.stage] ??= {})[r.field_key] = r.field_value
  }
  return result
})

export const saveScale = vi.fn(async (clientId, key, value) => {
  requireClient(clientId)
  db.scales = db.scales.filter((s) => !(s.client_id === clientId && s.scale_key === key))
  if (value !== null) {
    if (!Number.isInteger(value) || value < 1 || value > 5) {
      throw new Error('Scale value must be an integer between 1 and 5')
    }
    db.scales.push({ client_id: clientId, scale_key: key, value })
  }
  touch(clientId)
})

export const getScales = vi.fn(async (clientId) => {
  const result = {}
  for (const s of db.scales) if (s.client_id === clientId) result[s.scale_key] = s.value
  return result
})

export const saveDoc = vi.fn(async (clientId, stage, type, content) => {
  requireClient(clientId)
  __seedDoc(clientId, stage, type, content)
  touch(clientId)
})

export const getLatestDoc = vi.fn(async (clientId, stage, type) => {
  const matches = db.docs.filter(
    (d) => d.client_id === clientId && d.stage === stage && d.doc_type === type,
  )
  return matches.at(-1)?.content ?? ''
})

export const getDocs = vi.fn(async (clientId) =>
  db.docs.filter((d) => d.client_id === clientId).reverse().map((d) => ({ ...d })),
)

export const markStageComplete = vi.fn(async (clientId, stage) => {
  if (!db.completion.some((c) => c.client_id === clientId && c.stage === stage)) {
    db.completion.push({ client_id: clientId, stage })
  }
})

export const unmarkStageComplete = vi.fn(async (clientId, stage) => {
  db.completion = db.completion.filter((c) => !(c.client_id === clientId && c.stage === stage))
})

export const getCompletedStages = vi.fn(async (clientId) =>
  db.completion
    .filter((c) => c.client_id === clientId)
    .map((c) => c.stage)
    .sort((a, b) => a - b),
)

export const isStageComplete = vi.fn(async (clientId, stage) =>
  db.completion.some((c) => c.client_id === clientId && c.stage === stage),
)

export const exportClientData = vi.fn(async (clientId) =>
  JSON.stringify(
    {
      client: { ...requireClient(clientId) },
      stageData: await getAllStageData(clientId),
      scales: await getScales(clientId),
      docs: await getDocs(clientId),
      completedStages: await getCompletedStages(clientId),
      exportedAt: new Date().toISOString(),
    },
    null,
    2,
  ),
)

export const generateDoc = vi.fn(defaultGenerate)

export const getApiKey = vi.fn(() => db.apiKey)
export const setApiKey = vi.fn((key) => {
  db.apiKey = key.trim()
  return db.apiKey
})
export const removeApiKey = vi.fn(() => {
  db.apiKey = null
})

const spies = {
  getClients, getClient, createClient, deleteClient, saveField, getStageData, getAllStageData,
  saveScale, getScales, saveDoc, getLatestDoc, getDocs, markStageComplete, unmarkStageComplete,
  getCompletedStages, isStageComplete, exportClientData, generateDoc, getApiKey, setApiKey,
  removeApiKey,
}

__reset()
