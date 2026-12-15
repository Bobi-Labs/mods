/** What the usage gauge shows for one session: nothing yet, or the week's reading. */
export type Reading =
  | { kind: 'none' }
  | {
      kind: 'week'
      /** Points of the weekly limit used since the day's first reading. */
      today: number
      /** The daily budget, in points of the weekly limit. */
      budget: number
      /** Points of the weekly limit used so far this week. */
      week: number
      /** "resets Mon 09:00", or empty when the engine gave no reset time. */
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
