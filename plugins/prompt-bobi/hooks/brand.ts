// Bobi Labs brand for the Prompt-Bobi strip: the shared block (never edit it here), then this mod's own glow.

// --- Bobi Labs brand: begin (the shared copy lives in bobi-mods/brand/brand.ts; change it there, then copy) ---
// Canonical values from the Bobi Labs kit (bobilabs repo docs/brand/README.md, sent by the Bobi Labs box
// 2026-11-27). Never redraw the mark: every version is generated from one geometry in the bobilabs repo.

/** The dark palette: ground, text and the rare accent (the mark's leaf). */
export const BRAND = {
  accent: '#c46a3c',
  ground: '#2b1610',
  text: '#e9d6bf',
} as const

/** The light palette, for a surface known to be light. */
export const BRAND_LIGHT = {
  accent: '#a8532c',
  ground: '#e9d6bf',
  text: '#2b1610',
} as const

/** The mark for a dark ground ("A2. Bold", drawn to hold at 16 px). */
export const MARK_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">' +
  '<path d="M30 60V36" fill="none" stroke="#e9d6bf" stroke-width="8" stroke-linecap="round"/>' +
  '<path d="M30 38C30 21 20 9 5 8C5 24 14 37 30 38Z" fill="#c46a3c"/>' +
  '<path d="M30 46H48V22" fill="none" stroke="#e9d6bf" stroke-width="7" stroke-linejoin="miter"/>' +
  '<circle cx="48" cy="14" r="8.5" fill="#96d28c"/>' +
  '</svg>'

/** The mark for a light ground. */
export const MARK_LIGHT_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">' +
  '<path d="M30 60V36" fill="none" stroke="#2b1610" stroke-width="8" stroke-linecap="round"/>' +
  '<path d="M30 38C30 21 20 9 5 8C5 24 14 37 30 38Z" fill="#a8532c"/>' +
  '<path d="M30 46H48V22" fill="none" stroke="#2b1610" stroke-width="7" stroke-linejoin="miter"/>' +
  '<circle cx="48" cy="14" r="8.5" fill="#38844a"/>' +
  '</svg>'
// --- Bobi Labs brand: end ---

// The glow inside the Prompt-Bobi button: a small warm sun that breathes slowly (a 3.2 s swell, then back), so
// nothing flashes. With reduced motion it rests at full brightness, a finished picture. Pure vector, ids with a
// hyphen (the app strips ids that match names built into a web page).
export const GLOW_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" width="16" height="16">' +
  '<style>' +
  '.b-halo{transform-origin:10px 10px;animation:b-breathe 3.2s ease-in-out infinite alternate}' +
  '@keyframes b-breathe{from{opacity:0.45;transform:scale(0.8)}to{opacity:1;transform:scale(1.05)}}' +
  '@media (prefers-reduced-motion: reduce){.b-halo{animation:none;opacity:1}}' +
  '</style>' +
  '<defs><radialGradient id="b-glow"><stop offset="0" stop-color="#e8975e" stop-opacity="0.95"/>' +
  '<stop offset="0.55" stop-color="#c46a3c" stop-opacity="0.45"/>' +
  '<stop offset="1" stop-color="#c46a3c" stop-opacity="0"/></radialGradient></defs>' +
  '<circle class="b-halo" cx="10" cy="10" r="10" fill="url(#b-glow)"/>' +
  '<circle cx="10" cy="10" r="4" fill="#f0a066"/>' +
  '</svg>'
