// Pure mapping helpers for scripts/import-desktop-db.mjs (no I/O).

export const LEGACY_KEY_REMAP = {
  gws_automations_notes: 'gws_notes',
  'agent_/_app_notes': 'agent_notes',
}

/** SQLite CURRENT_TIMESTAMP ('YYYY-MM-DD HH:MM:SS', UTC) → ISO-8601 with Z. */
export function sqliteToIso(value) {
  if (value == null || value === '') return null
  const s = String(value).trim()
  const m = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}:\d{2}(?:\.\d+)?)(Z|[+-]\d{2}:?\d{2})?$/.exec(s)
  if (!m) throw new Error(`Unrecognized timestamp: ${s}`)
  return `${m[1]}T${m[2]}${m[3] ?? 'Z'}`
}

/** Desktop migration 1: stages ≥3 shift by +1 (spec 3→4, delivery 4→5). */
export function shiftStage(stage, alreadyMigrated) {
  return !alreadyMigrated && stage >= 3 ? stage + 1 : stage
}

/**
 * Build stage_data rows for one client. Legacy keys are renamed to their
 * explicit key only when the explicit key is absent or empty; otherwise dropped.
 */
export function mapStageData(rows, alreadyMigrated) {
  const out = new Map() // `${stage}\u0000${key}` → row
  const legacy = []
  for (const r of rows) {
    const stage = shiftStage(Number(r.stage), alreadyMigrated)
    const value = r.field_value ?? ''
    const row = { stage, field_key: r.field_key, field_value: String(value), updated_at: sqliteToIso(r.updated_at) }
    if (LEGACY_KEY_REMAP[r.field_key]) legacy.push(row)
    else out.set(`${stage}\u0000${r.field_key}`, row)
  }
  for (const row of legacy) {
    const key = LEGACY_KEY_REMAP[row.field_key]
    const id = `${row.stage}\u0000${key}`
    const existing = out.get(id)
    if (!existing || existing.field_value === '') out.set(id, { ...row, field_key: key })
  }
  return [...out.values()]
}

export function mapScales(rows) {
  return rows
    .filter((r) => Number.isInteger(r.value) && r.value >= 1 && r.value <= 5)
    .map((r) => ({ scale_key: r.scale_key, value: r.value }))
}

export function mapDocs(rows, alreadyMigrated) {
  return rows.map((r) => ({
    stage: shiftStage(Number(r.stage), alreadyMigrated),
    doc_type: r.doc_type,
    content: r.content,
    generated_at: sqliteToIso(r.generated_at),
  }))
}

export function mapCompletion(rows, alreadyMigrated) {
  return rows.map((r) => ({
    stage: shiftStage(Number(r.stage), alreadyMigrated),
    completed_at: sqliteToIso(r.completed_at),
  }))
}
