# Bobi Labs theme

A Claude Code mod for the desktop app. It sets the Bobi Labs look for every session it is installed in.

## What it changes in Claude's interface

- **Colours:** the Bobi Labs palette. Dark: deep brown surfaces with bone text and a burnt orange accent. Light: warm
  paper surfaces with dark brown text. The app's own light or dark setting picks which one shows.
- **Type:** message text in the app's sans family at 17 points with roomy line height, and semibold headings. The
  brand's typeface, Familjen Grotesk, cannot be loaded into the app, so sans is the closest it allows.
- **Nothing else:** no background picture, no sounds, no buttons. It reads nothing and sends nothing.

The palette is built by `hooks/make-colors.js`, the design system's own helper, from a handful of brand colours, and it
checks every text and background pair for contrast. The colours live at the top of `hooks/register.ts`.

Contrast: message text, secondary and muted text, and the git status labels pass in both modes. On the warm surfaces
some interface chrome sits a little under the design system's own ratios: borders and switch tracks, the warning fill
in light mode, switch knobs, and the highlighted active comment in the code editor in dark mode. The app logs the full
list at session start.

## Install

This mod runs code through a hooks module, so it installs as a Claude Code plugin, not through `./ops.sh addons`.
In a terminal, from the project:

```
claude plugin marketplace add Bobi-Labs/mods
claude plugin install bobi-mod-theme@bobi-labs --scope project
```

Then `/reload-plugins` in any open session, or restart the app. Use `--scope user` instead to have it in every
project.

Security: the hooks module and its colour helper were read by the Bobi Labs security review and cleared with no
must-fix: it reads nothing and sends nothing.

## Turn it off

```
claude plugin disable bobi-mod-theme
```

Then `/reload-plugins` in any open session, or restart the app. The app's own theme comes back.

## Remove it

```
claude plugin uninstall bobi-mod-theme
```

Then `/reload-plugins`. It keeps no files in your project.
