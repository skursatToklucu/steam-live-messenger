# Security policy

## Supported versions

Only the latest release receives fixes.

| Version | Supported |
| --- | --- |
| 1.0.x | ✅ |
| < 1.0 | ❌ (never published) |

## Reporting a vulnerability

Please **do not open a public issue** for security problems.

Use GitHub's private reporting instead: **Security → Report a vulnerability**
on this repository. Include the Steam build (Steam → Help → About Steam),
the Millennium version, the theme version and the steps to reproduce.

You can expect a first reply within a week. Fixes ship as a new release and
the advisory is published once users can update.

## What this project does and doesn't do

Useful context when you assess a report:

- **The theme** (CSS + JavaScript inside Steam's Friends/Chat windows) makes
  no network requests, sends nothing to anyone and stores only two local
  preferences (mute sounds, music player collapsed). It never changes what
  Steam sends: messages, presence and files go through Steam untouched.
- **The Media Bridge plugin** (optional, Windows) starts one helper,
  `slm-media-helper.exe`, built from [`helper/src`](helper/src) with the C#
  compiler that ships with Windows. It:
  - listens on **127.0.0.1 only**, on a random port;
  - requires a per-run 256-bit token (constant-time comparison) and the
    Origin of Steam's UI (`https://steamloopback.host`);
  - accepts at most 4 clients and 4 KiB messages, and only the commands
    play / pause / toggle / next / previous / seek;
  - treats all media metadata as untrusted text;
  - runs as your Windows user, needs no admin rights, installs no service and
    exits with Steam.
  The port and token are written to
  `%LOCALAPPDATA%\SteamLiveMessenger\media-endpoint.json`. Any program
  already running as your Windows user could read that file, just as it could
  read your other files; this is the same trust level as every desktop app.
- Nothing touches Steam's binaries, game processes or anti-cheat.

Details: [docs/MEDIA.md](docs/MEDIA.md) (IPC boundary) and
[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Out of scope

- Millennium itself (report to the Millennium project).
- Steam client behaviour.
- Attacks that require code already running as your Windows user.
