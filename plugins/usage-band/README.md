# Usage band

A Claude Code mod. It adds one status line under the prompt box:

```
my-app · today 6.2% of 14.3%, room to push · week 42%, resets Mon 09:00
```

## What it changes in Claude's interface

- **The project's name**, from the folder the session runs in, so several sessions side by side are easy to tell apart.
- **Today's share of your weekly usage limit** against a daily budget. The first reading each day, from any session,
  marks where the day started. The budget defaults to an even spread across the week (14.3% a day). Set your own
  with `/usage-budget 15`; `/usage-budget` alone shows it.
- **A plain call:** "room to push" under three quarters of the budget, "near budget" up to it, "over budget, hold"
  past it.
- **The week so far** and when the weekly window resets.

It reads only the usage figures Claude Code already reports after each reply, on a Claude subscription. Without a
subscription the line shows the project name and says so. It keeps two small values (the day's starting reading and
your budget) in the mod's own storage on this machine. It makes no network calls and needs no outside service.

The line shows the project's folder name on screen, so it also appears in any screenshot of the window.

Limits: the day starts at the first reply of the day, so use before that is not counted as today's. If the weekly
window resets mid-day, today counts again from the reset.

## Install

This mod runs code through a hooks module, so it installs as a Claude Code plugin, not through `./ops.sh addons`.
In a terminal, from the project:

```
claude plugin marketplace add Bobi-Labs/mods
claude plugin install bobi-mod-usage-band@bobi-labs --scope project
```

Then `/reload-plugins` in any open session. Use `--scope user` instead to have it in every project.

Security: the hooks module was read by the Bobi Labs security review and cleared with no must-fix: it sends nothing
anywhere.

## Turn it off

```
claude plugin disable bobi-mod-usage-band
```

Then `/reload-plugins` in any open session. The status line goes away.

## Remove it

```
claude plugin uninstall bobi-mod-usage-band
```

Then `/reload-plugins`. It keeps no files in your project.
