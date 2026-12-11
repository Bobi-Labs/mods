import { expect, test } from 'claude-code/testing'

// A store the tests can read back: one map shared by the hooks, as $.store is shared by every session.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const mockStore = (on: (...a: any[]) => unknown, seed: Record<string, unknown> = {}) => {
  const data = new Map<string, unknown>(Object.entries(seed))
  on('store.get', (_: unknown, e: { key: string }) => ({ value: data.get(e.key) }))
  on('store.set', (_: unknown, e: { key: string; value: unknown }) => {
    data.set(e.key, e.value)
    return { value: { isSet: true, version: 1 } }
  })
  on('session.measure', () => ({ changed: [] }))
  return data
}

const NOON = new Date(2026, 11, 11, 12, 0).getTime()
const week = (percentUsed: number) => [{ kind: 'seven_day', percentUsed, resetsAt: new Date(2026, 11, 14, 9, 0).toISOString() }]

test('first reading of the day sets the start; later readings count from it', async ($, on) => {
  const data = mockStore(on)
  const lines: string[] = []
  on('clock.now', () => ({ value: NOON }))
  on('session.cwd', () => ({ value: 'C:\\work\\my-app' }))
  on('ui.status', (_, e) => {
    lines.push(String((e as { text?: string }).text ?? e))
    return { value: undefined }
  })

  await $.session.measure({ rateLimits: week(40), context: {} } as never)
  expect(lines.at(-1)).toContain('my-app · today 0% of 14.3%, room to push · week 40%')

  await $.session.measure({ rateLimits: week(52), context: {} } as never)
  expect(lines.at(-1)).toContain('today 12% of 14.3%, near budget')

  await $.session.measure({ rateLimits: week(56), context: {} } as never)
  expect(lines.at(-1)).toContain('today 16% of 14.3%, over budget, hold')
  expect(data.get('start')).toEqual({ day: '2026-12-11', start: 40 })
})

test('a lower reading the same day means the week reset, so today counts from zero', async ($, on) => {
  mockStore(on, { start: { day: '2026-12-11', start: 90 } })
  const lines: string[] = []
  on('clock.now', () => ({ value: NOON }))
  on('session.cwd', () => ({ value: '/work/site' }))
  on('ui.status', (_, e) => {
    lines.push(String((e as { text?: string }).text ?? e))
    return { value: undefined }
  })
  await $.session.measure({ rateLimits: week(3), context: {} } as never)
  expect(lines.at(-1)).toContain('site · today 3% of 14.3%')
})

test('no weekly window (off a subscription) says so instead of guessing', async ($, on) => {
  mockStore(on)
  const lines: string[] = []
  on('clock.now', () => ({ value: NOON }))
  on('session.cwd', () => ({ value: '/work/site' }))
  on('ui.status', (_, e) => {
    lines.push(String((e as { text?: string }).text ?? e))
    return { value: undefined }
  })
  await $.session.measure({ rateLimits: [], context: {} } as never)
  expect(lines.at(-1)).toBe('site · usage shows after the first reply on a subscription')
})

test('/usage-budget sets the budget, and rejects what is not a percent', async ($, on) => {
  const data = mockStore(on)
  on('clock.now', () => ({ value: NOON }))
  on('session.cwd', () => ({ value: '/work/site' }))
  on('session.usage', () => ({ value: { rateLimits: week(20), context: { window: 200000 }, startedAt: 0 } }))
  on('ui.status', () => ({ value: undefined }))
  const run = (args: string) => $.command.run({ command: 'usage-budget', args } as never) as Promise<{ text?: string }>
  expect((await run('abc')).text).toContain('not a percent')
  expect(data.get('budget')).toBeUndefined()
  expect((await run('15%')).text).toContain('set to 15%')
  expect(data.get('budget')).toBe(15)
  expect((await run('')).text).toContain('Daily budget: 15%')
})