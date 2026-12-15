import { expect, test } from 'claude-code/testing'
import { callOf, resetLabel, words } from '../hooks/register'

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

const NOON = new Date(2026, 11, 11, 12, 0).getTime()
const RESET = new Date(2026, 11, 14, 9, 0).toISOString()
const week = (percentUsed: number) => [{ kind: 'seven_day', percentUsed, resetsAt: RESET }] as never

// Every reading the mod writes to its state, newest last.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const mockReadings = (on: (...a: any[]) => unknown) => {
  const seen: unknown[] = []
  on('session.id', () => ({ value: '00000000-0000-0000-0000-000000000001' }))
  on('clock.now', () => ({ value: NOON }))
  on('session.measure', () => ({ changed: [] }))
  on('state.set', (_: unknown, e: { value: unknown }) => {
    seen.push(e.value)
    return { value: undefined }
  })
  return seen
}
const measure = ($: { session: { measure: (e: never) => Promise<unknown> } }, pct: number | null) =>
  $.session.measure({ rateLimits: pct === null ? [] : week(pct), context: {} } as never)

test('first reading of the day sets the start; later readings count from it', async ($, on) => {
  const data = mockStore(on)
  const seen = mockReadings(on)
  await measure($, 40)
  expect(JSON.stringify(seen.at(-1))).toContain('"today":0,"budget":14.3,"week":40,"resets":"resets Mon 14 Dec, 09:00"')
  await measure($, 52)
  expect(JSON.stringify(seen.at(-1))).toContain('"today":12')
  await measure($, 56)
  expect(JSON.stringify(seen.at(-1))).toContain('"today":16')
  expect(data.get('start')).toEqual({ day: '2026-12-11', start: 40 })
})

test('a lower reading the same day means the week reset, so today counts from zero', async ($, on) => {
  mockStore(on, { start: { day: '2026-12-11', start: 90 } })
  const seen = mockReadings(on)
  await measure($, 3)
  expect(JSON.stringify(seen.at(-1))).toContain('"today":3')
})

test('no weekly window (off a subscription) reads as nothing yet', async ($, on) => {
  mockStore(on)
  const seen = mockReadings(on)
  await measure($, null)
  expect(JSON.stringify(seen.at(-1))).toContain('"kind":"none"')
})

test('the gauge colour follows the budget: room, near at 75%, over at 100%', async () => {
  expect(callOf(10, 14.3)).toBe('room')
  expect(callOf(10.8, 14.3)).toBe('near')
  expect(callOf(14.3, 14.3)).toBe('over')
  expect(callOf(18, 14.3)).toBe('over')
})

test('the words say today, the week, the budget call and the reset, and drop from the end as the band narrows', async () => {
  const r = { kind: 'week', today: 18, budget: 13.3, week: 42, resets: 'resets Sat 20 Dec, 06:00' } as const
  expect(words(r, 130)).toBe('Today 18% of 13.3% · week 42% · over budget · resets Sat 20 Dec, 06:00')
  expect(words(r, 100)).toBe('Today 18% of 13.3% · week 42% · over budget')
  expect(words(r, 70)).toBe('Today 18% of 13.3% · over budget')
  expect(words(r, 50)).toBe('Today 18% of 13.3%')
  expect(words({ ...r, today: 2 }, 130)).toContain('· under budget ·')
  expect(words({ ...r, resets: '' }, 130)).toBe('Today 18% of 13.3% · week 42% · over budget')
  expect(resetLabel(new Date(2026, 11, 19, 6, 0).toISOString())).toBe('resets Sat 19 Dec, 06:00')
  expect(resetLabel('not a date')).toBe('')
})
test('/usage-budget sets the budget, and rejects what is not a percent', async ($, on) => {
  const data = mockStore(on)
  on('clock.now', () => ({ value: NOON }))
  on('session.id', () => ({ value: '00000000-0000-0000-0000-000000000001' }))
  on('session.usage', () => ({ value: { rateLimits: week(20), context: { window: 200000 }, startedAt: 0 } }))
  const run = (args: string) => $.command.run({ command: 'usage-budget', args } as never) as Promise<{ text?: string }>
  expect((await run('abc')).text).toContain('not a percent')
  expect(data.get('budget')).toBeUndefined()
  expect((await run('15%')).text).toContain('set to 15%')
  expect(data.get('budget')).toBe(15)
  expect((await run('')).text).toContain('Daily budget: 15%')
})
