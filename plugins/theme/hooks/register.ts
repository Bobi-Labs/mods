import type { EngineInterface, Register, ThemeSetArgs } from 'claude-code'

import { makeColors } from './make-colors.js'

// The Bobi Labs theme: the brand's warm brown and bone palette in dark and light, with sans type. No backdrop
// picture. Colours come from the brand tokens; make-colors.js (the design system's own helper, unedited) builds
// the full theme from them and reports any contrast failure.

// Message text size in points (the app allows 11 to 28). Line height must be at least the size.
const TEXT_SIZE = 17
const LINE_HEIGHT = 27

export const built = makeColors({
  label: 'Bobi Labs',
  dark: {
    gray: {
      anchors: {
        'surface-0': '#1d0e09',
        'surface-1': '#2b1610',
        'surface-2': '#331b13',
        'surface-3': '#3a1f16',
        'text-primary': '#e9d6bf',
        'text-secondary': '#d9c2a8',
        'text-muted': '#c9a98c',
      },
    },
    git: { added: '#8fd6a6', removed: '#ffa596', modified: '#f2c46b', merged: '#c9b3f0', closed: '#ffb08a', conflicting: '#ffb08a', draft: '#d9c2a8' },
    roles: { accent: '#c46a3c', danger: '#ff8f80', success: '#8fd6a6', warning: '#f2c46b', pro: '#9cc9e8' },
  },
  light: {
    gray: {
      anchors: {
        'surface-0': '#e8d9c6',
        'surface-1': '#efe3d4',
        'surface-2': '#f5ece1',
        'text-primary': '#2b1610',
        'text-secondary': '#4a2e22',
        'text-muted': '#6b4a3a',
      },
    },
    git: { added: '#1f6b3a', removed: '#a8321f', modified: '#7d5200', merged: '#5b3a8c', closed: '#8a3b12', conflicting: '#8a3b12', draft: '#5a463c' },
    roles: { accent: '#a8532c', danger: '#a8321f', success: '#1a5e37', warning: '#7d5200', pro: '#1f5f8a' },
  },
})

const BASE: ThemeSetArgs = { colors: built.theme }

// Generic sans is the closest the app allows to the brand's Familjen Grotesk.
const LOOK: ThemeSetArgs = {
  ...BASE,
  style: {
    Text: { fontFamily: ['sans'], fontSize: TEXT_SIZE, lineHeight: LINE_HEIGHT },
    Heading: { fontFamily: ['sans'], fontWeight: 'semibold' },
  },
}

// Whether the app has said it draws the look. A module variable: a reload starts it over.
let isDrawn = false

// The engine only lets `$` be handed to functions declared at the top of the module.
const apply = async ($: EngineInterface) => {
  try {
    isDrawn = (await $.theme.set(LOOK)).isDrawn
  } catch {
    // An app build that does not take `style` refuses the whole look: set the colours alone.
    try {
      isDrawn = (await $.theme.set(BASE)).isDrawn
    } catch (error) {
      $.ui.log(`Bobi Labs theme: could not apply (${String(error)})`)
    }
  }
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    for (const problem of built.problems) $.ui.log(`Bobi Labs theme: ${problem}`)
    await apply($)
    return next(e)
  })

  // A mod added to a running session by /reload-plugins may never see session.start, and the app can attach
  // after it, so every prompt re-applies until the app has said it draws the look.
  on('prompt.submit', async ($, e, next) => {
    try {
      if (!isDrawn) await apply($)
    } catch {
      // Never cost the person their prompt.
    }
    return next(e)
  })
}
