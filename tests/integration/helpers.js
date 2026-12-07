import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { randomUUID } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'

const ENV_PATH = fileURLToPath(new URL('../../.env.test.local', import.meta.url))
const REQUIRED_KEYS = ['SUPABASE_URL', 'SUPABASE_ANON_KEY', 'SUPABASE_SERVICE_ROLE_KEY']

function loadTestEnv() {
  if (!existsSync(ENV_PATH)) {
    return { env: null, skipReason: `Integration tests skipped: ${ENV_PATH} not found (run \`supabase start\` and create it).` }
  }
  process.loadEnvFile(ENV_PATH)
  const missing = REQUIRED_KEYS.filter((key) => !process.env[key])
  if (missing.length > 0) {
    return { env: null, skipReason: `Integration tests skipped: .env.test.local is missing ${missing.join(', ')}.` }
  }
  return {
    env: {
      url: process.env.SUPABASE_URL,
      anonKey: process.env.SUPABASE_ANON_KEY,
      serviceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY,
    },
    skipReason: null,
  }
}

export const { env, skipReason } = loadTestEnv()

const CLIENT_OPTIONS = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } }

/** Service-role client: only for creating and deleting throwaway users. */
export function createAdminClient() {
  return createClient(env.url, env.serviceRoleKey, CLIENT_OPTIONS)
}

/** A fresh anon client with its own in-memory session. */
export function createAnonClient() {
  return createClient(env.url, env.anonKey, CLIENT_OPTIONS)
}

/** Creates a confirmed throwaway user through the admin API (public sign-up is disabled). */
export async function createTestUser(admin, label) {
  const email = `rls-${label}-${randomUUID()}@test.local`
  const { data, error } = await admin.auth.admin.createUser({ email, email_confirm: true })
  if (error) throw new Error(`createUser(${label}) failed: ${error.message}`)
  return { id: data.user.id, email }
}

/**
 * Signs a user in on its own anon client and returns that client. Uses the app's real auth
 * method (magic link): the admin API mints the link and the anon client verifies its token hash.
 */
export async function signInAs(admin, user) {
  const link = await admin.auth.admin.generateLink({ type: 'magiclink', email: user.email })
  if (link.error) throw new Error(`generateLink(${user.email}) failed: ${link.error.message}`)
  const client = createAnonClient()
  const { data, error } = await client.auth.verifyOtp({
    token_hash: link.data.properties.hashed_token,
    type: 'magiclink',
  })
  if (error) throw new Error(`verifyOtp(${user.email}) failed: ${error.message}`)
  if (data.user?.id !== user.id) throw new Error(`verifyOtp(${user.email}) signed in as a different user`)
  return client
}

/** Deletes throwaway users; their clients (and all child rows) cascade away. */
export async function deleteTestUsers(admin, users) {
  const failures = []
  for (const user of users) {
    const { error } = await admin.auth.admin.deleteUser(user.id)
    if (error) failures.push(`${user.email}: ${error.message}`)
  }
  if (failures.length > 0) throw new Error(`deleteUser failed for ${failures.join('; ')}`)
}
