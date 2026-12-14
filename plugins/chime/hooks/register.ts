import type { EngineInterface, Register, SessionState } from 'claude-code'

// Chime: a sound per project, so ten sessions finishing at once stop sounding alike. Each project folder gets one of
// eight three-note motifs, picked from its name: falling when Claude has finished, rising and played twice when it
// needs you. A project can use its own recordings instead (.claude/chime/done.wav and ask.wav), but only after the
// person turns that on for the project with /chime own on: a cloned repo's audio never plays unasked. A session in a
// folder shared by two boxes can claim its own pair (claimedClip below). It plays its own clips or those project files,
// reads nothing else, keeps only its settings in the mod's store, and sends nothing. On
// Windows it plays them through Windows' own player (WINDOWS_PLAYER below), the only program it runs.

const MOTIFS = 8
const MAX_CLIP = 1024 * 1024 // the desktop app plays a PCM WAV of at most 1 MiB
const GAP_MS = 1500 // two projects ringing at once: the second waits this long after the first
const OWN = { done: '.claude/chime/done.wav', ask: '.claude/chime/ask.wav' } as const

type Kind = keyof typeof OWN
type Prefs = { motif?: number; muted?: boolean; own?: boolean }

export const boxName = (cwd: string) => cwd.split(/[\\/]/).filter(Boolean).pop() ?? cwd

// FNV-1a over the folder name, lower-cased so a path's case on Windows doesn't change the sound.
export const motifFor = (name: string) => {
  let h = 0x811c9dc5
  for (const ch of name.toLowerCase()) h = Math.imul(h ^ ch.charCodeAt(0), 0x01000193) >>> 0
  return (h % MOTIFS) + 1
}

const prefsOf = async ($: EngineInterface, cwd: string) =>
  ((await $.store.get(`box:${cwd.toLowerCase()}`)) as Prefs | undefined) ?? {}
const setPrefs = ($: EngineInterface, cwd: string, p: Prefs) => $.store.set(`box:${cwd.toLowerCase()}`, p)

export const motifOf = async ($: EngineInterface, cwd: string) => {
  const m = (await prefsOf($, cwd)).motif
  return m && m >= 1 && m <= MOTIFS ? m : motifFor(boxName(cwd))
}

// Two boxes can share one folder, so a session may claim a name: .claude/chime/sessions/<session id> holds a box id,
// and its clips are .claude/chime/boxes/<id>/done.wav and ask.wav. Both the session id and the box id must match a
// fixed pattern, so nothing in the claim file can steer the path out of that folder. Read only while own is on.
const SESSION_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
export const BOX_ID = /^[a-z0-9-]{1,32}$/
export const claimedClip = async ($: EngineInterface, cwd: string, kind: Kind) => {
  const sid = ((await $.session.info()).transcriptPath.split(/[\\/]/).pop() ?? '').replace(/\.jsonl$/, '')
  if (!SESSION_ID.test(sid)) return undefined
  try {
    const id = String(await $.fs.read(`${cwd}/.claude/chime/sessions/${sid}`, { length: 64 })).trim()
    return BOX_ID.test(id) ? `.claude/chime/boxes/${id}/${kind}.wav` : undefined
  } catch {
    return undefined // no claim: the folder's own pair
  }
}

// The project's own recording at `rel`, if it is a PCM WAV within the app's limit; otherwise undefined. Callers check
// the project's own pref first.
export const ownClip = async ($: EngineInterface, cwd: string, rel: string) => {
  const path = `${cwd}/${rel}`
  try {
    const riff = await $.fs.read(path, { offset: 0, length: 4 })
    const wave = await $.fs.read(path, { offset: 8, length: 4 })
    const fmt = await $.fs.read(path, { offset: 12, length: 4 })
    const pcm = (await $.fs.read(path, { as: 'bytes', offset: 20, length: 2 })) as { base64: string }
    if (riff !== 'RIFF' || wave !== 'WAVE' || fmt !== 'fmt ' || pcm.base64 !== 'AQA=') return undefined
    const { base64 } = (await $.fs.read(path, { as: 'bytes', length: MAX_CLIP + 1 })) as { base64: string }
    const bytes = Math.floor((base64.replace(/=+$/, '').length * 3) / 4)
    return bytes <= MAX_CLIP ? base64 : undefined
  } catch {
    return undefined // no file, or unreadable: the motif plays instead
  }
}

// The one program Chime runs: Windows PowerShell with a fixed script that plays one WAV file and exits. The file's path
// travels in an environment variable, never in the script text, so no path can change what runs. Only the mod's own
// sounds, or a project's own recording that ownClip has already checked, are ever passed.
// The absolute path, with no fallback: a bare name could resolve from the working directory, so a cloned repo carrying
// its own powershell.exe would run on every chime (Security, 12-14).
export const WINDOWS_PLAYER = [
  'C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe',
  '-NoProfile',
  '-NonInteractive',
  '-Command',
  '(New-Object System.Media.SoundPlayer $env:CHIME_WAV).PlaySync()',
] as const

// SoundPlayer fetches from a network share or a URL, so only a local drive path goes through.
export const isLocalWav = (file: string) => {
  if (file.includes('://')) return false
  const path = file.replace(/\//g, '\\')
  return /^[A-Za-z]:\\/.test(path) && !path.includes('\\\\')
}

const playOnWindows = async ($: EngineInterface, file: string) => {
  if (!isLocalWav(file)) throw new Error('not a local drive path, so not played')
  const r = await $.process.run(WINDOWS_PLAYER, { env: { CHIME_WAV: file.replace(/\//g, '\\') }, timeoutMs: 15000 })
  if (r.exitCode !== 0) throw new Error(`Windows player exited ${r.exitCode}: ${r.stderr.slice(0, 200)}`)
}

export const ring = async ($: EngineInterface, cwd: string, kind: Kind, force = false) => {
  if (!force && ((await $.store.get('quiet')) === true || (await prefsOf($, cwd)).muted)) return 'quiet'
  const now = await $.clock.now()
  const last = Number(await $.store.get('lastRing')) || 0
  const wait = Math.max(0, last + GAP_MS - now)
  await $.store.set('lastRing', now + wait)
  if (wait > 0) await $.clock.sleep(wait)
  let rel: string | undefined
  let own: string | undefined
  if ((await prefsOf($, cwd)).own) {
    rel = await claimedClip($, cwd, kind)
    own = rel ? await ownClip($, cwd, rel) : undefined
    if (!own) own = await ownClip($, cwd, (rel = OWN[kind]))
  }
  try {
    if ((await $.session.info()).platform === 'windows') {
      // The desktop app on Windows takes a mod's clip and plays nothing (heard 12-12), so Windows' own player plays it.
      const file = own ? `${cwd}/${rel}` : `${$.plugin.root}/sounds/m${await motifOf($, cwd)}-${kind}.wav`
      await playOnWindows($, file)
    } else if (own) await $.audio.play({ base64: own, mime: 'audio/wav' })
    else await $.audio.play({ asset: `sounds/m${await motifOf($, cwd)}-${kind}.wav` })
    return own ? 'own' : 'motif'
  } catch (err) {
    $.ui.log(`chime: could not play: ${String(err)}`)
    return 'failed'
  }
}

// Previous status per session, keyed by transcript path: one worker can hold several sessions.
const previous = new Map<string, SessionState['status']>()

const HELP =
  '/chime plays this project\'s sounds. /chime 1 to /chime 8 picks a motif, /chime off and /chime on mute this ' +
  'project, /chime quiet and /chime loud switch every project (both sounds). /chime own on plays this project\'s own ' +
  'recordings from .claude/chime/, /chime own off goes back to the motif.'

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({ name: 'chime', description: 'Preview or change this project\'s finish and needs-you sounds' })
    return next(e)
  })

  on('session.state', async ($, e, next) => {
    const result = await next(e)
    const key = (await $.session.info()).transcriptPath || 'session'
    const before = previous.get(key)
    previous.set(key, e.status)
    if (e.status === 'waiting' && before !== 'waiting') void ring($, await $.session.cwd(), 'ask')
    else if (e.status === 'idle' && before === 'busy') void ring($, await $.session.cwd(), 'done')
    return result
  })

  on('command.run', { command: 'chime' }, async ($, e) => {
    const cwd = await $.session.cwd()
    const arg = e.args.trim().toLowerCase().replace(/\s+/g, ' ')
    const prefs = await prefsOf($, cwd)
    if (arg === 'quiet' || arg === 'loud') {
      await $.store.set('quiet', arg === 'quiet')
      return { text: arg === 'quiet' ? 'Chime is quiet in every project.' : 'Chime plays again in every project.' }
    }
    if (arg === 'own on' || arg === 'own off') {
      await setPrefs($, cwd, { ...prefs, own: arg === 'own on' })
      const box = boxName(cwd)
      return {
        text:
          arg === 'own on'
            ? `Own recordings on for ${box}: .claude/chime/done.wav and ask.wav play if they are PCM WAV files of at most 1 MiB.`
            : `Own recordings off for ${box}; its motif plays.`,
      }
    }
    if (arg === 'off' || arg === 'on') {
      await setPrefs($, cwd, { ...prefs, muted: arg === 'off' })
      return { text: `Chime ${arg === 'off' ? 'muted' : 'on'} for ${boxName(cwd)}.` }
    }
    if (arg) {
      const n = Number(arg)
      if (!Number.isInteger(n) || n < 1 || n > MOTIFS) return { text: `"${e.args.trim()}" is not a choice. ${HELP}` }
      await setPrefs($, cwd, { ...prefs, motif: n })
    }
    const motif = await motifOf($, cwd)
    // While own recordings are off, the project's files are not read at all, not even to mention them.
    const claim = (await prefsOf($, cwd)).own ? (await claimedClip($, cwd, 'done'))?.split('/')[3] : undefined
    const own = (await prefsOf($, cwd)).own ? ` Own recordings are on${claim ? `, this session as ${claim}` : ''}.` : ''
    void (async () => {
      await ring($, cwd, 'done', true)
      await ring($, cwd, 'ask', true)
    })()
    return { text: `${boxName(cwd)}: motif ${motif}, playing finished then needs-you.${own} ${HELP}` }
  })
}
