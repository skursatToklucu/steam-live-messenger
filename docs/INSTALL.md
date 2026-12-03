# Install, disable, uninstall and roll back

## 1. Requirements

| | |
| --- | --- |
| Steam | Windows desktop client. Tested on build 1794536281 (Nov 2026). |
| Millennium | 3.x. Tested on 3.6.3. |
| For development | Node.js 20+ and Python 3.10+ (standard libraries only) |

## 2. Install Millennium (official procedure)

This project never installs Millennium for you.

- **Windows**: run the signed, open-source installer from the Millennium docs:
  <https://docs.steambrew.app/users/getting-started/installation>
  (`MillenniumInstaller-Windows.exe` from `SteamClientHomebrew/Installer`).
- **Linux**: follow the same page (AUR package, Nix flake or `install.sh`).

What the Windows installer adds to the Steam folder (verified for 3.6.3):

```
<Steam>\wsock32.dll
<Steam>\millennium\lib\millennium.dll
<Steam>\millennium\lib\millennium.hhx64.dll
<Steam>\millennium\bin\millennium.luavm64.exe
<Steam>\millennium\bin\millennium.crashhandler64.exe
```

On first start Millennium creates `millennium\config`, `millennium\themes`
and `millennium\plugins`.

## 3. Install the theme

### Release archive (users)
1. Download `steam-live-messenger-v1.0.1.zip` (and check it against the
   `.sha256` file next to it). Without the music plugin: the
   `…-theme-only.zip` next to it.
2. Extract it into `<Steam>\millennium\` so that
   `<Steam>\millennium\themes\steam-live-messenger\skin.json` exists (the full
   archive also creates `<Steam>\millennium\plugins\steam-live-messenger-media`).

### From a clone
```powershell
powershell -ExecutionPolicy Bypass -File tools\install.ps1
```
It finds Steam in the registry, refuses to run if Millennium is missing,
and refuses to overwrite an existing `steam-live-messenger` folder unless you
pass `-Force`. No other theme or setting is touched.

### Local development (live editing)
```powershell
powershell -ExecutionPolicy Bypass -File tools\install.ps1 -Link
```
This creates a directory junction from `millennium\themes\steam-live-messenger`
to your checkout. Start Steam in developer mode to get DevTools on
`http://127.0.0.1:8080`:

```powershell
& "$((Get-ItemProperty 'HKCU:\Software\Valve\Steam').SteamPath)\steam.exe" -dev
```

Developer helpers (only work while Steam runs with `-dev`):

```powershell
node tools/dev/cdp.mjs list                        # windows
node tools/dev/cdp.mjs reload "Friends|Arkada"     # re-load CSS without restarting Steam
node tools/dev/cdp.mjs shot "Friends" out.png      # real screenshot of a window
node tools/dev/cdp.mjs console "Friends"           # buffered errors / [SLM] logs
node tools/dev/cdp.mjs perf "Friends" 20           # idle script/layout cost
```

Window titles are localised (e.g. "Friends List" / "Arkadaş Listesi"), so
pick a regex that matches your language. JavaScript changes need a Steam UI
reload (Millennium → Themes → reload, or restart Steam).

### Media Bridge plugin (music, optional, Windows)
The release archive also contains `plugins\steam-live-messenger-media`.
Extract the archive into `<Steam>\millennium\` and both folders land in the
right place. From a clone, `tools\install.ps1` installs it too (add
`-NoMediaBridge` to skip it); if `plugin\bin\slm-media-helper.exe` is
missing it is built first with `helper\build.ps1` (in-box compiler, no
downloads).

Enable it in Steam → **Millennium** → **Plugins** → *Steam Live Messenger:
Media Bridge*. The player appears in the **Messenger 2026 Evolution** style,
or in every style with **Music → Music player → Every style**.

What it adds while enabled: one hidden process `slm-media-helper.exe`
(~50 MB RAM, ~0 CPU when idle) started by Millennium's plugin process, and
`%LOCALAPPDATA%\SteamLiveMessenger\media-endpoint.json` (port + token).
The helper stops when the plugin is disabled or Steam exits. The file is
deleted when the plugin is disabled; after Steam exits it can stay until the
next start, when the plugin replaces it.

## 4. Activate

Steam → **Millennium** → **Themes** → select **Steam Live Messenger**. Millennium
offers to reload Steam's UI; accept.

Settings: **Steam** menu → **Millennium** → **Themes** → the **▾** button next to **Disable** on the Steam Live Messenger row → **Configure**:

| Setting | Values | Default |
| --- | --- | --- |
| Style | Messenger 2026 Evolution · Messenger 2009 · Messenger 7.5 (preview) — also the paint button in the Friends list header (instant) | Messenger 2026 Evolution |
| Compact contact list | on / off | off |
| Reduced motion | Follow Windows · Always reduce | Follow Windows |
| Sound pack | on / off | on |
| Classic notifications | on / off | on |
| Nudge | on / off | on |
| Emoticons | on / off | on |
| Music → Music player | Evolution style only · Every style · Off | Evolution style only |
| Music → Show what I'm listening to | on / off | on |
| Music → Hide music while paused | on / off | off |
| Music → Album artwork · Playback controls · Playback progress | on / off each | on |
| Music → Hide player when nothing plays | on / off | on |
| Music → Preferred media source | Automatic · Spotify · Media Player · Web browser · Apple Music · VLC | Automatic |
| Music → Music status format | Artist — Track · Track — Artist · Artist — Track (Album) | Artist — Track |

Settings are stored by Millennium in `<Steam>\millennium\config\config.json`
under `themes.conditions["steam-live-messenger"]`. The theme itself stores
only the optional toolbar mute toggle (`localStorage['slm.muted']`).

## 5. Disable (keep installed)

Millennium → Themes → select **Default**. Millennium reloads Steam's UI; the
theme's CSS and JavaScript are no longer injected anywhere and Steam looks and
behaves exactly as before (verified: zero theme files present in the Friends
window after switching to Default).

### Disable only the music
Millennium → Plugins → turn off *Steam Live Messenger: Media Bridge*. The
helper stops, its endpoint file is deleted, and the theme keeps working
exactly as without music (verified). Or keep the plugin and set
**Music → Music player → Off**.

## 6. Uninstall the theme

1. Disable it as above (recommended, so the change is immediate).
2. Delete `<Steam>\millennium\themes\steam-live-messenger`, or run:
   ```powershell
   powershell -ExecutionPolicy Bypass -File tools\uninstall.ps1
   ```
   The script removes only that folder (a dev junction is unlinked; its target
   is never deleted).

If you delete the folder while the theme is still active, Millennium can no
longer load it and falls back to Steam's default look on the next start.

## 7. Roll back completely (remove Millennium too)

Run the official Millennium installer again and choose **Uninstall**
(<https://docs.steambrew.app/users/parting-ways/uninstall>). It removes the
files listed in section 2. Steam itself is not modified by this theme, so after
that your Steam installation is back to stock.

## 8. Troubleshooting

| Symptom | Fix |
| --- | --- |
| Friends list still looks stock | Check Millennium → Themes shows the theme as active; reload Steam's UI. |
| Looks right but no toolbar / pop-ups / nudge | Millennium → Settings → make sure JavaScript injection is allowed. The CSS works without it. |
| Broken layout after a Steam update | Switch to Default, then open an issue with the Steam build number (Steam → Help → About). |
| Double sounds | Turn off Steam's own chat sounds, or the theme's Sound pack. |
