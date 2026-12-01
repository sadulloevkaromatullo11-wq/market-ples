import assert from 'node:assert/strict'
import test from 'node:test'
import { emailConfirmed } from '../../shared/emailConfirmed.js'
import { confirmSupabaseUser } from './auth.js'

test('почтаи тасдиқнашуда ба кабинет роҳ намедиҳад', async () => {
  assert.equal(emailConfirmed(null), false)
  assert.equal(emailConfirmed({ email: 'a@b.c' }), false)
  assert.equal(emailConfirmed({ email_confirmed_at: null, confirmed_at: '' }), false)

  const previous = { url: process.env.SUPABASE_URL, key: process.env.SUPABASE_ANON_KEY, fetch: global.fetch }
  process.env.SUPABASE_URL = 'https://example.supabase.co'
  process.env.SUPABASE_ANON_KEY = 'anon-test'
  global.fetch = async () => ({
    ok: true,
    json: async () => ({ id: 'user-1', email: 'a@b.c', email_confirmed_at: null, confirmed_at: null }),
  })
  try {
    await assert.rejects(
      () => confirmSupabaseUser('token'),
      (error) => error.status === 403 && error.message === 'Аввал почтаро тасдиқ кунед',
    )
  } finally {
    process.env.SUPABASE_URL = previous.url
    process.env.SUPABASE_ANON_KEY = previous.key
    global.fetch = previous.fetch
  }
})

test('почтаи тасдиқшуда қабул мешавад', async () => {
  assert.equal(emailConfirmed({ email_confirmed_at: '2026-01-01T00:00:00Z' }), true)

  const previous = { url: process.env.SUPABASE_URL, key: process.env.SUPABASE_ANON_KEY, fetch: global.fetch }
  process.env.SUPABASE_URL = 'https://example.supabase.co'
  process.env.SUPABASE_ANON_KEY = 'anon-test'
  global.fetch = async () => ({
    ok: true,
    json: async () => ({ id: 'user-2', email: 'a@b.c', email_confirmed_at: '2026-01-01T00:00:00Z' }),
  })
  try {
    const account = await confirmSupabaseUser('token')
    assert.equal(account.id, 'user-2')
  } finally {
    process.env.SUPABASE_URL = previous.url
    process.env.SUPABASE_ANON_KEY = previous.key
    global.fetch = previous.fetch
  }
})
