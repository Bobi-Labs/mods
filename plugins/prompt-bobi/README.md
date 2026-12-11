# Prompt-Bobi

A Claude Code mod. It adds a **Prompt-Bobi** button in the band directly above the prompt box.

## What it changes in Claude's interface

1. Type a rough prompt and press **Prompt-Bobi**. It rewrites the draft in place: the goal first, then only the
   context, requirements, constraints and assumptions the ask needs. Every idea, name, link and path in the draft
   survives, your own wording for what matters is kept, and no facts are added.
2. When only you can answer something (the draft stops mid-sentence, two readings mean different work), it asks up to
   three questions in the band. Answer on the numbered lines and press Enter or **Finish prompt**, or **Skip
   questions**.
3. Open points Claude can settle by looking in the project go into the prompt as "Check with me before you start".
4. **Restore my draft** puts back your own text from before the first rewrite.
5. Each session keeps its own state, so several sessions side by side never mix drafts.

A rewrite takes about 10 to 20 seconds. In a session with history it uses that history to resolve "that bug" or "same
as before"; in a fresh session it uses a plain completion. It makes no network calls of its own and needs no outside
service.

What it sends, and when: only when you press the button, it sends your draft to the same Claude model your session
already uses. In a session with history that request also carries the session's conversation, which the model already
has. The rewrite call runs with every tool denied, so a draft can never make it run anything. The result lands in the
prompt box for you to read and edit; it is never sent for you.

The rewriting rules are plain text in `hooks/rules.ts`.

## Install

This mod runs code through a hooks module, so it installs as a Claude Code plugin, not through `./ops.sh addons`.
In a terminal, from the project:

```
claude plugin marketplace add Bobi-Labs/mods
claude plugin install bobi-mod-prompt-bobi@bobi-labs --scope project
```

Then `/reload-plugins` in any open session. Use `--scope user` instead to have it in every project.

Security: the hooks module was read by the Bobi Labs security review and cleared with no must-fix: nothing is sent
anywhere beyond the model call you start with the button.

## Turn it off

In Claude Code, run `/plugin`, find `bobi-mod-prompt-bobi` and disable it, or:

```
claude plugin disable bobi-mod-prompt-bobi
```

Then `/reload-plugins` in any open session. The button goes away; nothing else changes.

## Remove it

```
claude plugin uninstall bobi-mod-prompt-bobi
```

Then `/reload-plugins`. The mod keeps no files in your project, so nothing is left behind.
