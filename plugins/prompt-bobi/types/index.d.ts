export type Phase = 'idle' | 'working' | 'asking' | 'ready'

/** Everything Prompt-Bobi keeps for one box (one session). */
export type Box = {
  phase: Phase
  /** The person's own text from before the first rewrite, for "Restore my draft". */
  original: string | null
  /** Clarifying questions waiting on answers. */
  questions: string[]
  /** One line shown beside the button, such as an error. */
  note: string | null
  /** A finished rewrite the message box has not taken yet (the box was not on screen). */
  pending: string | null
  /** Where the caret goes once the pending text lands; null for the end. */
  pendingCursor: number | null
}

declare module 'claude-code' {
  interface PluginState {
    'bobi-mod-prompt-bobi': {
      /** One member per session id, so no box ever reads another's state. */
      box: StateFamily<Shaped<Box>>
    }
  }
}
