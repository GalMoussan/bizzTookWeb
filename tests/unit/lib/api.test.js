import * as api from '../../../src/lib/api.js'
import { API_KEY_STORAGE_KEY } from '../../../src/lib/apiKey.js'

/**
 * Chainable Supabase query-builder fake. Every `from(table)` creates a record of
 * `[method, ...args]` calls; awaiting the builder resolves to `sb.respond(record)`.
 */
const sb = vi.hoisted(() => {
  const state = {
    calls: [],
    respond: () => ({ data: null, error: null }),
    auth: { getSession: vi.fn() },
  }
  state.from = (table) => {
    const record = { table, ops: [] }
    state.calls.push(record)
    const builder = new Proxy(
      {},
      {
        get(_target, prop) {
          if (prop === 'then') {
            return (resolve, reject) =>
              Promise.resolve()
                .then(() => state.respond(record))
                .then(resolve, reject)
          }
          return (...args) => {
            record.ops.push([prop, ...args])
            return builder
          }
        },
      },
    )
    return builder
  }
  return state
})

vi.mock('../../../src/lib/supabase.js', () => ({
  supabase: { from: (table) => sb.from(table), auth: sb.auth },
  setKeepalive: () => {},
}))

const VALID_KEY = 'sk-ant-1234567890abcdefghijklmnop'

function respondWith(data, error = null) {
  sb.respond = () => ({ data, error })
}

function lastCall() {
  return sb.calls.at(-1)
}

function op(record, name) {
  return record.ops.filter(([m]) => m === name).map(([, ...args]) => args)
}

beforeEach(() => {
  sb.calls.length = 0
  sb.respond = () => ({ data: null, error: null })
  sb.auth.getSession.mockReset()
  sb.auth.getSession.mockResolvedValue({ data: { session: { access_token: 'jwt-token' } } })
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('clients', () => {
  it('getClients orders by updated_at desc', async () => {
    respondWith([{ id: 1, name: 'א' }])
    expect(await api.getClients()).toEqual([{ id: 1, name: 'א' }])
    const rec = lastCall()
    expect(rec.table).toBe('clients')
    expect(op(rec, 'order')).toEqual([['updated_at', { ascending: false }]])
  })

  it('getClient filters by id and returns a single row', async () => {
    respondWith({ id: 7, name: 'ב' })
    expect(await api.getClient(7)).toEqual({ id: 7, name: 'ב' })
    expect(op(lastCall(), 'eq')).toEqual([['id', 7]])
    expect(op(lastCall(), 'single')).toHaveLength(1)
  })

  it('createClient trims and inserts name + business_name', async () => {
    respondWith({ id: 3, name: 'דנה', business_name: '' })
    const created = await api.createClient('  דנה  ', undefined)
    expect(created.id).toBe(3)
    expect(op(lastCall(), 'insert')).toEqual([[{ name: 'דנה', business_name: '' }]])

    await api.createClient('רון', '  מאפייה ')
    expect(op(lastCall(), 'insert')).toEqual([[{ name: 'רון', business_name: 'מאפייה' }]])
  })

  it('createClient rejects an empty name without querying', async () => {
    await expect(api.createClient('   ', 'x')).rejects.toThrow('Client name must be a non-empty string')
    expect(sb.calls).toHaveLength(0)
  })

  it('deleteClient deletes by id', async () => {
    await api.deleteClient(4)
    const rec = lastCall()
    expect(rec.table).toBe('clients')
    expect(op(rec, 'delete')).toHaveLength(1)
    expect(op(rec, 'eq')).toEqual([['id', 4]])
  })

  it('rejects an invalid client id without querying', async () => {
    await expect(api.getClient('1')).rejects.toThrow('Invalid client ID')
    await expect(api.deleteClient(0)).rejects.toThrow('Invalid client ID')
    expect(sb.calls).toHaveLength(0)
  })

  it('throws the Supabase error message', async () => {
    respondWith(null, { message: 'permission denied' })
    await expect(api.getClients()).rejects.toThrow('permission denied')
  })
})

describe('stage data', () => {
  it('saveField upserts on (client_id, stage, field_key)', async () => {
    await api.saveField(2, 3, 'bpmn_xml', '<xml/>')
    const rec = lastCall()
    expect(rec.table).toBe('stage_data')
    expect(op(rec, 'upsert')).toEqual([
      [
        { client_id: 2, stage: 3, field_key: 'bpmn_xml', field_value: '<xml/>' },
        { onConflict: 'client_id,stage,field_key' },
      ],
    ])
  })

  it('saveField validates stage, key and value', async () => {
    await expect(api.saveField(1, 6, 'k', 'v')).rejects.toThrow('Invalid stage number (must be 1-5)')
    await expect(api.saveField(1, 1, ' ', 'v')).rejects.toThrow('Field key must be a non-empty string')
    await expect(api.saveField(1, 1, 'k', 5)).rejects.toThrow('Field value must be a string')
    expect(sb.calls).toHaveLength(0)
  })

  it('getStageData filters by client and stage and returns a key → value map', async () => {
    respondWith([
      { field_key: 'a', field_value: '1' },
      { field_key: 'b', field_value: '' },
    ])
    expect(await api.getStageData(5, 2)).toEqual({ a: '1', b: '' })
    expect(op(lastCall(), 'eq')).toEqual([
      ['client_id', 5],
      ['stage', 2],
    ])
  })

  it('getAllStageData nests rows by stage', async () => {
    respondWith([
      { stage: 1, field_key: 'a', field_value: '1' },
      { stage: 2, field_key: 'b', field_value: '2' },
      { stage: 1, field_key: 'c', field_value: '3' },
    ])
    expect(await api.getAllStageData(5)).toEqual({ 1: { a: '1', c: '3' }, 2: { b: '2' } })
    expect(op(lastCall(), 'eq')).toEqual([['client_id', 5]])
  })
})

describe('scales', () => {
  it('saveScale upserts on (client_id, scale_key)', async () => {
    await api.saveScale(1, 'scale_tools', 4)
    const rec = lastCall()
    expect(rec.table).toBe('scale_values')
    expect(op(rec, 'upsert')).toEqual([
      [{ client_id: 1, scale_key: 'scale_tools', value: 4 }, { onConflict: 'client_id,scale_key' }],
    ])
  })

  it('saveScale(null) deletes the rating instead of upserting', async () => {
    await api.saveScale(1, 'scale_tools', null)
    const rec = lastCall()
    expect(rec.table).toBe('scale_values')
    expect(op(rec, 'delete')).toHaveLength(1)
    expect(op(rec, 'match')).toEqual([[{ client_id: 1, scale_key: 'scale_tools' }]])
    expect(op(rec, 'upsert')).toHaveLength(0)
  })

  it('saveScale rejects out-of-range values', async () => {
    await expect(api.saveScale(1, 'k', 6)).rejects.toThrow('Scale value must be an integer between 1 and 5')
    expect(sb.calls).toHaveLength(0)
  })

  it('getScales returns a key → number map', async () => {
    respondWith([
      { scale_key: 'x', value: 2 },
      { scale_key: 'y', value: 5 },
    ])
    expect(await api.getScales(9)).toEqual({ x: 2, y: 5 })
    expect(op(lastCall(), 'eq')).toEqual([['client_id', 9]])
  })
})

describe('generated docs', () => {
  it('saveDoc inserts a new row', async () => {
    await api.saveDoc(1, 4, 'spec', 'תוכן')
    expect(lastCall().table).toBe('generated_docs')
    expect(op(lastCall(), 'insert')).toEqual([
      [{ client_id: 1, stage: 4, doc_type: 'spec', content: 'תוכן' }],
    ])
  })

  it('getLatestDoc selects the newest matching doc', async () => {
    respondWith({ content: 'אחרון' })
    expect(await api.getLatestDoc(1, 2, 'solution')).toBe('אחרון')
    const rec = lastCall()
    expect(rec.table).toBe('generated_docs')
    expect(op(rec, 'eq')).toEqual([
      ['client_id', 1],
      ['stage', 2],
      ['doc_type', 'solution'],
    ])
    expect(op(rec, 'order')).toEqual([['generated_at', { ascending: false }]])
    expect(op(rec, 'limit')).toEqual([[1]])
    expect(op(rec, 'maybeSingle')).toHaveLength(1)
  })

  it('getLatestDoc returns an empty string when there is no doc', async () => {
    respondWith(null)
    expect(await api.getLatestDoc(1, 2, 'solution')).toBe('')
  })

  it('getDocs lists the client docs newest first', async () => {
    respondWith([{ id: 1 }])
    expect(await api.getDocs(3)).toEqual([{ id: 1 }])
    expect(op(lastCall(), 'order')).toEqual([['generated_at', { ascending: false }]])
  })
})

describe('stage completion', () => {
  it('markStageComplete upserts with ignoreDuplicates', async () => {
    await api.markStageComplete(1, 2)
    const rec = lastCall()
    expect(rec.table).toBe('stage_completion')
    expect(op(rec, 'upsert')).toEqual([
      [{ client_id: 1, stage: 2 }, { onConflict: 'client_id,stage', ignoreDuplicates: true }],
    ])
  })

  it('unmarkStageComplete deletes the matching row', async () => {
    await api.unmarkStageComplete(1, 2)
    expect(op(lastCall(), 'delete')).toHaveLength(1)
    expect(op(lastCall(), 'match')).toEqual([[{ client_id: 1, stage: 2 }]])
  })

  it('getCompletedStages returns stage numbers ascending', async () => {
    respondWith([{ stage: 1 }, { stage: 3 }])
    expect(await api.getCompletedStages(1)).toEqual([1, 3])
    expect(op(lastCall(), 'order')).toEqual([['stage', { ascending: true }]])
  })

  it('isStageComplete uses an exact head count', async () => {
    sb.respond = () => ({ count: 1, error: null })
    expect(await api.isStageComplete(1, 4)).toBe(true)
    expect(op(lastCall(), 'select')).toEqual([['stage', { count: 'exact', head: true }]])

    sb.respond = () => ({ count: 0, error: null })
    expect(await api.isStageComplete(1, 4)).toBe(false)

    sb.respond = () => ({ count: null, error: { message: 'boom' } })
    await expect(api.isStageComplete(1, 4)).rejects.toThrow('boom')
  })
})

describe('exportClientData', () => {
  it('bundles client, nested stage data, scales, docs and completed stages', async () => {
    sb.respond = (rec) => {
      if (rec.table === 'clients') return { data: { id: 1, name: 'דנה' }, error: null }
      if (rec.table === 'stage_data')
        return { data: [{ stage: 1, field_key: 'a', field_value: 'x' }], error: null }
      if (rec.table === 'scale_values') return { data: [{ scale_key: 's', value: 3 }], error: null }
      if (rec.table === 'generated_docs') return { data: [{ id: 5, content: 'doc' }], error: null }
      if (rec.table === 'stage_completion') return { data: [{ stage: 1 }, { stage: 2 }], error: null }
      throw new Error(`unexpected table ${rec.table}`)
    }
    const parsed = JSON.parse(await api.exportClientData(1))
    expect(parsed).toMatchObject({
      client: { id: 1, name: 'דנה' },
      stageData: { 1: { a: 'x' } },
      scales: { s: 3 },
      docs: [{ id: 5, content: 'doc' }],
      completedStages: [1, 2],
    })
    expect(Number.isNaN(Date.parse(parsed.exportedAt))).toBe(false)
  })
})

describe('generateDoc', () => {
  const payload = {
    clientId: 1,
    stage: 2,
    clientName: 'דנה',
    businessName: 'מאפייה',
    stageData: { a: '1' },
    scaleData: { s: 3 },
  }

  function stubFetch(impl) {
    const fetchMock = vi.fn(impl)
    vi.stubGlobal('fetch', fetchMock)
    return fetchMock
  }

  it('throws NO_API_KEY without calling fetch when no key is stored', async () => {
    const fetchMock = stubFetch()
    const error = await api.generateDoc(payload).catch((e) => e)
    expect(error.code).toBe(api.NO_API_KEY_CODE)
    expect(error.message).toBe(api.NO_API_KEY_MESSAGE)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('posts to /api/generate with Bearer token and the Anthropic key header', async () => {
    localStorage.setItem(API_KEY_STORAGE_KEY, VALID_KEY)
    const fetchMock = stubFetch(async () => ({
      ok: true,
      status: 200,
      json: async () => ({ content: 'מסמך' }),
    }))

    expect(await api.generateDoc(payload)).toBe('מסמך')

    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('/api/generate')
    expect(init.method).toBe('POST')
    expect(init.headers.Authorization).toBe('Bearer jwt-token')
    expect(init.headers['x-anthropic-api-key']).toBe(VALID_KEY)
    expect(JSON.parse(init.body)).toEqual({
      stage: 2,
      clientName: 'דנה',
      businessName: 'מאפייה',
      stageData: { a: '1' },
      scaleData: { s: 3 },
    })
  })

  it('throws the server error message on non-2xx', async () => {
    localStorage.setItem(API_KEY_STORAGE_KEY, VALID_KEY)
    stubFetch(async () => ({ ok: false, status: 401, json: async () => ({ error: 'מפתח API לא תקין' }) }))
    await expect(api.generateDoc(payload)).rejects.toThrow('מפתח API לא תקין')
  })

  it('falls back to the HTTP status when the error body is not JSON', async () => {
    localStorage.setItem(API_KEY_STORAGE_KEY, VALID_KEY)
    stubFetch(async () => ({
      ok: false,
      status: 504,
      json: async () => {
        throw new SyntaxError('Unexpected token')
      },
    }))
    await expect(api.generateDoc(payload)).rejects.toThrow('יצירת המסמך נכשלה: HTTP 504')
  })

  it('rejects a 2xx response without string content', async () => {
    localStorage.setItem(API_KEY_STORAGE_KEY, VALID_KEY)
    stubFetch(async () => ({ ok: true, status: 200, json: async () => ({}) }))
    await expect(api.generateDoc(payload)).rejects.toThrow('יצירת המסמך נכשלה: תשובה לא תקינה מהשרת')
  })

  it('wraps network failures', async () => {
    localStorage.setItem(API_KEY_STORAGE_KEY, VALID_KEY)
    stubFetch(async () => {
      throw new Error('Failed to fetch')
    })
    await expect(api.generateDoc(payload)).rejects.toThrow('יצירת המסמך נכשלה: Failed to fetch')
  })

  it('requires a signed-in session', async () => {
    localStorage.setItem(API_KEY_STORAGE_KEY, VALID_KEY)
    sb.auth.getSession.mockResolvedValue({ data: { session: null } })
    const fetchMock = stubFetch()
    await expect(api.generateDoc(payload)).rejects.toThrow('נדרשת התחברות')
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
