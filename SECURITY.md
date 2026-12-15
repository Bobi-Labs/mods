# Security

## Review

Every mod's code is read in full by the Bobi Labs security review before it is released here, and again after any
change to that code. The review checks what each mod reads, sends and runs, and a release carries only code that
passed.

| Mod | Hooks code reviewed | Result |
|---|---|---|
| Prompt-Bobi | `plugins/prompt-bobi/hooks/` (`register.tsx`, `rules.ts`, `brand.ts`) | cleared, no changes needed |
| Usage band | `plugins/usage-band/hooks/register.tsx` | cleared, no changes needed; the gauge version cleared as written |
| Theme | `plugins/theme/hooks/register.ts`, `make-colors.js` | cleared, no changes needed |
| Chime | `plugins/chime/hooks/register.ts` | cleared after two changes: the Windows player's path is fixed, and only local files play; session claims cleared as written |

## What each mod can touch

- **Prompt-Bobi** reads the draft in the message box. When you press its button it sends that draft, and in a session
  with history the conversation the model already has, to the Claude model your session uses. That call runs with
  every tool denied. The result goes back into the message box for you to edit; nothing is sent for you.
- **Usage band** reads the usage figures Claude Code gives every plugin and keeps two numbers on your machine: the
  day's starting reading and your budget. It sends nothing.
- **Theme** sets colours and type in the desktop app. It reads nothing and sends nothing.
- **Chime** reads its own sound files and, only in a project where you ran `/chime own on`, that project's
  files in `.claude/chime/`: its two recordings, and a session's claim file and the pair it names, both names held to
  a fixed pattern so a claim cannot point outside that folder. On Windows it plays a sound by running
  `C:\Windows\System32\WindowsPowerShell\v1.0\powershell.exe` with a fixed script that plays one local WAV file and exits; a network or web path is refused. It sends nothing.

None of the mods changes permission settings, approves anything for you, or reaches the network on its own.

## Reporting a problem

Open a private report through this repository's **Security** tab ("Report a vulnerability"). Please do not open a
public issue for a security problem.
