import type { EngineInterface, Register, SessionRateLimit } from 'claude-code'

// The usage band: one status line under the prompt showing this box's name, how much of the weekly limit today has
// used against a daily budget, and the week so far. It reads only what the engine reports to every mod (the rate
// limit windows on each measurement) and keeps two small values in the mod's own store, shared by every session:
// the day's starting reading and the budget. Nothing leaves the machine.

const WEEK = 'seven_day'
const DEFAULT_BUDGET = Math.round((100 / 7) * 10) / 10 // an even spread across the week: 14.3% a day

type Start = { day: string; start: number }

const dayOf = (ms: number) => {
  const d = new Date(ms)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

const boxName = (cwd: string) => cwd.split(/[\\/]/).filter(Boolean).pop() ?? cwd

const resetLabel = (iso: string | undefined) => {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const day = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getDay()]
  return `, resets ${day} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

const fmt = (n: number) => `${Math.round(n * 10) / 10}%`

export const budgetOf = async ($: EngineInterface) => {
  const b = Number(await $.store.get('budget'))
  return Number.isFinite(b) && b > 0 ? b : DEFAULT_BUDGET
}

// The day's starting reading, set by whichever session measures first that day. A reading below the start means the
// week reset since, so today counts again from zero.
const todayUsed = async ($: EngineInterface, used: number) => {
  const day = dayOf(await $.clock.now())
  const held = (await $.store.get('start')) as Start | undefined
  if (!held || held.day !== day || used < held.start) {
    const start = held && held.day === day ? 0 : used
    await $.store.set('start', { day, start })
    return used - start
  }
  return used - held.start
}

export const line = async ($: EngineInterface, cwd: string, limits: readonly SessionRateLimit[]) => {
  const box = boxName(cwd)
  const week = limits.find(l => l.kind === WEEK)
  if (!week) return `${box} · usage shows after the first reply on a subscription`
  const today = await todayUsed($, week.percentUsed)
  const budget = await budgetOf($)
  const call = today >= budget ? 'over budget, hold' : today >= budget * 0.75 ? 'near budget' : 'room to push'
  return `${box} · today ${fmt(today)} of ${fmt(budget)}, ${call} · week ${fmt(week.percentUsed)}${resetLabel(week.resetsAt)}`
}

const show = async ($: EngineInterface, limits?: readonly SessionRateLimit[]) => {
  const cwd = await $.session.cwd()
  const rate = limits ?? (await $.session.usage()).rateLimits
  $.ui.status(await line($, cwd, rate))
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'usage-budget',
      description: 'Set the daily share of the weekly limit the usage band measures against, e.g. /usage-budget 15',
    })
    const result = await next(e)
    await show($)
    return result
  })

  on('session.measure', async ($, e, next) => {
    await show($, e.rateLimits)
    return next(e)
  })

  on('command.run', { command: 'usage-budget' }, async ($, e) => {
    const arg = e.args.trim().replace(/%$/, '')
    if (!arg) return { text: `Daily budget: ${fmt(await budgetOf($))} of the weekly limit. Set it with /usage-budget 15` }
    const n = Number(arg)
    if (!Number.isFinite(n) || n <= 0 || n > 100) {
      return { text: `"${e.args.trim()}" is not a percent between 0 and 100. Budget unchanged.` }
    }
    await $.store.set('budget', n)
    await show($)
    return { text: `Daily budget set to ${fmt(n)} of the weekly limit.` }
  })
}
