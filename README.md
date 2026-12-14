<p align="center">
  <img src="docs/images/header.png" width="1280" alt="Bobi Mods by Bobi Labs: mods for Claude Code, Prompt-Bobi, usage band, theme and Chime">
</p>

<p align="center">Small, reviewed changes to Claude Code's own interface: a prompt rewriter, a usage band, a theme and a sound per project.</p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/licence-MIT-c46a3c" alt="Licence: MIT"></a>
  <img src="https://img.shields.io/badge/status-early-c46a3c" alt="Status: early">
  <a href="https://code.claude.com/docs/en/plugins/overview"><img src="https://img.shields.io/badge/Claude%20Code-plugins-c46a3c" alt="Claude Code plugins"></a>
  <a href="SECURITY.md"><img src="https://img.shields.io/badge/security-reviewed-c46a3c" alt="Security reviewed"></a>
</p>

## The mods

The pictures below are illustrations drawn in the theme's own colours, close to what each mod shows. Screenshots
will replace them.

### Prompt-Bobi

A button above the message box. Type a rough draft, press it, and it comes back as a clear prompt: the goal first,
then only the context and requirements the ask needs, in your own words. When only you can answer something, it asks
first. **Restore my draft** puts your text back. Code and detail: [plugins/prompt-bobi](plugins/prompt-bobi).

<img src="docs/images/prompt-bobi.png" width="900" alt="Illustration: the Prompt-Bobi button above the Claude Code message box, with a rough draft rewritten into a structured prompt">

### Usage band

A status line under the prompt: the project's name, how much of the weekly usage limit today has used against a daily
budget you set, and the week so far. `/usage-budget 15` sets the budget. Code and detail:
[plugins/usage-band](plugins/usage-band).

<img src="docs/images/usage-band.png" width="900" alt="Illustration: the usage band status line showing the project name, today's share of the weekly limit against the daily budget, and the week so far">

### Theme

The Bobi Labs palette for the Claude desktop app, warm brown and bone, in dark and light. Message text passes contrast
checks in both modes ([the test](plugins/theme/tests/theme.test.ts)). Code and detail: [plugins/theme](plugins/theme).

<img src="docs/images/theme-dark.png" width="900" alt="Illustration: a Claude Code session with the Bobi Labs theme in dark mode">

<img src="docs/images/theme-light.png" width="900" alt="Illustration: the same session with the Bobi Labs theme in light mode">

### Chime

A short sound per project when Claude finishes or needs you, so ten sessions finishing at once stop sounding alike.
Each project folder gets one of eight three-note motifs: falling when Claude has finished, rising and played twice when
it needs you. `/chime` plays them; `/chime 1` to `/chime 8` picks another. A project can use your own recordings
instead. Code and detail: [plugins/chime](plugins/chime).

## Install

From your project, in a terminal:

```
claude plugin marketplace add Bobi-Labs/mods
claude plugin install bobi-mod-prompt-bobi@bobi-labs --scope project
claude plugin install bobi-mod-usage-band@bobi-labs --scope project
claude plugin install bobi-mod-theme@bobi-labs --scope project
claude plugin install bobi-mod-chime@bobi-labs --scope project
```

Install only the ones you want, then run `/reload-plugins` in any open session. Use `--scope user` instead to have a
mod in every project. Turn one off with `claude plugin disable <name>`, or remove it with
`claude plugin uninstall <name>`.

Each mod's own README, under [plugins/](plugins), says exactly what it changes and how to remove it.

## What they can touch

| Mod | Reads | Sends | Runs |
|---|---|---|---|
| Prompt-Bobi | the draft in the message box | the draft to your session's own Claude model, only when you press the button | nothing: its model call has every tool denied |
| Usage band | the usage figures Claude Code reports to every plugin | nothing | nothing |
| Theme | nothing | nothing | nothing |
| Chime | its own sounds; a project's own two recordings only after `/chime own on` there | nothing | on Windows only, Windows PowerShell playing one local WAV file |

None of them changes permissions or sends a message for you. Each mod's code was read in full by our security review
before release; [SECURITY.md](SECURITY.md) has the detail and how to report a problem.

## Licence

MIT. See [LICENSE](LICENSE).

<p align="center">Built by <a href="https://bobilabs.dev">Bobi Labs</a></p>
