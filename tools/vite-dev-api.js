import { loadEnv } from 'vite'

const SERVER_ENV_KEYS = ['SUPABASE_URL', 'SUPABASE_ANON_KEY', 'ANTHROPIC_MODEL', 'ANTHROPIC_BASE_URL']
const MAX_BODY_BYTES = 1024 * 1024

/**
 * Dev-only: serves `api/generate.js` from the Vite dev server so `npm run dev` works
 * end to end without `vercel dev`. Adapts Node's req/res to the Vercel helpers
 * (`req.body`, `res.status()`, `res.json()`). Never part of the production build.
 */
export function devApi() {
  return {
    name: 'bizz-dev-api',
    apply: 'serve',
    configureServer(server) {
      const env = loadEnv(server.config.mode, server.config.root, '')
      for (const key of SERVER_ENV_KEYS) {
        if (process.env[key] === undefined && env[key] !== undefined) process.env[key] = env[key]
      }

      server.middlewares.use('/api/generate', async (req, res) => {
        try {
          const raw = await readBody(req)
          req.body = raw
          res.status = (code) => {
            res.statusCode = code
            return res
          }
          res.json = (payload) => {
            res.setHeader('Content-Type', 'application/json; charset=utf-8')
            res.end(JSON.stringify(payload))
            return res
          }
          res.send = (payload) => {
            res.end(typeof payload === 'string' ? payload : JSON.stringify(payload))
            return res
          }
          const { default: handler } = await server.ssrLoadModule('/api/generate.js')
          await handler(req, res)
        } catch (error) {
          server.config.logger.error(`[dev-api] ${error.message}`)
          if (!res.headersSent) {
            res.statusCode = 500
            res.end(JSON.stringify({ error: 'dev server error' }))
          }
        }
      })
    },
  }
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0
    const chunks = []
    req.on('data', (chunk) => {
      size += chunk.length
      if (size > MAX_BODY_BYTES) {
        reject(new Error('body too large'))
        req.destroy()
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')))
    req.on('error', reject)
  })
}
