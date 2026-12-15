# Usage band

A Claude Code mod. It adds a small gauge to the right of the rows above the message box, beside Prompt-Bobi or any
other mod's row:

```
[=====   ] Day 4 · week 20% of 53.2% · 33.2% under budget · resets Sat 19 Dec, 06:00
```

## What it changes in Claude's interface

- **Your pace for the week.** Set a daily budget, a share of the weekly usage limit. By the end of day 4 of the
  weekly window the week may have used four days of budget; the gauge compares the week's real use with that. A light
  day is banked for later in the week, and a heavy one shows as over.
- **Your own daily budget.** It defaults to an even spread across the week (14.3% a day). Many people set it lower
  to keep a reserve for the end of the week: `/usage-budget 13.3` sets it in every project; `/usage-budget` alone
  shows it.
- **A meter** of the week's use against what it may have used by now: green with room, amber with less than a
  quarter of a day's budget left, red past it.
- **The words:** the day of the weekly window, the week against its allowance, how far under or over budget, and when
  the window resets. Days turn at the reset hour, not at midnight. In a narrow window the reset goes first, then the
  day.
It takes no row of its own: it sits in the space beside the rows already there, so it costs no height. It steps
aside while Claude asks you a question in that band, and hides when you collapse the band.

It reads only the usage figures Claude Code already reports after each reply, on a Claude subscription. Without a
subscription the gauge says usage shows after the first reply. It keeps one value, your budget, in the mod's own
storage on this machine. It makes no network calls and needs no outside service.

Limits: with no reset time from Claude Code, the gauge shows the week's use alone.

## Install

This mod is a Claude Code plugin.
In a terminal, from the project:

```
claude plugin marketplace add Bobi-Labs/mods
claude plugin install bobi-mod-usage-band@bobi-labs --scope project
```

Then `/reload-plugins` in any open session. Use `--scope user` instead to have it in every project.

Security: the hooks module was read by the Bobi Labs security review and cleared with no must-fix, the status line
version first and the gauge and its pace version after it. It sends nothing anywhere.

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
