import { atom, memberOf, read, update } from 'claude-code'
import type { ElementConstructor, EngineInterface, Register, SessionRateLimit, SvgProps } from 'claude-code'
import type { Reading } from '../types'

// The usage band: a small gauge beside the other rows above the message box, showing how much of the weekly limit
// today has used against a daily budget, and the week so far. It reads only what the engine reports to every mod
// (the rate limit windows on each measurement) and keeps two small values in the mod's own store, shared by every
// session: the day's starting reading and the budget. Nothing leaves the machine.
//
// It draws no row of its own. It wraps the band's stacked rows and sits to their right, so it costs no height: the
// space beside Prompt-Bobi was empty anyway (docs/MULTI-MOD.md, rule 1: counters never take a row).

const WEEK = 'seven_day'
const DEFAULT_BUDGET = Math.round((100 / 7) * 10) / 10 // an even spread across the week: 14.3% a day

// Bobi Labs dark palette (brand/brand.ts) and the theme's dark state colours. A mod cannot read light or dark, so the
// gauge sits on its own dark chip, as the Prompt-Bobi lockup does.
const GROUND = '#2b1610'
const TEXT = '#e9d6bf'
const ACCENT = '#c46a3c'
const TRACK = '#4a2c22'
const STATE = { room: '#8fd6a6', near: '#f2c46b', over: '#ff8f80' } as const

type Start = { day: string; start: number }
type Call = keyof typeof STATE
const STATUS: Record<Call, string> = { room: 'under budget', near: 'near budget', over: 'over budget' }

const EMPTY: Reading = { kind: 'none' }
const READING = atom({ plugin: 'bobi-mod-usage-band', key: 'reading' } as const, EMPTY, { shape: 'reading-1' })

// The desktop app holds plugin state for every box it shows, so the reading is one member per session id.
let sessionId: string | null = null
const sid = async ($: EngineInterface) => {
  if (sessionId === null) sessionId = await $.session.id()
  return sessionId
}

const dayOf = (ms: number) => {
  const d = new Date(ms)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export const resetLabel = (iso: string | undefined) => {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const day = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getDay()]
  const month = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getMonth()]
  const time = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
  return `resets ${day} ${d.getDate()} ${month}, ${time}`
}

export const fmt = (n: number) => `${Math.round(n * 10) / 10}%`

export const callOf = (today: number, budget: number): Call =>
  today >= budget ? 'over' : today >= budget * 0.75 ? 'near' : 'room'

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

export const readingOf = async ($: EngineInterface, limits: readonly SessionRateLimit[]): Promise<Reading> => {
  const week = limits.find(l => l.kind === WEEK)
  if (!week) return EMPTY
  return {
    kind: 'week',
    today: await todayUsed($, week.percentUsed),
    budget: await budgetOf($),
    week: week.percentUsed,
    resets: resetLabel(week.resetsAt),
  }
}

const show = async ($: EngineInterface, limits?: readonly SessionRateLimit[]) => {
  const rate = limits ?? (await $.session.usage()).rateLimits
  const next = await readingOf($, rate)
  await update($, memberOf(READING, { requestId: await sid($) }), () => next)
}

const meterSvg = (fill: number, colour: string) => {
  const w = Math.round(Math.max(0, Math.min(1, fill)) * 56)
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 56 8" width="56" height="8">` +
    `<rect width="56" height="8" rx="4" fill="${TRACK}"/>` +
    (w > 0 ? `<rect width="${Math.max(w, 8)}" height="8" rx="4" fill="${colour}"/>` : '') +
    `</svg>`
  )
}

// What the gauge says, longest first; the band drops the tail when narrow.
export const words = (r: Extract<Reading, { kind: 'week' }>, columns: number) => {
  const head = `Today ${fmt(r.today)} of ${fmt(r.budget)}`
  const status = STATUS[callOf(r.today, r.budget)]
  const week = `week ${fmt(r.week)}`
  if (columns >= 120) return [head, week, status, r.resets].filter(Boolean).join(' · ')
  if (columns >= 90) return [head, week, status].join(' · ')
  if (columns >= 60) return [head, status].join(' · ')
  return head
}

const gauge = async ($: EngineInterface, e: Parameters<EngineInterface['ui']['resolve']>[0], columns: number) => {
  const table = $.ui.resolve(e)
  const { Box, Text } = table
  const Svg = e.surface === 'terminal' ? undefined : (table as unknown as { Svg: ElementConstructor<SvgProps> }).Svg
  const r = await read($, memberOf(READING, { requestId: await sid($) }))
  if (r.kind !== 'week') {
    return (
      <Box key="usage" borderStyle="round" borderColor={ACCENT} backgroundColor={GROUND} paddingX={1}>
        <Text color={TEXT} dimColor>
          Usage shows after the first reply
        </Text>
      </Box>
    )
  }
  const call = callOf(r.today, r.budget)
  const fill = r.today / r.budget
  const cells = Math.round(Math.max(0, Math.min(1, fill)) * 8)
  return (
    <Box key="usage" borderStyle="round" borderColor={ACCENT} backgroundColor={GROUND} paddingX={1} gap={1} alignItems="center">
      {Svg ? (
        <Svg source={meterSvg(fill, STATE[call])} alt={`Today's use against the daily budget: ${call}`} width={56} height={8} />
      ) : (
        <Box>
          <Text color={STATE[call]}>{'█'.repeat(cells)}</Text>
          <Text color={TEXT} dimColor>
            {'░'.repeat(8 - cells)}
          </Text>
        </Box>
      )}
      <Text color={TEXT}>{words(r, columns)}</Text>
    </Box>
  )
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

  // The gauge sits to the right of whatever rows the band stacks. While a survey holds the band, or the person has
  // collapsed it, the band is left as it is.
  on('ui.render', { component: 'AbovePromptList' }, async ($, e, next) => {
    if (e.props.hasSurvey || e.props.isCollapsed) return next(e)
    const { Box } = $.ui.resolve(e)
    const rows = await next(e)
    return (
      <Box flexDirection="row" justifyContent="space-between" alignItems="flex-start" gap={1}>
        {rows}
        {await gauge($, e, e.props.bodyColumns)}
      </Box>
    )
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
