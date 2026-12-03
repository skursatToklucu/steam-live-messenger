# Contributing

Thanks for helping keep 2009 alive on Steam.

## Ground rules
- **Original assets only.** No Microsoft artwork, sounds, emoticons, logos or
  binaries, not even "just for testing". New artwork must be your own work and
  released under CC0 (see THIRD_PARTY_NOTICES.md).
- **No network access, telemetry or data collection.** `npm run validate`
  fails on remote imports or network calls.
- **Never change what is sent.** Features may change how things *look*;
  messages, presence and files must go through Steam untouched. No hidden
  control messages.
- **Steam selectors go in one place.** JavaScript selectors belong in
  `scripts/core/compat.js`; document new CSS dependencies in
  `docs/COMPATIBILITY.md`. Never rely on hashed class names or localised text.
- **Scope every rule** to `html.friendsui-container` (menu and dialog windows:
  `body.friendsui-container`) or the theme's own `.slm-*` elements. The
  validator enforces it.
- **No polling.** Use `observe()` from `scripts/core/runtime.js`.
- **`main` ships to users.** Millennium installs and updates the theme
  straight from the default branch, so every commit on `main` reaches
  everyone who installed it from steambrew.app. Work on a branch; `main` must
  always pass the checks below.
- **AI-assisted contributions are welcome, disclosed.** Say in the pull
  request which parts were written with AI help, and test the change on the
  real client like any other. The project itself is AI-assisted (see the
  README).

## Setup
```powershell
git clone https://github.com/<you>/steam-live-messenger.git
cd steam-live-messenger
powershell -ExecutionPolicy Bypass -File tools\install.ps1 -Link
```
Start Steam with `-dev`, select the theme in Millennium → Themes, then iterate
with `node tools/dev/cdp.mjs reload "<friends window title>"`.
With a linked (`-Link`) install, don't also install the theme from the
Millennium store on that machine: the store installer replaces the theme folder.

## Before a pull request
```powershell
npm run validate
npm test
```
Include before/after screenshots of the real client for visual changes, with
friend names, pictures and message text replaced (`tools/dev/anonymize.js`
does this in the page before you capture). Never post a real conversation.

## Reporting a broken Steam update
Use the "Steam update broke something" issue template and include the Steam
build (Help → About), Millennium version and, if you can, the output of
`node tools/dev/cdp.mjs console "<window title>"`.
