// @vitest-environment node
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

const { createMock, getUserMock, createClientMock } = vi.hoisted(() => {
  const getUserMock = vi.fn()
  return {
    createMock: vi.fn(),
    getUserMock,
    createClientMock: vi.fn(() => ({ auth: { getUser: getUserMock } })),
  }
})

vi.mock('@anthropic-ai/sdk', () => ({
  default: vi.fn(function Anthropic() {
    return { messages: { create: createMock } }
  }),
}))
vi.mock('@supabase/supabase-js', () => ({ createClient: createClientMock }))

import Anthropic from '@anthropic-ai/sdk'
import handler from '../../../api/generate.js'

const API_KEY = 'sk-ant-SECRET-test-key-1234567890'
const VALID_TOKEN = 'valid-jwt'

function makeReq({ method = 'POST', headers = {}, body } = {}) {
  return {
    method,
    headers: {
      authorization: `Bearer ${VALID_TOKEN}`,
      'x-anthropic-api-key': API_KEY,
      'content-type': 'application/json',
      ...headers,
    },
    body:
      body === undefined
        ? { stage: 1, clientName: 'דנה', businessName: 'עסק', stageData: { biz_desc: 'מאפייה' }, scaleData: { scale_ops: 3 } }
        : body,
  }
}

function makeRes() {
  const res = {
    statusCode: 0,
    headers: {},
    raw: '',
    setHeader(k, v) {
      this.headers[k.toLowerCase()] = v
    },
    end(chunk) {
      this.raw = chunk ?? ''
    },
  }
  return res
}

async function call(reqOpts) {
  const res = makeRes()
  await handler(makeReq(reqOpts), res)
  return { status: res.statusCode, body: res.raw ? JSON.parse(res.raw) : null, headers: res.headers }
}

const apiError = (status, message = 'upstream') => Object.assign(new Error(message), { status })

let consoleSpies
beforeEach(() => {
  vi.clearAllMocks()
  process.env.SUPABASE_URL = 'http://supabase.test'
  process.env.SUPABASE_ANON_KEY = 'anon'
  delete process.env.ANTHROPIC_MODEL
  getUserMock.mockImplementation(async (token) =>
    token === VALID_TOKEN
      ? { data: { user: { id: 'u1' } }, error: null }
      : { data: { user: null }, error: { message: 'invalid' } },
  )
  createMock.mockResolvedValue({ content: [{ type: 'text', text: 'מסמך מוכן' }] })
  consoleSpies = ['log', 'info', 'warn', 'error', 'debug'].map((m) =>
    vi.spyOn(console, m).mockImplementation(() => {}),
  )
})

afterEach(() => {
  const logged = consoleSpies.flatMap((s) => s.mock.calls.flat().map((a) => (typeof a === 'string' ? a : JSON.stringify(a) ?? String(a))))
  for (const line of logged) {
    expect(line).not.toContain(API_KEY)
    expect(line).not.toContain(VALID_TOKEN)
    expect(line).not.toContain('מאפייה')
  }
  consoleSpies.forEach((s) => s.mockRestore())
})

describe('POST /api/generate', () => {
  it('returns 200 with the first text block and calls Anthropic with the built prompt', async () => {
    createMock.mockResolvedValue({ content: [{ type: 'thinking', thinking: 'x' }, { type: 'text', text: 'מסמך מוכן' }] })
    const { status, body, headers } = await call()
    expect(status).toBe(200)
    expect(body).toEqual({ content: 'מסמך מוכן' })
    expect(headers['cache-control']).toBe('no-store')
    expect(Anthropic).toHaveBeenCalledWith({ apiKey: API_KEY })
    const args = createMock.mock.calls[0][0]
    expect(args.model).toBe('claude-sonnet-4-5-20250929')
    expect(args.max_tokens).toBe(4096)
    expect(args.messages[0].role).toBe('user')
    expect(args.messages[0].content).toContain('- תיאור: מאפייה')
    expect(args.messages[0].content).toContain('- חשיבות: 3/5')
    expect(createClientMock).toHaveBeenCalledWith('http://supabase.test', 'anon', { auth: { persistSession: false } })
  })

  it('accepts a string body and honours ANTHROPIC_MODEL', async () => {
    process.env.ANTHROPIC_MODEL = 'claude-test'
    const body = JSON.stringify({ stage: 5, clientName: 'a', businessName: 'b', stageData: { checklist_items: '[1,2]' }, scaleData: {} })
    const { status } = await call({ body })
    expect(status).toBe(200)
    expect(createMock.mock.calls[0][0].model).toBe('claude-test')
    expect(createMock.mock.calls[0][0].messages[0].content).toContain('2/15')
  })

  it('returns 405 for non-POST', async () => {
    const { status } = await call({ method: 'GET' })
    expect(status).toBe(405)
    expect(createMock).not.toHaveBeenCalled()
  })

  it.each([
    ['missing', { authorization: undefined }],
    ['invalid', { authorization: 'Bearer nope' }],
  ])('returns 401 for a %s JWT', async (_label, headers) => {
    const { status, body } = await call({ headers })
    expect(status).toBe(401)
    expect(body).toEqual({ error: 'נדרשת התחברות' })
    expect(createMock).not.toHaveBeenCalled()
  })

  it.each([[undefined], ['short-key']])('returns 400 when the API key is %s', async (key) => {
    const { status, body } = await call({ headers: { 'x-anthropic-api-key': key } })
    expect(status).toBe(400)
    expect(body).toEqual({ error: 'לא הוגדר מפתח API. הגדר אותו בהגדרות.' })
  })

  it.each([3, 6, '1'])('returns 400 for stage %s', async (stage) => {
    const { status } = await call({ body: { stage, clientName: 'a', businessName: 'b', stageData: {}, scaleData: {} } })
    expect(status).toBe(400)
    expect(createMock).not.toHaveBeenCalled()
  })

  it.each([[{ a: 0 }], [{ a: 6 }], [{ a: 2.5 }], [{ a: '3' }]])('returns 400 for bad scaleData %o', async (scaleData) => {
    const { status } = await call({ body: { stage: 1, clientName: 'a', businessName: 'b', stageData: {}, scaleData } })
    expect(status).toBe(400)
  })

  it('returns 400 for non-string stageData values', async () => {
    const { status } = await call({ body: { stage: 1, clientName: 'a', businessName: 'b', stageData: { a: 1 }, scaleData: {} } })
    expect(status).toBe(400)
  })

  it('returns 413 for an oversize body', async () => {
    const big = 'x'.repeat(260 * 1024)
    const { status } = await call({ body: { stage: 1, clientName: 'a', businessName: 'b', stageData: { biz_desc: big }, scaleData: {} } })
    expect(status).toBe(413)
    expect(createMock).not.toHaveBeenCalled()
  })

  it('returns 413 when content-length exceeds the limit', async () => {
    const { status } = await call({ headers: { 'content-length': String(300 * 1024) } })
    expect(status).toBe(413)
  })

  it.each([
    [401, 502, 'מפתח API לא תקין. בדוק את ההגדרות.'],
    [429, 429, 'חריגה ממגבלת הקצב. נסה שוב בעוד מספר רגעים.'],
    [500, 502, 'שגיאה בשירות Anthropic. נסה שוב מאוחר יותר.'],
    [529, 502, 'שגיאה בשירות Anthropic. נסה שוב מאוחר יותר.'],
    [400, 502, 'יצירת המסמך נכשלה: upstream'],
  ])('maps Anthropic %s to %s with a Hebrew message', async (upstream, status, error) => {
    createMock.mockRejectedValue(apiError(upstream))
    const res = await call()
    expect(res.status).toBe(status)
    expect(res.body).toEqual({ error })
  })
})
