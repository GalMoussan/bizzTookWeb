import {
  env,
  skipReason,
  createAdminClient,
  createAnonClient,
  createTestUser,
  signInAs,
  deleteTestUsers,
} from './helpers.js'

if (skipReason) console.warn(skipReason)

const RLS_VIOLATION = '42501'
const CHECK_VIOLATION = '23514'

/** Each owned table, the column that points at the client, and a harmless patch. */
const TABLES = [
  { table: 'clients', clientCol: 'id', patch: { name: 'hacked' } },
  { table: 'stage_data', clientCol: 'client_id', patch: { field_value: 'hacked' } },
  { table: 'scale_values', clientCol: 'client_id', patch: { value: 1 } },
  { table: 'generated_docs', clientCol: 'client_id', patch: { content: 'hacked' } },
  { table: 'stage_completion', clientCol: 'client_id', patch: { completed_at: '2000-01-01T00:00:00Z' } },
]

/** Postgres timestamptz text → microseconds since epoch (Date only keeps ms). */
function toMicros(ts) {
  const fraction = /\.(\d+)/.exec(ts)?.[1] ?? ''
  return Date.parse(ts.replace(/\.\d+/, '')) * 1000 + Number(fraction.padEnd(6, '0').slice(0, 6))
}

function unwrap({ data, error }) {
  if (error) throw new Error(`${error.code}: ${error.message}`)
  return data
}

describe.skipIf(!env)('RLS, triggers and constraints (local Supabase)', () => {
  let admin
  const users = []
  let userA
  let userB
  let dbA
  let dbB
  let clientA
  let clientB

  async function createClientAs(db, name) {
    return unwrap(await db.from('clients').insert({ name, business_name: 'עסק' }).select().single())
  }

  async function seedChildRows(db, clientId) {
    unwrap(await db.from('stage_data').insert({ client_id: clientId, stage: 1, field_key: 'pain', field_value: 'כאב' }))
    unwrap(await db.from('scale_values').insert({ client_id: clientId, scale_key: 'urgency', value: 4 }))
    unwrap(
      await db.from('generated_docs').insert({ client_id: clientId, stage: 1, doc_type: 'summary', content: 'מסמך' }),
    )
    unwrap(await db.from('stage_completion').insert({ client_id: clientId, stage: 1 }))
  }

  /** Everything A can see for one of A's clients, per table. */
  async function snapshotAsA(clientId) {
    const snapshot = {}
    for (const { table, clientCol } of TABLES) {
      snapshot[table] = unwrap(await dbA.from(table).select('*').eq(clientCol, clientId))
    }
    return snapshot
  }

  async function clientUpdatedAt(db, clientId) {
    const row = unwrap(await db.from('clients').select('updated_at').eq('id', clientId).single())
    return toMicros(row.updated_at)
  }

  beforeAll(async () => {
    admin = createAdminClient()
    userA = await createTestUser(admin, 'a')
    users.push(userA)
    userB = await createTestUser(admin, 'b')
    users.push(userB)
    dbA = await signInAs(admin, userA)
    dbB = await signInAs(admin, userB)

    clientA = await createClientAs(dbA, 'לקוח של A')
    await seedChildRows(dbA, clientA.id)
    clientB = await createClientAs(dbB, 'לקוח של B')
  })

  afterAll(async () => {
    if (admin) await deleteTestUsers(admin, users)
  })

  describe('owner access', () => {
    it('defaults owner_id to the signed-in user', () => {
      expect(clientA.owner_id).toBe(userA.id)
      expect(clientB.owner_id).toBe(userB.id)
    })

    it('lets the owner read the rows it created in every table', async () => {
      const snapshot = await snapshotAsA(clientA.id)
      for (const { table } of TABLES) expect(snapshot[table], table).toHaveLength(1)
      expect(snapshot.stage_data[0]).toMatchObject({ stage: 1, field_key: 'pain', field_value: 'כאב' })
      expect(snapshot.scale_values[0]).toMatchObject({ scale_key: 'urgency', value: 4 })
    })
  })

  describe("user B against user A's rows", () => {
    it.each(TABLES)('cannot select from $table', async ({ table, clientCol }) => {
      const data = unwrap(await dbB.from(table).select('*').eq(clientCol, clientA.id))
      expect(data).toEqual([])
    })

    it('only ever sees its own clients when listing', async () => {
      const data = unwrap(await dbB.from('clients').select('id, owner_id'))
      expect(data.map((row) => row.id)).toEqual([clientB.id])
    })

    it.each(TABLES)('cannot update $table', async ({ table, clientCol, patch }) => {
      const before = await snapshotAsA(clientA.id)
      const updated = unwrap(await dbB.from(table).update(patch).eq(clientCol, clientA.id).select())
      expect(updated).toEqual([])
      expect(await snapshotAsA(clientA.id)).toEqual(before)
    })

    it.each(TABLES)('cannot delete from $table', async ({ table, clientCol }) => {
      const before = await snapshotAsA(clientA.id)
      const deleted = unwrap(await dbB.from(table).delete().eq(clientCol, clientA.id).select())
      expect(deleted).toEqual([])
      expect(await snapshotAsA(clientA.id)).toEqual(before)
    })

    it.each([
      ['stage_data', { stage: 2, field_key: 'injected', field_value: 'x' }],
      ['scale_values', { scale_key: 'injected', value: 3 }],
      ['generated_docs', { stage: 2, doc_type: 'summary', content: 'x' }],
      ['stage_completion', { stage: 2 }],
    ])("cannot insert %s for A's client", async (table, row) => {
      const before = await snapshotAsA(clientA.id)
      const { error } = await dbB.from(table).insert({ ...row, client_id: clientA.id })
      expect(error?.code).toBe(RLS_VIOLATION)
      expect(await snapshotAsA(clientA.id)).toEqual(before)
    })

    it('cannot insert a client owned by A', async () => {
      const { error } = await dbB.from('clients').insert({ name: 'מתחזה', owner_id: userA.id })
      expect(error?.code).toBe(RLS_VIOLATION)
      const ownedByA = unwrap(await dbA.from('clients').select('id'))
      expect(ownedByA.map((row) => row.id)).toEqual([clientA.id])
    })

    it('cannot hand its own client over to A', async () => {
      const { error } = await dbB.from('clients').update({ owner_id: userA.id }).eq('id', clientB.id)
      expect(error?.code).toBe(RLS_VIOLATION)
      const own = unwrap(await dbB.from('clients').select('owner_id').eq('id', clientB.id).single())
      expect(own.owner_id).toBe(userB.id)
    })

    it("cannot move its own stage_data row onto A's client", async () => {
      const row = unwrap(
        await dbB
          .from('stage_data')
          .insert({ client_id: clientB.id, stage: 1, field_key: 'own', field_value: 'v' })
          .select()
          .single(),
      )
      const { error } = await dbB.from('stage_data').update({ client_id: clientA.id }).eq('id', row.id)
      expect(error?.code).toBe(RLS_VIOLATION)
      expect((await snapshotAsA(clientA.id)).stage_data.map((r) => r.field_key)).toEqual(['pain'])
    })
  })

  describe('anonymous (signed-out) client', () => {
    let anon

    beforeAll(() => {
      anon = createAnonClient()
    })

    it.each(TABLES)('sees nothing in $table', async ({ table }) => {
      const { data, error } = await anon.from(table).select('*')
      expect(data ?? []).toEqual([])
      expect(error?.code).toBe(RLS_VIOLATION)
    })

    it.each([
      ['clients', () => ({ name: 'אנונימי', owner_id: userA.id })],
      ['stage_data', () => ({ client_id: clientA.id, stage: 1, field_key: 'anon', field_value: 'x' })],
      ['scale_values', () => ({ client_id: clientA.id, scale_key: 'anon', value: 2 })],
      ['generated_docs', () => ({ client_id: clientA.id, stage: 1, doc_type: 'x', content: 'x' })],
      ['stage_completion', () => ({ client_id: clientA.id, stage: 3 })],
    ])('cannot insert into %s', async (table, buildRow) => {
      const before = await snapshotAsA(clientA.id)
      const { error } = await anon.from(table).insert(buildRow())
      expect(error?.code).toBe(RLS_VIOLATION)
      expect(await snapshotAsA(clientA.id)).toEqual(before)
      const ownedByA = unwrap(await dbA.from('clients').select('id'))
      expect(ownedByA.map((row) => row.id)).toEqual([clientA.id])
    })
  })

  describe('triggers', () => {
    let client

    beforeEach(async () => {
      client = await createClientAs(dbA, 'לקוח טריגרים')
    })

    afterEach(async () => {
      unwrap(await dbA.from('clients').delete().eq('id', client.id))
    })

    it('touches clients.updated_at on stage_data insert and update', async () => {
      const initial = await clientUpdatedAt(dbA, client.id)
      unwrap(await dbA.from('stage_data').insert({ client_id: client.id, stage: 2, field_key: 'k', field_value: 'a' }))
      const afterInsert = await clientUpdatedAt(dbA, client.id)
      expect(afterInsert).toBeGreaterThan(initial)

      unwrap(await dbA.from('stage_data').update({ field_value: 'b' }).eq('client_id', client.id))
      expect(await clientUpdatedAt(dbA, client.id)).toBeGreaterThan(afterInsert)
    })

    it('touches clients.updated_at on scale_values insert and update', async () => {
      const initial = await clientUpdatedAt(dbA, client.id)
      unwrap(await dbA.from('scale_values').insert({ client_id: client.id, scale_key: 'k', value: 2 }))
      const afterInsert = await clientUpdatedAt(dbA, client.id)
      expect(afterInsert).toBeGreaterThan(initial)

      unwrap(await dbA.from('scale_values').update({ value: 5 }).eq('client_id', client.id))
      expect(await clientUpdatedAt(dbA, client.id)).toBeGreaterThan(afterInsert)
    })

    it('touches clients.updated_at on generated_docs insert', async () => {
      const initial = await clientUpdatedAt(dbA, client.id)
      unwrap(await dbA.from('generated_docs').insert({ client_id: client.id, stage: 3, doc_type: 'd', content: 'c' }))
      expect(await clientUpdatedAt(dbA, client.id)).toBeGreaterThan(initial)
    })

    it('does not touch clients.updated_at on stage_completion insert', async () => {
      const initial = await clientUpdatedAt(dbA, client.id)
      unwrap(await dbA.from('stage_completion').insert({ client_id: client.id, stage: 4 }))
      expect(await clientUpdatedAt(dbA, client.id)).toBe(initial)
    })

    it('bumps stage_data.updated_at on update', async () => {
      const row = unwrap(
        await dbA
          .from('stage_data')
          .insert({ client_id: client.id, stage: 1, field_key: 'k', field_value: 'a' })
          .select()
          .single(),
      )
      const updated = unwrap(
        await dbA.from('stage_data').update({ field_value: 'b' }).eq('id', row.id).select().single(),
      )
      expect(updated.field_value).toBe('b')
      expect(toMicros(updated.updated_at)).toBeGreaterThan(toMicros(row.updated_at))
    })
  })

  describe('check constraints', () => {
    it.each([0, 6])('rejects stage %i in stage_data, generated_docs and stage_completion', async (stage) => {
      const rows = [
        ['stage_data', { stage, field_key: 'k', field_value: 'v' }],
        ['generated_docs', { stage, doc_type: 'd', content: 'c' }],
        ['stage_completion', { stage }],
      ]
      for (const [table, row] of rows) {
        const { error } = await dbA.from(table).insert({ ...row, client_id: clientA.id })
        expect(error?.code, table).toBe(CHECK_VIOLATION)
      }
    })

    it.each([0, 6])('rejects scale value %i', async (value) => {
      const { error } = await dbA.from('scale_values').insert({ client_id: clientA.id, scale_key: 'bad', value })
      expect(error?.code).toBe(CHECK_VIOLATION)
    })

    it.each(['', '   '])('rejects client name %j', async (name) => {
      const { error } = await dbA.from('clients').insert({ name })
      expect(error?.code).toBe(CHECK_VIOLATION)
    })

    it('rejects an empty field_key and scale_key', async () => {
      const fieldResult = await dbA
        .from('stage_data')
        .insert({ client_id: clientA.id, stage: 1, field_key: '', field_value: 'v' })
      expect(fieldResult.error?.code).toBe(CHECK_VIOLATION)
      const scaleResult = await dbA.from('scale_values').insert({ client_id: clientA.id, scale_key: '', value: 3 })
      expect(scaleResult.error?.code).toBe(CHECK_VIOLATION)
    })
  })

  describe('cascade', () => {
    it('deleting a client deletes all of its child rows', async () => {
      const client = await createClientAs(dbA, 'לקוח למחיקה')
      await seedChildRows(dbA, client.id)
      const before = await snapshotAsA(client.id)
      for (const { table } of TABLES) expect(before[table], table).toHaveLength(1)

      // Without ON DELETE CASCADE the foreign keys would reject this delete (23503).
      const deleted = unwrap(await dbA.from('clients').delete().eq('id', client.id).select('id'))
      expect(deleted).toEqual([{ id: client.id }])

      const after = await snapshotAsA(client.id)
      for (const { table } of TABLES) expect(after[table], table).toEqual([])
      expect((await snapshotAsA(clientA.id)).stage_data).toHaveLength(1)
    })
  })
})
