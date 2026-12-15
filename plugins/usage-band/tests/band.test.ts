import { expect, test } from 'claude-code/testing'
import { callOf, dayOfWeek, resetLabel, words } from '../hooks/register'

// A store the tests can read back: one map shared by the hooks, as $.store is shared by every session.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const mockStore = (on: (...a: any[]) => unknown, seed: Record<string, unknown> = {}) => {
  const data = new Map<string, unknown>(Object.entries(seed))
  on('store.get', (_: unknown, e: { key: string }) => ({ value: data.get(e.key) }))
  on('store.set', (_: unknown, e: { key: string; value: unknown }) => {
    data.set(e.key, e.value)
    return { value: { isSet: true, version: 1 } }
  })
  return data
}

// The window resets Sat 19 Dec 06:00, so it began Sat 12 Dec 06:00. Tue 15 Dec 14:00 is its fourth day.
const RESET = new Date(2026, 11, 19, 6, 0).toISOString()
const TUESDAY = new Date(2026, 11, 15, 14, 0).getTime()
const week = (percentUsed: number, resetsAt: string | null = RESET) =>
  [{ kind: 'seven_day', percentUsed, resetsAt: resetsAt ?? undefined }] as never

// Every reading the mod writes to its state, newest last (state values arrive wrapped with their shape).
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const mockReadings = (on: (...a: any[]) => unknown, now = TUESDAY) => {
  const seen: unknown[] = []
  on('session.id', () => ({ value: '00000000-0000-0000-0000-000000000001' }))
  on('clock.now', () => ({ value: now }))
  on('session.measure', () => ({ changed: [] }))
  on('state.set', (_: unknown, e: { value: { value?: unknown } }) => {
    seen.push(e.value?.value ?? e.value)
    return { value: { isSet: true, version: 1 } }
  })
  return seen
}
const measure = ($: { session: { measure: (e: never) => Promise<unknown> } }, limits: never) =>
  $.session.measure({ rateLimits: limits, context: {} } as never)

test('his case: budget 13.3, day 4, week at 20% is 33.2% under budget', async ($, on) => {
  mockStore(on, { budget: 13.3 })
  const seen = mockReadings(on)
  await measure($, week(20))
  const r = seen.at(-1) as Parameters<typeof words>[0]
  expect(r).toEqual({ kind: 'week', week: 20, budget: 13.3, day: 4, allowed: 53.2, resets: 'resets Sat 19 Dec, 06:00' })
  expect(words(r, 120)).toBe('Day 4 · week 20% of 53.2% · 33.2% under budget · resets Sat 19 Dec, 06:00')
  expect(callOf(r)).toBe('room')
})

test('the day turns at the reset hour, not at midnight, and stays within 1 to 7', async () => {
  expect(dayOfWeek(new Date(2026, 11, 12, 6, 30).getTime(), RESET)).toBe(1)
  expect(dayOfWeek(new Date(2026, 11, 13, 5, 59).getTime(), RESET)).toBe(1)
  expect(dayOfWeek(new Date(2026, 11, 13, 6, 1).getTime(), RESET)).toBe(2)
  expect(dayOfWeek(new Date(2026, 11, 19, 5, 0).getTime(), RESET)).toBe(7)
  expect(dayOfWeek(new Date(2026, 11, 1).getTime(), RESET)).toBe(1)
  expect(dayOfWeek(TUESDAY, undefined)).toBeNull()
  expect(dayOfWeek(TUESDAY, 'not a date')).toBeNull()
})

test('over budget says by how much; near is under a quarter of a day left', async () => {
  const r = { kind: 'week', week: 57.3, budget: 13.3, day: 4, allowed: 53.2, resets: '' } as const
  expect(words(r, 120)).toBe('Day 4 · week 57.3% of 53.2% · 4.1% over budget')
  expect(callOf(r)).toBe('over')
  expect(callOf({ ...r, week: 53.2 })).toBe('over')
  expect(callOf({ ...r, week: 51 })).toBe('near')
  expect(callOf({ ...r, week: 49 })).toBe('room')
})

test('the words drop the reset, then the day, as the band narrows', async () => {
  const r = { kind: 'week', week: 20, budget: 13.3, day: 4, allowed: 53.2, resets: 'resets Sat 19 Dec, 06:00' } as const
  expect(words(r, 90)).toBe('Day 4 · week 20% of 53.2% · 33.2% under budget')
  expect(words(r, 60)).toBe('Week 20% of 53.2% · 33.2% under budget')
  expect(words({ ...r, day: null }, 120)).toBe('Week 20%')
  expect(resetLabel('not a date')).toBe('')
})

test('without a reset time the gauge still shows the week, and allows the whole of it', async ($, on) => {
  mockStore(on)
  const seen = mockReadings(on)
  await measure($, week(30, null))
  expect(seen.at(-1)).toEqual({ kind: 'week', week: 30, budget: 14.3, day: null, allowed: 100, resets: '' })
})

test('the allowance never passes 100%', async ($, on) => {
  mockStore(on, { budget: 20 })
  const seen = mockReadings(on, new Date(2026, 11, 18, 12, 0).getTime())
  await measure($, week(90))
  expect(seen.at(-1)).toMatchObject({ day: 7, allowed: 100 })
})

test('no weekly window (off a subscription) reads as nothing yet', async ($, on) => {
  mockStore(on)
  const seen = mockReadings(on)
  await measure($, [] as never)
  expect(seen.at(-1)).toEqual({ kind: 'none' })
})

test('/usage-budget sets the budget, and rejects what is not a percent', async ($, on) => {
  const data = mockStore(on)
  on('clock.now', () => ({ value: TUESDAY }))
  on('session.id', () => ({ value: '00000000-0000-0000-0000-000000000001' }))
  on('session.usage', () => ({ value: { rateLimits: week(20), context: { window: 200000 }, startedAt: 0 } }))
  const run = (args: string) => $.command.run({ command: 'usage-budget', args } as never) as Promise<{ text?: string }>
  expect((await run('abc')).text).toContain('not a percent')
  expect(data.get('budget')).toBeUndefined()
  expect((await run('13.3%')).text).toContain('set to 13.3%')
  expect(data.get('budget')).toBe(13.3)
  expect((await run('')).text).toContain('Daily budget: 13.3%')
})
