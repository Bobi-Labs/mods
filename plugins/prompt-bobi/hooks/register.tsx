import { atom, memberOf, read, update } from 'claude-code'
import type { ElementConstructor, EngineInterface, Register, SvgProps, Timer } from 'claude-code'

import type { Box } from '../types'
import { BRAND, GLOW_SVG, MARK_SVG } from './brand'
import { RULES, finalPass, firstPass, parse } from './rules'

// Model used when there is no conversation to fork yet (a fresh session).
const MODEL = 'opus'

const EMPTY: Box = { phase: 'idle', original: null, questions: [], note: null, pending: null, pendingCursor: null }

type Reply = { ok: true; text: string } | { ok: false; why: string }

// The engine only lets `$` be handed to functions declared at the top of the
// module, so every helper that takes `$` lives out here, not inside register.
let busy = false

// The desktop app holds plugin state for every box it shows, so a plain key is
// shared between boxes. Every value is therefore one member per session id.
const BOX = atom({ plugin: 'bobi-mod-prompt-bobi', key: 'box' } as const, EMPTY, { shape: 'box-2' })
let sessionId: string | null = null
const sid = async ($: EngineInterface): Promise<string> => {
  if (sessionId === null) sessionId = await $.session.id()
  return sessionId
}
const get = async ($: EngineInterface): Promise<Box> => read($, memberOf(BOX, { requestId: await sid($) }))
const put = async ($: EngineInterface, change: Partial<Box>) => {
  await update($, memberOf(BOX, { requestId: await sid($) }), was => ({ ...(was ?? EMPTY), ...change }))
}

// The last few rewrites in this box: which path ran and how long it took, for the
// status tool. A module variable: one engine process per box, reset on reload.
type Run = { at: string; path: 'fork' | 'complete'; ms: number; ok: boolean }
const runs: Run[] = []
const record = async ($: EngineInterface, path: Run['path'], t0: number, ok: boolean) => {
  runs.push({ at: new Date().toISOString(), path, ms: Math.round((await $.clock.now()) - t0), ok })
  if (runs.length > 10) runs.shift()
}

// With a conversation, fork it so the rewrite can resolve "that bug" or
// "same as before". In a fresh session, fall back to a plain completion.
// Measured 2026-11-27: the fork is what resolves references (a completion given
// only an excerpt of recent messages could not), so it stays first.
const ask = async ($: EngineInterface, msg: string): Promise<Reply> => {
  const t0 = await $.clock.now()
  const forked = await $.model.fork({ prompt: `${RULES}\n\n---\n\n${msg}` })
  if (forked.isAnswered) {
    await record($, 'fork', t0, true)
    return { ok: true, text: forked.text }
  }
  const t1 = await $.clock.now()
  const r = await $.model.complete({
    model: MODEL,
    system: RULES,
    prompt: msg,
    maxTokens: 4000,
    effort: 'medium',
    timeoutMs: 180000,
  })
  await record($, 'complete', t1, r.isAnswered)
  if (r.isAnswered) return { ok: true, text: r.text }
  const detail = r as { reason?: string; status?: number }
  return { ok: false, why: `${detail.reason ?? 'no reply'}${detail.status ? ` ${detail.status}` : ''}` }
}

// Puts text in this box's message box. When the box is not on screen (the person
// switched to another box), the app does not take it: the text is kept as pending
// and retried every two seconds, and when the app reattaches, until it lands.
// Replacing the whole box makes a retry safe to repeat.
let retry: Timer | null = null

const stopRetry = () => {
  retry?.cancel()
  retry = null
}

const tryPending = async ($: EngineInterface) => {
  const now = await get($)
  if (now.pending === null) {
    stopRetry()
    return
  }
  const filled = await $.prompt.fill({
    text: now.pending,
    mode: 'replace',
    ...(now.pendingCursor !== null && { cursor: now.pendingCursor }),
  })
  if (filled.isFilled) {
    await put($, { pending: null, pendingCursor: null })
    stopRetry()
  }
}

const deliver = async ($: EngineInterface, text: string, cursor: number | null) => {
  await put($, { pending: text, pendingCursor: cursor })
  await tryPending($)
  if ((await get($)).pending !== null && retry === null) {
    retry = $.clock.every(2000, () => void tryPending($))
  }
}

// Shared ending for both passes: put the result in the box, or say why not.
const land = async ($: EngineInterface, reply: Reply, mayAsk: boolean) => {
  if (!reply.ok) {
    await put($, { phase: 'idle', note: `Could not rewrite (${reply.why}). Your draft is unchanged.` })
    return
  }
  const parsed = parse(reply.text)
  if (parsed.kind === 'questions' && mayAsk) {
    await put($, { phase: 'asking', questions: parsed.items })
    const scaffold = parsed.items.map((_, i) => `${i + 1}. `).join('\n')
    await $.prompt.fill({ text: scaffold, mode: 'replace', cursor: 3 })
    return
  }
  if (parsed.kind === 'prompt') {
    await put($, { phase: 'ready' })
    await deliver($, parsed.text, null)
    return
  }
  await put($, { phase: 'idle', note: 'The rewriter came back empty. Your draft is unchanged.' })
}

const start = async ($: EngineInterface) => {
  if (busy) return
  const box = await $.prompt.read()
  const draft = box.text.trim()
  if (!draft) {
    $.ui.toast('Type a rough prompt in the box first, then press Prompt-Bobi.')
    return
  }
  busy = true
  try {
    // "Restore my draft" always means the person's own text: a rewrite of a rewrite
    // keeps the draft from before the first one.
    const was = await get($)
    const original = was.phase === 'ready' && was.original !== null ? was.original : box.text
    await put($, { phase: 'working', original, questions: [], note: null, pending: null, pendingCursor: null })
    await land($, await ask($, firstPass(draft)), true)
  } finally {
    busy = false
  }
}

const finish = async ($: EngineInterface, answers: string) => {
  if (busy) return
  busy = true
  try {
    const now = await get($)
    await put($, { phase: 'working' })
    await land($, await ask($, finalPass((now.original ?? '').trim(), now.questions, answers)), false)
  } finally {
    busy = false
  }
}

const finishFromBox = async ($: EngineInterface) => {
  const box = await $.prompt.read()
  await finish($, box.text)
}

const restoreDraft = async ($: EngineInterface) => {
  const now = await get($)
  stopRetry()
  if (now.original !== null) await $.prompt.fill({ text: now.original, mode: 'replace' })
  await put($, EMPTY)
}

const sentFromBox = async ($: EngineInterface, text: string) => {
  const now = await get($)
  if (now.phase === 'asking') {
    // Enter on the answers means "finish the prompt", not "send the answers".
    void finish($, text)
    return true
  }
  // Sending the rewritten prompt ends the rewrite: back to the start state.
  if (now.phase === 'ready' && now.pending === null) {
    stopRetry()
    await put($, EMPTY)
  }
  return false
}

// When Claude's reply ends, an old note (such as a failed rewrite) is stale. A
// rewrite in flight or waiting to be sent is left alone: the person may have
// pressed Prompt-Bobi while this reply was still running.
const afterReply = async ($: EngineInterface) => {
  const now = await get($)
  if (now.phase === 'idle' && now.note !== null) await put($, { note: null })
}

// A tool Claude can call to read this box's Prompt-Bobi state and rewrite times.
const registerStatus = async ($: EngineInterface) => {
  try {
    await $.tool.register({
      name: 'status',
      description: "Prompt-Bobi: this box's session id, its strip state, and the path and time of its last rewrites. No input.",
      inputSchema: { type: 'object', properties: {} },
    })
  } catch {
    // The button works without the tool.
  }
}

const statusText = async ($: EngineInterface) =>
  JSON.stringify({ sessionId: await sid($), box: await get($), lastRewrites: runs }, null, 2)

export const register: Register = on => {
  // A reload mid-call loses the call; never leave the band stuck on "working".
  on('session.start', async ($, e, next) => {
    if ((await get($)).phase === 'working') await put($, { phase: 'idle' })
    await registerStatus($)
    return next(e)
  })

  on('tool.run', { tool: 'mcp__bobi-mod-prompt-bobi__status' }, async $ => ({ result: await statusText($) }))

  // The app reattaching (the person came back to this box) is the moment a pending
  // rewrite can land; the two-second retry covers an app that never detached.
  on('session.attach', async ($, e, next) => {
    const r = await next(e)
    void tryPending($)
    return r
  })

  on('prompt.submit', async ($, e, next) => {
    // Only the person's own Enter, at the desk or through Remote Control. The
    // engine stamps every submission's origin, so test the kind, not presence.
    if (e.origin.kind !== 'composer' && e.origin.kind !== 'bridge') return next(e)
    if (await sentFromBox($, e.text)) {
      return { drop: 'Prompt-Bobi is building your final prompt from these answers.' }
    }
    return next(e)
  })

  on('turn.complete', async ($, e, next) => {
    const r = await next(e)
    if (!e.agentId) await afterReply($)
    return r
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.props.hasSurvey) return next(e)
    const table = $.ui.resolve(e)
    const { Box, Button, Text } = table
    // Svg exists on desktop, mobile and the editor; the terminal has none and gets the plain button.
    const Svg = e.surface === 'terminal' ? undefined : (table as unknown as { Svg: ElementConstructor<SvgProps> }).Svg
    const now = await get($)

    // The Prompt-Bobi button in a brand frame, with a slowly breathing sun beside it inside the frame. A Button
    // holds only strings and Text, so the glow cannot go inside the button itself.
    const run = Svg ? (
      <Box key="run-frame" borderStyle="round" borderColor={BRAND.accent} backgroundColor={BRAND.ground} paddingX={1} gap={1} alignItems="center">
        <Svg source={GLOW_SVG} alt="A small glowing sun" width={16} height={16} isInteractive />
        <Button key="run" label="Prompt-Bobi" hotkey="p" onPress={() => start($)} />
      </Box>
    ) : (
      <Button key="run" label="Prompt-Bobi" hotkey="p" onPress={() => start($)} />
    )

    // The Bobi Labs lockup (the Bobi Labs kit's rule): the mark, then "Bobi Labs" in bold, in the theme's text colour,
    // never the accent. A mod cannot read whether the app is light or dark, so the lockup sits on its own chip of
    // the dark ground, where the dark-ground mark and cream words are right in either theme. One keyed element, so a
    // future shared Bobi Labs band can drop it and show the brand once for every mod (docs/MULTI-MOD.md in
    // bobi-mods). Where the surface draws no SVG (the terminal), the words alone in the terminal's own colour.
    const mark = Svg ? (
      <Box key="brand" backgroundColor={BRAND.ground} paddingX={1} gap={1} alignItems="center">
        <Svg source={MARK_SVG} alt="Bobi Labs mark" width={20} height={20} />
        <Text color={BRAND.text} bold>
          Bobi Labs
        </Text>
      </Box>
    ) : (
      <Box key="brand">
        <Text bold>Bobi Labs</Text>
      </Box>
    )

    if (now.pending !== null && now.phase !== 'working') {
      return (
        <Box>
          <Text dimColor>Prompt-Bobi finished. Putting the result in the box...</Text>
        </Box>
      )
    }

    if (now.phase === 'working') {
      return (
        <Box>
          <Text dimColor>Prompt-Bobi is rewriting your draft...</Text>
        </Box>
      )
    }

    if (now.phase === 'asking') {
      return (
        <Box flexDirection="column">
          <Text bold>Prompt-Bobi needs a few answers first. Your draft is saved.</Text>
          {now.questions.map((q, i) => (
            <Text key={`q${i}`}>
              {i + 1}. {q}
            </Text>
          ))}
          <Text dimColor>Answer on the numbered lines in the box, then press Enter or Finish prompt. Skip questions uses sensible defaults.</Text>
          <Box gap={1}>
            <Button key="finish" label="Finish prompt" onPress={() => finishFromBox($)} />
            <Button key="skip" label="Skip questions" onPress={() => finish($, '')} />
            <Button key="restore" label="Restore my draft" onPress={() => restoreDraft($)} />
          </Box>
        </Box>
      )
    }

    if (now.phase === 'ready') {
      return (
        <Box gap={1} alignItems="center">
          {run}
          {mark}
          <Button key="restore" label="Restore my draft" onPress={() => restoreDraft($)} />
          <Text dimColor>Rewritten prompt is in the box. Edit it, or press Enter to send.</Text>
        </Box>
      )
    }

    return (
      <Box gap={1} alignItems="center">
        {run}
        {mark}
        {now.note ? <Text dimColor>{now.note}</Text> : null}
      </Box>
    )
  })
}
