# Bobi Labs mods for Claude Code

Three mods: changes to Claude Code's own interface. Each one is a Claude Code plugin with its own README.

| Mod | What it does |
|---|---|
| [Prompt-Bobi](plugins/prompt-bobi) | A button above the message box that rewrites a rough draft into a clear prompt, and asks first when only you know the answer. |
| [Usage band](plugins/usage-band) | A status line: the project's name, today's share of the weekly usage limit against a daily budget, and the week so far. |
| [Theme](plugins/theme) | The Bobi Labs palette for the desktop app, dark and light. |

## Install

In a terminal, from your project:

```
claude plugin marketplace add Bobi-Labs/mods
claude plugin install bobi-mod-prompt-bobi@bobi-labs --scope project
claude plugin install bobi-mod-usage-band@bobi-labs --scope project
claude plugin install bobi-mod-theme@bobi-labs --scope project
```

Install only the ones you want. Then run `/reload-plugins` in any open session. Use `--scope user` instead to have a
mod in every project.

Turn one off with `claude plugin disable <name>`, remove it with `claude plugin uninstall <name>`.

## What they touch

None of them sends anything anywhere, except Prompt-Bobi's model call, which runs only when you press its button and
never sends your message for you. None of them changes permissions. Each README says exactly what it reads and shows.

## Licence

MIT. See [LICENSE](LICENSE).