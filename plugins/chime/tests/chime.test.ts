import { expect, test } from 'claude-code/testing'
import { isLocalWav, motifFor, WINDOWS_PLAYER } from '../hooks/register'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type On = (...a: any[]) => unknown

// Mocks every engine op the chime touches; returns what was played.
const rig = (on: On, opts: { store?: Record<string, unknown>; files?: Record<string, string>; format?: string; platform?: string; cwd?: string } = {}) => {
  const data = new Map<string, unknown>(Object.entries(opts.store ?? {}))
  const played: Array<{ asset?: string; base64?: string }> = []
  const ran: Array<{ argv: readonly string[]; env?: Record<string, string> }> = []
  on('store.get', (_: unknown, e: { key: string }) => ({ value: data.get(e.key) }))
  on('store.set', (_: unknown, e: { key: string; value: unknown }) => {
    data.set(e.key, e.value)
    return { value: { isSet: true, version: 1 } }
  })
  on('clock.now', () => ({ value: 1_000_000 }))
  on('clock.sleep', () => ({ value: undefined }))
  on('session.cwd', () => ({ value: opts.cwd ?? 'C:\\work\\my-app' }))
  on('session.info', () => ({ value: { transcriptPath: 't1', platform: opts.platform ?? 'macos' } }))
  on('session.start', () => ({ cwd: 'C:\\work\\my-app' }))
  on('ui.log', () => ({ value: undefined }))
  on('session.state', (_: unknown, e: { status: string }) => ({ status: e.status }))
  on('fs.read', (_: unknown, e: { path: string; as?: string; offset?: number; length?: number }) => {
    const name = Object.keys(opts.files ?? {}).find(f => e.path.replace(/\\/g, '/').endsWith(f))
    if (!name) throw new Error('ENOENT')
    if (e.as === 'bytes' && e.offset === 20) return { value: { base64: opts.format ?? 'AQA=' } }
    if (e.as === 'bytes') return { value: { base64: opts.files![name] } }
    return { value: e.offset === 8 ? 'WAVE' : e.offset === 12 ? 'fmt ' : 'RIFF' }
  })
  on('audio.play', (_: unknown, e: { clip: { asset?: string; base64?: string } }) => {
    played.push(e.clip)
    return { value: undefined }
  })
  on('process.run', (_: unknown, e: { argv: readonly string[]; init?: { env?: Record<string, string> } }) => {
    ran.push({ argv: e.argv, env: e.init?.env })
    return { value: { exitCode: 0, stdout: '', stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }
  })
  return { data, played, ran }
}

const flush = async () => {
  for (let i = 0; i < 5000; i++) await Promise.resolve()
}

const state = async ($: { session: { state: (s: unknown) => Promise<unknown> } }, _on: On, status: string) => {
  await $.session.state({ status, ...(status === 'waiting' ? { waitingFor: 'permission prompt' } : {}) })
  await flush()
}

test('each folder name maps to one of eight motifs, the same every time', () => {
  for (const name of ['bobi-mods', 'bobi-stack', 'site', 'Jobs']) {
    const m = motifFor(name)
    expect(m >= 1 && m <= 8).toBe(true)
    expect(motifFor(name)).toBe(m)
    expect(motifFor(name.toUpperCase())).toBe(m)
  }
  const spread = new Set(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k', 'l'].map(motifFor))
  expect(spread.size >= 5).toBe(true)
})

test('busy then idle plays the falling clip; waiting plays the rising one; idle twice plays nothing', async ($, on) => {
  const { played } = rig(on)
  const m = motifFor('my-app')
  await state($ as never, on, 'busy')
  await state($ as never, on, 'idle')
  expect(played.map(p => p.asset)).toEqual([`sounds/m${m}-done.wav`])
  await state($ as never, on, 'idle')
  expect(played.length).toBe(1)
  await state($ as never, on, 'busy')
  await state($ as never, on, 'waiting')
  expect(played.at(-1)?.asset).toBe(`sounds/m${m}-ask.wav`)
})

test('quiet everywhere, or muted here, plays nothing', async ($, on) => {
  const { played } = rig(on, { store: { quiet: true } })
  await state($ as never, on, 'busy')
  await state($ as never, on, 'idle')
  expect(played.length).toBe(0)
})

const OWN_FILE = { '.claude/chime/done.wav': 'UklGRgAAAABXQVZF' }
const HERE = 'box:c:\\work\\my-app'

test("a project's own recording is ignored until the person turns it on", async ($, on) => {
  const { played } = rig(on, { files: OWN_FILE })
  await state($ as never, on, 'busy')
  await state($ as never, on, 'idle')
  expect(played[0]?.base64).toBe(undefined)
  expect(played[0]?.asset).toContain('-done.wav')
})

test('an own recording that is not PCM is ignored even when turned on', async ($, on) => {
  const { played } = rig(on, { files: OWN_FILE, format: 'AwA=', store: { [HERE]: { own: true } } })
  await state($ as never, on, 'busy')
  await state($ as never, on, 'idle')
  expect(played[0]?.base64).toBe(undefined)
})

test("the project's own recording plays once turned on", async ($, on) => {
  const { played } = rig(on, { files: OWN_FILE, store: { [HERE]: { own: true } } })
  await state($ as never, on, 'busy')
  await state($ as never, on, 'idle')
  expect(played[0]?.base64).toBe('UklGRgAAAABXQVZF')
})

test('/chime picks a motif, refuses anything else, and mutes', async ($, on) => {
  const { data } = rig(on)
  await $.session.start({ source: 'startup' } as never)
  const bad = await $.command.run({ command: 'chime', args: '9' } as never)
  expect(String((bad as { text?: string }).text)).toContain('is not a choice')
  const ok = await $.command.run({ command: 'chime', args: '3' } as never)
  expect(String((ok as { text?: string }).text)).toContain('motif 3')
  await $.command.run({ command: 'chime', args: 'off' } as never)
  await $.command.run({ command: 'chime', args: 'own  on' } as never)
  expect(data.get('box:c:\\work\\my-app')).toEqual({ motif: 3, muted: true, own: true })
  await flush()
})

test('on Windows the fixed player plays the file, its path only in the environment', async ($, on) => {
  const { played, ran } = rig(on, { platform: 'windows' })
  const m = motifFor('my-app')
  await state($ as never, on, 'busy')
  await state($ as never, on, 'idle')
  expect(played.length).toBe(0)
  expect(ran.length).toBe(1)
  expect(ran[0]?.argv).toEqual([...WINDOWS_PLAYER])
  expect(String(ran[0]?.env?.CHIME_WAV)).toContain(`sounds\\m${m}-done.wav`)
  expect(ran[0]?.argv.join(' ')).not.toContain('.wav')
})

test("on Windows an own recording plays only once turned on, from the project's file", async ($, on) => {
  const { ran } = rig(on, { platform: 'windows', files: OWN_FILE })
  await state($ as never, on, 'busy')
  await state($ as never, on, 'idle')
  expect(String(ran[0]?.env?.CHIME_WAV)).toContain('sounds\\m')
})

test('on Windows a turned-on own recording plays from the project', async ($, on) => {
  const { ran } = rig(on, { platform: 'windows', files: OWN_FILE, store: { [HERE]: { own: true } } })
  await state($ as never, on, 'busy')
  await state($ as never, on, 'idle')
  expect(String(ran[0]?.env?.CHIME_WAV)).toContain('my-app\\.claude\\chime\\done.wav')
})
test('only a local drive path is played on Windows', () => {
  expect(isLocalWav('C:\\work\\my-app\\.claude\\chime\\done.wav')).toBe(true)
  expect(isLocalWav('C:/work/my-app/.claude/chime/done.wav')).toBe(true)
  expect(isLocalWav('\\\\server\\share\\done.wav')).toBe(false)
  expect(isLocalWav('//server/share/done.wav')).toBe(false)
  expect(isLocalWav('https://example.com/done.wav')).toBe(false)
  expect(isLocalWav('file://C:/done.wav')).toBe(false)
  expect(isLocalWav('done.wav')).toBe(false)
})

test('a project on a network share with own on runs nothing', async ($, on) => {
  const cwd = '\\\\server\\share\\my-app'
  const { ran } = rig(on, { platform: 'windows', cwd, files: OWN_FILE, store: { [`box:${cwd.toLowerCase()}`]: { own: true } } })
  await state($ as never, on, 'busy')
  await state($ as never, on, 'idle')
  expect(ran.length).toBe(0)
})