import Anthropic from '@anthropic-ai/sdk'
import { createClient } from '@supabase/supabase-js'
import { buildPrompt, mapAnthropicError } from './_lib/prompts.js'
import { validateGenerateBody } from './_lib/validate.js'

export const MAX_BODY_BYTES = 256 * 1024
const DEFAULT_MODEL = 'claude-sonnet-4-5-20250929'

function send(res, status, payload) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.end(JSON.stringify(payload))
}

function logResult(stage, status, startedAt) {
  console.info(
    JSON.stringify({ route: 'generate', stage, status, durationMs: Date.now() - startedAt }),
  )
}

function getHeader(req, name) {
  const value = req.headers?.[name]
  return Array.isArray(value) ? value[0] : value
}

/** Returns { body } or { tooLarge: true } or { invalid: true }. */
function readBody(req) {
  const declared = Number(getHeader(req, 'content-length'))
  if (Number.isFinite(declared) && declared > MAX_BODY_BYTES) return { tooLarge: true }

  const raw = req.body
  const serialized = typeof raw === 'string' ? raw : raw == null ? '' : JSON.stringify(raw)
  if (Buffer.byteLength(serialized, 'utf8') > MAX_BODY_BYTES) return { tooLarge: true }

  if (typeof raw !== 'string') return { body: raw }
  try {
    return { body: JSON.parse(raw) }
  } catch {
    return { invalid: true }
  }
}

export default async function handler(req, res) {
  const startedAt = Date.now()
  res.setHeader('Cache-Control', 'no-store')

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    logResult(null, 405, startedAt)
    return send(res, 405, { error: 'Method Not Allowed' })
  }

  const parsed = readBody(req)
  if (parsed.tooLarge) {
    logResult(null, 413, startedAt)
    return send(res, 413, { error: 'גוף הבקשה גדול מדי' })
  }

  const auth = getHeader(req, 'authorization') ?? ''
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : ''
  let user = null
  if (token) {
    try {
      const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_ANON_KEY, {
        auth: { persistSession: false },
      })
      const { data } = await supabase.auth.getUser(token)
      user = data?.user ?? null
    } catch {
      user = null
    }
  }
  if (!user) {
    logResult(null, 401, startedAt)
    return send(res, 401, { error: 'נדרשת התחברות' })
  }

  const apiKey = getHeader(req, 'x-anthropic-api-key')
  if (typeof apiKey !== 'string' || apiKey.trim().length < 20) {
    logResult(null, 400, startedAt)
    return send(res, 400, { error: 'לא הוגדר מפתח API. הגדר אותו בהגדרות.' })
  }

  const body = parsed.invalid ? null : parsed.body
  const validationError = validateGenerateBody(body)
  if (validationError) {
    logResult(null, 400, startedAt)
    return send(res, 400, { error: validationError })
  }

  const { stage, clientName, businessName, stageData, scaleData } = body
  const prompt = buildPrompt(stage, clientName, businessName ?? '', stageData, scaleData)

  try {
    const response = await new Anthropic({ apiKey: apiKey.trim() }).messages.create({
      model: process.env.ANTHROPIC_MODEL ?? DEFAULT_MODEL,
      max_tokens: 4096,
      messages: [{ role: 'user', content: prompt }],
    })
    const block = response?.content?.find((b) => b.type === 'text')
    if (!block) {
      logResult(stage, 502, startedAt)
      return send(res, 502, { error: 'יצירת המסמך נכשלה: Unexpected response format from Anthropic API' })
    }
    logResult(stage, 200, startedAt)
    return send(res, 200, { content: block.text })
  } catch (err) {
    const { status, error } = mapAnthropicError(err)
    console.error(
      JSON.stringify({
        route: 'generate',
        stage,
        status,
        upstreamStatus: typeof err?.status === 'number' ? err.status : null,
        durationMs: Date.now() - startedAt,
      }),
    )
    return send(res, status, { error })
  }
}
