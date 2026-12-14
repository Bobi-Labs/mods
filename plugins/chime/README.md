# Chime

A sound per project for the two moments that matter, so several Claude sessions running at once stop sounding
alike:

- **Finished:** three notes falling, when Claude has finished and nothing is left running.
- **Needs you:** the same three notes rising, played twice, when a permission prompt or a question is waiting.

Each project gets one of eight motifs, picked from its folder name, so the same project always sounds the same. All
eight use one pentatonic scale, so no two clash. If two sessions ring within a second and a half of each other, the
second waits its turn instead of playing over the first.

The sounds play in the Claude desktop app. A terminal session on Windows or Linux has no player, so it stays silent.

## Commands

| Command | What it does |
|---|---|
| `/chime` | Plays this project's two sounds and says which motif it has. |
| `/chime 1` to `/chime 8` | Picks a different motif for this project. |
| `/chime off`, `/chime on` | Mutes or unmutes this project. |
| `/chime quiet`, `/chime loud` | Mutes or unmutes every project, both sounds. |
| `/chime own on`, `/chime own off` | Plays this project's own recordings, or goes back to its motif. |

## Use your own sounds

Put two files in the project, then run `/chime own on` in it, and they play instead of the motif:

```
.claude/chime/done.wav   (finished)
.claude/chime/ask.wav    (needs you)
```

Either one alone works; the other moment keeps its motif. Each must be a WAV file of at most 1 MiB, which is about 20
seconds of mono speech.

- **A spoken line in your own voice,** such as "Site, finished" or "Shop needs you": make it with
  [Voicebox](https://github.com/jamiepine/voicebox), a local app that speaks any script in a voice made from a short
  sample of yours.
- **A plain recording:** use the Sound Recorder app that comes with Windows 11, or any recorder.

Then convert the file to the format the app plays, with [FFmpeg](https://ffmpeg.org):

```
ffmpeg -i recording.m4a -ac 1 -ar 22050 -c:a pcm_s16le -t 20 done.wav
```

Run `/chime own on` only in projects you trust, since it plays files the project itself carries. Own recordings stay off until you turn them on in that project, so a repo you clone that happens to carry these files never plays them unasked. A project on a network share never plays its own files, though a link inside the project that points to one is your own setup to avoid. A file that is missing, too large, or not a plain PCM WAV is ignored and the motif plays.

### Two sessions in one folder

When two kinds of work run in the same folder, each session can claim its own pair. Put the pairs in
`.claude/chime/boxes/<name>/done.wav` and `ask.wav`, where the name is lower-case letters, digits and hyphens, up to
32 characters. Then have the session write that name to a file named after its session id, from the project folder:

```
mkdir -p .claude/chime/sessions && printf review > ".claude/chime/sessions/$CLAUDE_CODE_SESSION_ID"
```

On Windows PowerShell:

```
New-Item -ItemType Directory -Force .claude\chime\sessions | Out-Null; [IO.File]::WriteAllText("$PWD\.claude\chime\sessions\$env:CLAUDE_CODE_SESSION_ID", 'review')
```

A new session has a new id, so it claims again. A session with no claim, or a claim whose pair is missing, plays the
folder's own pair. Keep `.claude/chime/` out of git.

## Turn off the old bell

If your project already plays a sound when Claude finishes, you will hear both. Two places to check:

- A `Stop` hook in the project's `.claude/settings.json` that plays a sound (some templates ship one, for example
  `.claude/hooks/notify-done.sh`). Remove that entry.
- Windows' own notification sound for the Claude app: Settings, then System, then Notifications, then Claude, then
  turn off "Play a sound". The notification banners stay.

## Install

In a terminal, from your project:

```
claude plugin marketplace add Bobi-Labs/mods
claude plugin install bobi-mod-chime@bobi-labs --scope project
```

Then `/reload-plugins` in any open session. Use `--scope user` instead to have it in every project.

## What it touches

It reads only its own sound files and, in a project where you ran `/chime own on`, the files in `.claude/chime/`: the two recordings, the session's claim and its pair. It keeps its settings (motif,
muted, quiet) in the mod's own store on your machine. It sends nothing anywhere and changes no permissions.

On Windows the Claude app doesn't play a mod's sound, so Chime plays it through Windows' own player: it runs
`C:\Windows\System32\WindowsPowerShell\v1.0\powershell.exe` with a fixed one-line script that plays one local WAV file
and exits. That is the only program it runs.

## Turn it off or remove it

```
claude plugin disable bobi-mod-chime
claude plugin uninstall bobi-mod-chime
```

## Licence

MIT. The sound files were generated in code for this mod and carry the same licence.
