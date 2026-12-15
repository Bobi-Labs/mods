# Usage band

A Claude Code mod. It adds a small gauge to the right of the rows above the message box, beside Prompt-Bobi or any
other mod's row:

```
[=====   ] Today 6.2% of 13.3% · week 42% · under budget · resets Sat 20 Dec, 06:00
```

## What it changes in Claude's interface

- **A meter** for today's share of your weekly usage limit against a daily budget: green under three quarters of the
  budget, amber up to it, red past it. The first reading each day, from any session, marks where the day started.
- **Your own daily budget.** It defaults to an even spread across the week (14.3% a day). Many people set it lower
  to keep a reserve for the end of the week: `/usage-budget 13.3` sets it in every project; `/usage-budget` alone
  shows it.
- **The words:** today against the budget, the week so far, under, near or over budget, and when the weekly window
  resets. In a narrow window the reset goes first, then the week.

It takes no row of its own: it sits in the space beside the rows already there, so it costs no height. It steps
aside while Claude asks you a question in that band, and hides when you collapse the band.

It reads only the usage figures Claude Code already reports after each reply, on a Claude subscription. Without a
subscription the gauge says usage shows after the first reply. It keeps two small values (the day's starting
reading and your budget) in the mod's own storage on this machine. It makes no network calls and needs no outside
service.

Limits: the day starts at the first reply of the day, so use before that is not counted as today's. If the weekly
window resets mid-day, today counts again from the reset.
## Install

This mod is a Claude Code plugin.
In a terminal, from the project:

```
claude plugin marketplace add Bobi-Labs/mods
claude plugin install bobi-mod-usage-band@bobi-labs --scope project
```

Then `/reload-plugins` in any open session. Use `--scope user` instead to have it in every project.

Security: the hooks module was read by the Bobi Labs security review and cleared with no must-fix, the status line
version first and this gauge version after it. It sends nothing anywhere.

## Turn it off

```
claude plugin disable bobi-mod-usage-band
```

Then `/reload-plugins` in any open session. The gauge goes away.

## Remove it

```
claude plugin uninstall bobi-mod-usage-band
```

Then `/reload-plugins`. It keeps no files in your project.
