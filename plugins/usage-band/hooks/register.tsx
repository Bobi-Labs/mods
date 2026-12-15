import { atom, memberOf, read, update } from 'claude-code'
import type { ElementConstructor, EngineInterface, Register, SessionRateLimit, SvgProps } from 'claude-code'
import type { Reading } from '../types'

// The usage band: a small gauge beside the other rows above the message box, showing whether the week is on pace.
// The daily budget times the days of the week so far is what the week may have used by the end of today; the gauge
// compares the week's real use with that, so a light day earlier in the week is banked, not lost. It reads only what
// the engine reports to every mod (the rate limit windows on each measurement) and keeps one value in the mod's own
// store, shared by every session: the budget. Nothing leaves the machine.
//
// It draws no row of its own. It wraps the band's stacked rows and sits to their right, so it costs no height: the
// space beside Prompt-Bobi was empty anyway (docs/MULTI-MOD.md, rule 1: counters never take a row).

const WEEK = 'seven_day'
const DAY_MS = 24 * 60 * 60 * 1000
const DEFAULT_BUDGET = Math.round((100 / 7) * 10) / 10 // an even spread across the week: 14.3% a day

// Bobi Labs dark palette (brand/brand.ts) and the theme's dark state colours. A mod cannot read light or dark, so the
// gauge sits on its own dark chip, as the Prompt-Bobi lockup does.
const GROUND = '#2b1610'
const TEXT = '#e9d6bf'
const ACCENT = '#c46a3c'
const TRACK = '#4a2c22'
const STATE = { room: '#8fd6a6', near: '#f2c46b', over: '#ff8f80' } as const

type Call = keyof typeof STATE
type Week = Extract<Reading, { kind: 'week' }>
const STATUS_ALT: Record<Call, string> = { room: 'under budget', near: 'near budget', over: 'over budget' }

const EMPTY: Reading = { kind: 'none' }
const READING = atom({ plugin: 'bobi-mod-usage-band', key: 'reading' } as const, EMPTY, { shape: 'reading-2' })

// The desktop app holds plugin state for every box it shows, so the reading is one member per session id.
let sessionId: string | null = null
const sid = async ($: EngineInterface) => {
  if (sessionId === null) sessionId = await $.session.id()
  return sessionId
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

// Which day of the weekly window it is, 1 to 7, counted from the window's start (a week before its reset), so the day
// turns at the reset hour. Null without a reset time.
export const dayOfWeek = (now: number, resetsAt: string | undefined) => {
  if (!resetsAt) return null
  const end = new Date(resetsAt).getTime()
  if (Number.isNaN(end)) return null
  return Math.min(7, Math.max(1, Math.ceil((now - (end - 7 * DAY_MS)) / DAY_MS)))
}

// Over once the week has used all it may by the end of today; near with less than a quarter of a day's budget left.
export const callOf = (r: Week): Call => {
  const left = r.allowed - r.week
  return left <= 0 ? 'over' : left < r.budget / 4 ? 'near' : 'room'
}

export const budgetOf = async ($: EngineInterface) => {
  const b = Number(await $.store.get('budget'))
  return Number.isFinite(b) && b > 0 ? b : DEFAULT_BUDGET
}

export const readingOf = async ($: EngineInterface, limits: readonly SessionRateLimit[]): Promise<Reading> => {
  const week = limits.find(l => l.kind === WEEK)
  if (!week) return EMPTY
  const budget = await budgetOf($)
  const day = dayOfWeek(await $.clock.now(), week.resetsAt)
  return {
    kind: 'week',
    week: week.percentUsed,
    budget,
    day,
    allowed: day === null ? 100 : Math.min(100, Math.round(day * budget * 10) / 10),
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

// What the gauge says, longest first; the band drops the reset, then the day, when narrow.
export const words = (r: Week, columns: number) => {
  if (r.day === null) return `Week ${fmt(r.week)}`
  const left = r.allowed - r.week
  const status = left >= 0 ? `${fmt(left)} under budget` : `${fmt(-left)} over budget`
  const head = `week ${fmt(r.week)} of ${fmt(r.allowed)}`
  if (columns >= 110) return [`Day ${r.day}`, head, status, r.resets].filter(Boolean).join(' · ')
  if (columns >= 80) return [`Day ${r.day}`, head, status].join(' · ')
  return [`Week ${fmt(r.week)} of ${fmt(r.allowed)}`, status].join(' · ')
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
  const call = callOf(r)
  const fill = r.allowed > 0 ? r.week / r.allowed : 1
  const cells = Math.round(Math.max(0, Math.min(1, fill)) * 8)
  return (
    <Box key="usage" borderStyle="round" borderColor={ACCENT} backgroundColor={GROUND} paddingX={1} gap={1} alignItems="center">
      {Svg ? (
        <Svg source={meterSvg(fill, STATE[call])} alt={`The week's use against the budget so far: ${STATUS_ALT[call]}`} width={56} height={8} />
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
    // Clears a status line an older version of this mod left in the session.
    $.ui.status(undefined)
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
