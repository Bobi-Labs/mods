/** What the usage gauge shows for one session: nothing yet, or the week's pace. */
export type Reading =
  | { kind: 'none' }
  | {
      kind: 'week'
      /** Points of the weekly limit used so far this week. */
      week: number
      /** The daily budget, in points of the weekly limit. */
      budget: number
      /** Day of the weekly window, 1 to 7, turning at the reset hour; null when the engine gave no reset time. */
      day: number | null
      /** What the week may have used by the end of today: day times budget, at most 100. */
      allowed: number
      /** "resets Sat 19 Dec, 06:00", or empty when the engine gave no reset time. */
      resets: string
    }

declare module 'claude-code' {
  interface PluginState {
    'bobi-mod-usage-band': {
      /** One member per session id, so no box ever reads another's reading. */
      reading: StateFamily<Shaped<Reading>>
    }
  }
}
