# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
[Semantic Versioning](https://semver.org/).

## [Unreleased]

### Changed
- Release zips leave out the store and social-preview images (only shown
  on GitHub and steambrew.app); 1.0.1's zips included them by mistake
  (about 1.2 MB of images the theme never loads).

## [1.0.1] - 2026-12-03

Prepared for the Millennium theme store (steambrew.app).

### Changed
- **New nudge sound**, synthesized by `tools/build-sounds.py` like the
  other sounds (a short desk-toy rattle over a soft falling tone). The
  previous one was generated with ElevenLabs; its terms keep the output
  subject to ElevenLabs' own terms, so it could not be verified as freely
  redistributable under the project's licence. Every bundled sound is now
  original and CC0.
- Store listing: header and splash images (`assets/store/`) and listing
  description in `skin.json`.
- README: the music player is clearly optional (the theme is complete
  without the Media Bridge plugin, which stays on GitHub); a "How it's made"
  section discloses that the project is AI-assisted; links are absolute so
  they work on steambrew.app.
- Screenshots and other listing-only images are left out of GitHub's source
  archives (`export-ignore`), which is what Millennium downloads, so store
  installs and updates are smaller.
- GitHub Actions moved to v7 (Node.js 24).

## [1.0.0] - 2026-12-03

First public release. Everything below the 1.0.0 line was developed and
tested before the repository went public; those alpha versions were never
published.

### Highlights
- Three styles, switchable instantly from the paint button in the Friends
  list header: **Messenger 2026 Evolution** (default), **Messenger 2009** and
  **Messenger 7.5** (preview).
- Friends list: real Steam display pictures with presence frames, "What I'm
  Playing", compact collapsible group chats, profile card, contact and status
  menus, classic toolbar, sign-in / now-playing pop-ups.
- Conversations: "Name says (time):" messages, display-picture column,
  action bar, status bar, nudges, retro emoticons, sound pack; group chats and
  the Invite dialog in the theme's colours.
- Optional **Media Bridge** plugin (Windows): a Messenger-style player for
  Spotify and other media apps through Windows' own media sessions — no
  accounts, keys or internet — and "♫ What I'm listening to" under your name.

### Changed since 0.4.1-alpha
- README, screenshots (English UI, anonymised) and the Spotify demo were
  redone for the public release; logo and social preview image added.
- `tools/dev/anonymize.js` also replaces message bodies with neutral sample
  lines, so published screenshots never show a real conversation.
- SECURITY.md added; release workflow builds the packages from the tag.
- Evolution: a friend in a game shows just the game's name ("Valheim"),
  without the "Playing" prefix; the blue frame already says it.

## [0.4.1-alpha] - 2026-12-03

### Fixed
- Conversation tabs: a friend in a game got a second line ("Valheim") that
  Steam squeezes into the 22 px tab. Tabs now show the name only, centred;
  the game is in the conversation header.
- Profile card for a friend in a game: no more dark band behind "In game /
  <game>", and the name is no longer Steam's light in-game green
  (`.personaNameLabel`) on the light card.

## [0.4.0-alpha] - 2026-12-03

### Added
- **Style button**: a small paint button in the top-right corner of the
  Friends list header (where Messenger 2009 kept its scene button) opens a
  menu with Messenger 2009 / 2026 Evolution / 7.5. The choice applies
  **instantly in every open Steam window** — Friends list, conversations,
  menus, dialogs — without reloading Steam, and is saved as the theme's
  Style setting (the same one as Millennium ▸ Themes ▸ ▾ ▸ Configure).
- Your status menu (Online / Away / Invisible / Offline / Do Not Disturb /
  Edit profile name) in the theme: light, ✓ on the current status, muted
  descriptions, light checkbox.

### Changed
- **Messenger 2026 Evolution is the default style** for new installs
  (2009 and 7.5 stay one click away).
- Voice button in a conversation is greyed out when Steam can't start a
  voice chat (e.g. the friend is offline) and its tooltip gives Steam's
  reason; before, it looked clickable and did nothing.
- Nudge: redrawn icon, aligned with Steam's emoticon and attachment buttons.
- `npm run validate` checks that the style button only writes values that
  exist in the Style setting.

## [0.3.1-alpha] - 2026-12-03

### Changed
- Profile hover card (Steam's mini profile) is a light contact card in
  every style: presence colours on the picture and name line; Steam's
  animated avatar frame, badge and level ring kept; the dark profile
  background (video / image) hidden.
- Contact menu (⌄ on a contact) and its sub-menus: Windows 7 menu in 2009 /
  7.5, white and rounded in Evolution. Steam opens these as separate popup
  windows whose `<body>` carries `friendsui-container`; Steam's other menus
  are untouched.
- "Invite friends" dialog and other dialogs Steam opens from the friends UI
  (`ModalDialogBody`): light surface, Windows 7 title and buttons in 2009,
  rounded fields and an Aero-blue button in Evolution; scrollbars there are
  the theme's too.
- `npm run validate` accepts `body.friendsui-container` as a scope (menu and
  dialog windows) besides `html.friendsui-container`.
- `tools/dev/anonymize.js` also covers profile cards and dialog text, and
  rewrites nested text.

## [0.3.0-alpha] - 2026-12-03

Messenger 2026 Evolution refinement. The default Messenger 2009 style is
unchanged (pixel-compared), except for group-chat parts that showed Steam's
dark theme.

### Added
- Evolution: every contact's real Steam picture (online, away, in-game,
  offline) in a 38 px frame coloured by presence (green / amber / blue /
  grey, red Busy for yourself); offline pictures gently desaturated.
- Evolution: clicking the "Group chats" title collapses or expands the
  section (a click on Steam's own toggle; dragging the title still resizes).

### Changed
- Evolution typography: Segoe UI Variable (Text / Display / Small) with
  Segoe UI fallback; profile name 17 px semibold, contact names 13 px
  semibold, secondary 12 px, section headers 11.5 px uppercase; darker
  secondary text (≥ 5.6:1).
- Evolution: contact names render with ClearType again. Steam's no-op
  `rotateX(1deg)` transform on every row forced grey anti-aliasing.
- Evolution: 6–8 px radii, soft borders and shadows, refined hover and
  selection; compact group chats (36 px rows, never taller than the rooms,
  at most a quarter of short windows) with a clear collapse triangle.
- Evolution music card: shadowed artwork, darker title, soft round
  play/pause, 4 px progress with the time beside it; Spotify green only on
  the small ♫ glyph.
- Evolution conversations: name-first "**Name** says (time):", 14 px
  messages, rounded composer with a focus ring, Aero-blue Send button,
  presence rings on the display pictures.
- All styles: group conversations' header, member list, name filter,
  message hover pop-up (☺ / ⋮) and "jump to latest" pill now use the
  theme's colours instead of Steam's dark theme; the voice icon is centred.
- `tools/dev/anonymize.js` also anonymises group-chat headers.

### Fixed
- Evolution: group initials ("Di", "Th") were a blurred shadow only.
- Evolution: the collapsed music player showed its controls.

## [0.2.1-alpha] - 2026-12-03

### Fixed
- Music panel could stay hidden after a Steam restart. The endpoint file a
  helper leaves behind when Steam closes was trusted as long as its process id
  was alive; if Windows had given that id to another program, no new helper
  was started. The plugin now also checks that the process is
  `slm-media-helper.exe`, deletes a stale file and starts a fresh helper
  (reproduced and verified in the real client, see TESTING.md M23–M27).
- `package.json` version (was still 0.1.0-alpha) and outdated install notes
  (archive name, settings table, endpoint-file lifetime).

### Changed
- `npm run validate` also checks that `package.json` and the helper carry the
  release version, and that the Lua backend checks the image name before
  trusting a process id.

## [0.2.0-alpha] - 2026-12-02

Music integration and the "Messenger 2026 Evolution" style.

### Added
- **Media Bridge plugin** (`plugin/`, optional, Windows): reads Windows'
  Global System Media Transport Controls, so Spotify and any other app that
  publishes a Windows media session show up without accounts, API keys or
  internet access.
  - `helper/`: ~50 KB C# helper built with the compiler that ships with
    Windows (.NET Framework 4.8); event-driven GSMTC provider, bounded artwork
    cache, capability-aware commands; loopback WebSocket with per-run token
    and Origin check; exits with Steam.
  - Lua backend that starts/stops the helper hidden; hand-written frontend
    that relays state to the theme over its BroadcastChannel.
- **Music player** in the Friends list: album art, title, artist/album,
  previous / play-pause / next, elapsed time, progress with click-to-seek,
  source app, collapse.
- **"♫ What I'm listening to"** under your name, local only, three formats.
- **Messenger 2026 Evolution** style (palette #EAF3FA / #B5D4ED / #16354E /
  #63788A / #375D78 / #258139; Spotify green only on the ♫ glyph).
- Music settings: player scope (Evolution only / every style / off), status
  line, hide while paused, artwork, controls, progress, hide when idle,
  preferred source, display format.
- Provider-neutral media model with unit tests; `docs/MEDIA.md` (architecture
  diagram, IPC boundary, privacy, sources, friend-music investigation).
- Release archive now contains `themes/` and `plugins/` (plus a theme-only
  archive); CI builds the helper on Windows.
- Dev tools: `tools/dev/record.mjs` (real-window screencast), trusted-click
  and focus-emulation helpers in `tools/dev/cdp.mjs`.

### Changed
- Install/uninstall scripts handle the plugin and the helper's endpoint file.

### Not implemented (by design)
- Friends' music status: Steam has no legitimate, opt-in channel for it.

## [0.1.0-alpha] - 2026-12-02

First public preview.

### Added
- Millennium theme (`skin.json`) scoped to Steam's Friends & Chat windows only.
- Messenger 2009 style: Aero caption strip and caption buttons, sky "scene"
  header, presence-coloured glossy display-picture frames, Windows 7 hover,
  selection and scrollbars, group headers with tree triangles.
- "What I'm Playing": current game under each contact with a gamepad glyph.
- Presence selector "(Available) ▾" built on Steam's own status button;
  Do Not Disturb shown as Busy.
- Restyled search field, add-contact button, group chats section and a
  classic bottom toolbar (Add a contact, New group chat, mute sounds).
- Conversation window: contact header with action bar, display-picture
  column, "Name says (time):" messages, formatting toolbar, Send button,
  status bar with last-message time and typing notice, caption-style tabs.
- Nostalgia modules, each switchable in Millennium's theme settings:
  original synthesized sound pack, classic sign-in / now-playing pop-ups,
  local Nudge with cooldown and reduced-motion fallback, display-only
  emoticon substitution (18 original emoticons).
- Messenger 7.5 style (preview) and compact contact list.
- English and Turkish strings, English fallback for other languages.
- Compatibility layer (`scripts/core/compat.js`), unit tests, static
  validator, deterministic release packaging and GitHub Actions workflows.
- Install / uninstall scripts and rollback documentation.

### Known issues
- See [docs/LIMITATIONS.md](docs/LIMITATIONS.md) and the test report in
  [docs/TESTING.md](docs/TESTING.md).

[1.0.1]: https://github.com/skursatToklucu/steam-live-messenger/releases/tag/v1.0.1
[1.0.0]: https://github.com/skursatToklucu/steam-live-messenger/releases/tag/v1.0.0
