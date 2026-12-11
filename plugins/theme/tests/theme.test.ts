import { expect, test } from 'claude-code/testing'

import { built } from '../hooks/register'

// Reading text must pass in both modes: message text on every surface, and the git status labels.
test('reading text passes contrast in dark and light', () => {
  const reading = built.problems.filter(p => /^"?text-(primary|secondary|muted|git-[a-z]+) on (surface|bg-git)/.test(p))
  expect(reading).toEqual([])
})

// The helper also checks UI chrome (borders, switch tracks, the warning fill) against the design system's own
// ratios, most of them under 3:1 themselves. On warm surfaces a few land just under; they are listed in the README.
// This guards the count so a palette change that makes chrome worse is caught.
test('chrome contrast does not get worse than the known residual', () => {
  expect(built.problems.length).toBeLessThanOrEqual(44)
})

test('the look is applied at session start, with the brand text colour', async ($, on) => {
  const sets: unknown[] = []
  on('theme.set', (_: unknown, e: unknown) => {
    sets.push(e)
    return { value: { isDrawn: true as const, requestId: 'r1' } }
  })
  on('session.start', () => ({ cwd: '/tmp/x' }))
  await $.session.start({ cwd: '/tmp/x', surface: 'desktop', isInteractive: true } as never)
  expect(sets.length).toBe(1)
  expect(JSON.stringify(sets[0])).toContain('#e9d6bf')
})
