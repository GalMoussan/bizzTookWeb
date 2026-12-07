// Minimal stand-in for the Anthropic Messages API used by the E2E "real function" spec.
// Echoes the first line of the prompt so the spec can assert the round trip.
import { createServer } from 'node:http'

const port = Number(process.argv[2] ?? 5179)

createServer((req, res) => {
  if (req.method !== 'POST' || !req.url.startsWith('/v1/messages')) {
    res.writeHead(404).end()
    return
  }
  let body = ''
  req.on('data', (chunk) => (body += chunk))
  req.on('end', () => {
    const { model, messages } = JSON.parse(body)
    const prompt = messages?.[0]?.content ?? ''
    const text = `MOCK-ANTHROPIC:${model}\n${String(prompt).split('\n').find((l) => l.trim()) ?? ''}`
    res.writeHead(200, { 'Content-Type': 'application/json' })
    res.end(
      JSON.stringify({
        id: 'msg_mock',
        type: 'message',
        role: 'assistant',
        model,
        content: [{ type: 'text', text }],
        stop_reason: 'end_turn',
        stop_sequence: null,
        usage: { input_tokens: 1, output_tokens: 1 },
      }),
    )
  })
}).listen(port, '127.0.0.1', () => console.log(`mock anthropic on ${port}`))
