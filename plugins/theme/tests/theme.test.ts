import { expect, test } from 'claude-code/testing'

import { built } from '../hooks/register'

// Every pair the design system's helper checks passes in both modes: reading text and the UI chrome (borders,
// switch tracks, the warning fill). Nothing is reported at runtime any more, so this is the only guard.
test('every contrast pair passes in dark and light', () => {
  expect(built.problems).toEqual([])
})
test('the look is applied at session start, and writes nothing to the transcript', async ($, on) => {
  const sets: unknown[] = []
  const logs: unknown[] = []
  on('ui.log', (_: unknown, e: unknown) => {
    logs.push(e)
    return { value: undefined }
  })
  on('theme.set', (_: unknown, e: unknown) => {
    sets.push(e)
    return { value: { isDrawn: true as const, requestId: 'r1' } }
  })
  on('session.start', () => ({ cwd: '/tmp/x' }))
  await $.session.start({ cwd: '/tmp/x', surface: 'desktop', isInteractive: true } as never)
  expect(sets.length).toBe(1)
  expect(JSON.stringify(sets[0])).toContain('#f6e8d4')
  // Session start writes nothing into the transcript.
  expect(logs).toEqual([])
})
