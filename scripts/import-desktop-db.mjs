#!/usr/bin/env node
// Import the Bizz AI Pipeline desktop SQLite DB into Supabase (plan §14).
//
// QUIT THE DESKTOP APP FIRST. The DB is opened read-write once so the WAL
// file can be folded in (PRAGMA wal_checkpoint(TRUNCATE)); nothing else is
// written to it — the 4→5 stage shift is applied in memory only.
//
// Usage:
//   node scripts/import-desktop-db.mjs --owner-email you@example.com \
//     [--db <path>] [--dry-run] [--env .env.import]
// The env file (git-ignored) must define SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.
// (Not --env-file: Node ≥26 intercepts that flag anywhere in argv.)
// --dry-run prints counts without writing and works without any env file.

import { existsSync } from 'node:fs'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { DatabaseSync } from 'node:sqlite'
import { createClient } from '@supabase/supabase-js'
import { mapCompletion, mapDocs, mapScales, mapStageData, sqliteToIso } from './lib/import-mapping.mjs'

const DEFAULT_DB = join(homedir(), 'Library', 'Application Support', 'Bizz AI Pipeline', 'bizz-ai-pipeline.db')

function fail(message) {
  console.error(`Error: ${message}`)
  process.exit(1)
}

const { values: args } = parseArgs({
  options: {
    db: { type: 'string', default: DEFAULT_DB },
    'owner-email': { type: 'string' },
    'dry-run': { type: 'boolean', default: false },
    env: { type: 'string', default: '.env.import' },
  },
})
const dryRun = args['dry-run']
const ownerEmail = args['owner-email']?.trim().toLowerCase()
if (!dryRun && !ownerEmail) fail('--owner-email is required')
const dbPath = resolve(args.db)
if (!existsSync(dbPath)) fail(`database not found: ${dbPath}`)

// ---- Read SQLite -------------------------------------------------------
function readDesktopDb(path) {
  const db = new DatabaseSync(path)
  try {
    db.exec('PRAGMA wal_checkpoint(TRUNCATE)')
    const hasMigrations = db
      .prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'schema_migrations'")
      .get()
    const migrated = Boolean(hasMigrations && db.prepare('SELECT 1 FROM schema_migrations WHERE version = 1').get())
    const byClient = (sql) => {
      const map = new Map()
      for (const row of db.prepare(sql).all()) {
        if (!map.has(row.client_id)) map.set(row.client_id, [])
        map.get(row.client_id).push(row)
      }
      return map
    }
    const stageData = byClient('SELECT client_id, stage, field_key, field_value, updated_at FROM stage_data ORDER BY id')
    const scales = byClient('SELECT client_id, scale_key, value FROM scale_values ORDER BY id')
    const docs = byClient('SELECT client_id, stage, doc_type, content, generated_at FROM generated_docs ORDER BY id')
    const completion = byClient('SELECT client_id, stage, completed_at FROM stage_completion')
    return db
      .prepare('SELECT id, name, business_name, created_at, updated_at FROM clients ORDER BY id')
      .all()
      .map((c) => ({
        name: c.name,
        business_name: c.business_name,
        created_at: sqliteToIso(c.created_at),
        updated_at: sqliteToIso(c.updated_at) ?? sqliteToIso(c.created_at),
        stageData: mapStageData(stageData.get(c.id) ?? [], migrated),
        scales: mapScales(scales.get(c.id) ?? []),
        docs: mapDocs(docs.get(c.id) ?? [], migrated),
        completion: mapCompletion(completion.get(c.id) ?? [], migrated),
      }))
  } finally {
    db.close()
  }
}

// Drop null timestamps so DB defaults apply.
const compact = (row) => Object.fromEntries(Object.entries(row).filter(([, v]) => v != null))

// ---- Supabase ----------------------------------------------------------
function loadSupabase() {
  const envFile = resolve(args.env)
  if (!existsSync(envFile)) {
    if (dryRun) return null
    fail(`env file not found: ${envFile}`)
  }
  process.loadEnvFile(envFile)
  const url = process.env.SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) {
    if (dryRun) return null
    fail('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set in the env file')
  }
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
}

async function findOwnerId(supabase, email) {
  const perPage = 1000
  for (let page = 1; ; page++) {
    const { data, error } = await supabase.auth.admin.listUsers({ page, perPage })
    if (error) throw error
    const user = data.users.find((u) => u.email?.toLowerCase() === email)
    if (user) return user.id
    if (data.users.length < perPage) return null
  }
}

async function must(promise) {
  const { data, error } = await promise
  if (error) throw error
  return data
}

async function importClient(supabase, ownerId, c) {
  const existing = await must(
    supabase.from('clients').select('id').eq('owner_id', ownerId).eq('name', c.name).eq('created_at', c.created_at).limit(1),
  )
  if (existing.length > 0) return 'skipped'

  const { id } = await must(
    supabase
      .from('clients')
      .insert(compact({ owner_id: ownerId, name: c.name, business_name: c.business_name, created_at: c.created_at, updated_at: c.updated_at }))
      .select('id')
      .single(),
  )
  try {
    const withClient = (rows) => rows.map((r) => compact({ client_id: id, ...r }))
    if (c.stageData.length) await must(supabase.from('stage_data').insert(withClient(c.stageData)))
    if (c.scales.length) await must(supabase.from('scale_values').insert(withClient(c.scales)))
    if (c.docs.length) await must(supabase.from('generated_docs').insert(withClient(c.docs)))
    if (c.completion.length) await must(supabase.from('stage_completion').insert(withClient(c.completion)))
    // Child-insert triggers bumped updated_at; restore the original.
    if (c.updated_at) await must(supabase.from('clients').update({ updated_at: c.updated_at }).eq('id', id))
  } catch (err) {
    // Roll back the partial client so a re-run is not blocked by the idempotency check.
    await supabase.from('clients').delete().eq('id', id)
    throw err
  }
  return 'imported'
}

// ---- Main --------------------------------------------------------------
const clients = readDesktopDb(dbPath)
const supabase = loadSupabase()
let ownerId = null
if (supabase && ownerEmail) {
  ownerId = await findOwnerId(supabase, ownerEmail)
  if (!ownerId) fail(`no Supabase user with email ${ownerEmail}`)
} else if (!dryRun) {
  fail('Supabase is not configured')
}

const totals = { clients: 0, stageData: 0, scales: 0, docs: 0, completion: 0, skipped: 0, failed: 0 }
console.log(`${dryRun ? '[dry run] ' : ''}Source: ${dbPath}`)
for (const c of clients) {
  const counts = `fields=${c.stageData.length} scales=${c.scales.length} docs=${c.docs.length} completed=${c.completion.length}`
  let status = 'would import'
  if (!dryRun) {
    try {
      status = await importClient(supabase, ownerId, c)
    } catch (err) {
      status = `FAILED: ${err.message}`
    }
  }
  console.log(`- ${c.name} (${c.created_at}): ${status} — ${counts}`)
  if (status === 'skipped') totals.skipped++
  else if (status.startsWith('FAILED')) totals.failed++
  else {
    totals.clients++
    totals.stageData += c.stageData.length
    totals.scales += c.scales.length
    totals.docs += c.docs.length
    totals.completion += c.completion.length
  }
}
console.log(
  `Totals${dryRun ? ' (dry run)' : ''}: clients=${totals.clients} stage_data=${totals.stageData} ` +
    `scale_values=${totals.scales} generated_docs=${totals.docs} stage_completion=${totals.completion} ` +
    `skipped=${totals.skipped} failed=${totals.failed}`,
)
if (totals.failed > 0) process.exitCode = 1
