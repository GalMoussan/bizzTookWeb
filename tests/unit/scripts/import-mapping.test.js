import { mapDocs, mapScales, mapStageData, sqliteToIso } from '../../../scripts/lib/import-mapping.mjs'

describe('import mapping', () => {
  it('converts SQLite UTC timestamps to ISO with Z', () => {
    expect(sqliteToIso('2026-04-19 16:17:02')).toBe('2026-04-19T16:17:02Z')
    expect(sqliteToIso(null)).toBeNull()
  })

  it('shifts stages >= 3 only when migration 1 is missing', () => {
    const rows = [{ stage: 3, doc_type: 'spec', content: 'x', generated_at: '2026-01-01 00:00:00' }]
    expect(mapDocs(rows, false)[0].stage).toBe(4)
    expect(mapDocs(rows, true)[0].stage).toBe(3)
  })

  it('remaps legacy note keys only when the target is empty or absent', () => {
    const out = mapStageData(
      [
        { stage: 2, field_key: 'gws_automations_notes', field_value: 'old gws', updated_at: null },
        { stage: 2, field_key: 'agent_notes', field_value: 'kept', updated_at: null },
        { stage: 2, field_key: 'agent_/_app_notes', field_value: 'old agent', updated_at: null },
        { stage: 1, field_key: 'pain', field_value: null, updated_at: null },
      ],
      true,
    )
    const byKey = Object.fromEntries(out.map((r) => [`${r.stage}:${r.field_key}`, r.field_value]))
    expect(byKey).toEqual({ '2:gws_notes': 'old gws', '2:agent_notes': 'kept', '1:pain': '' })
  })

  it('drops null and out-of-range scale values', () => {
    const out = mapScales([
      { scale_key: 'a', value: 3 },
      { scale_key: 'b', value: null },
      { scale_key: 'c', value: 0 },
      { scale_key: 'd', value: 6 },
    ])
    expect(out).toEqual([{ scale_key: 'a', value: 3 }])
  })
})
