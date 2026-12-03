# Music integration (Media Bridge)

**MSN Messenger. Steam. Spotify. Three generations of internet culture in one window.**

The Messenger-style music player and the "♫ What I'm listening to" line read
what is playing **from Windows itself**, not from Spotify's web API. Windows
exposes every compatible player through the *Global System Media Transport
Controls* (GSMTC), the same thing that powers the media overlay on your
volume keys. That means:

- no Spotify account linking, OAuth, developer keys or passwords
- no internet access, servers or cloud services
- works with any app that publishes a Windows media session, not just Spotify

![Changing a Spotify track from the Steam Friends list](../media/spotify-demo.gif)

## Pieces

```mermaid
flowchart LR
    subgraph Windows
        SP[Spotify / Media Player / browser / …] -- GSMTC session --> H
        H["slm-media-helper.exe<br/>(C#, .NET Framework 4.8,<br/>~50 KB, no admin)"]
    end
    subgraph Millennium
        L["Media Bridge plugin backend<br/>(Lua, starts/stops helper)"]
        F["Media Bridge plugin frontend<br/>(SharedJSContext)"]
    end
    subgraph Steam UI
        B(("BroadcastChannel<br/>steam-live-messenger"))
        T["Theme: music.js<br/>(Friends list window)"]
    end
    L -- "CreateProcessW (hidden),<br/>--parent-pid" --> H
    L -- "endpoint (port, token)" --> F
    F <-- "WebSocket 127.0.0.1<br/>token + Origin check" --> H
    F <--> B <--> T
```

| Layer | Path | Role |
| --- | --- | --- |
| Provider | `helper/src/*.cs` → `plugin/bin/slm-media-helper.exe` | GSMTC sessions, events, artwork, transport commands |
| Launcher | `plugin/backend/main.lua` | starts the helper hidden, hands out the endpoint, stops it on unload |
| Bridge | `plugin/.millennium/Dist/index.js` | one WebSocket for all of Steam; sanitises and relays to the bus |
| Model | `scripts/core/media-model.js` | provider-neutral: source choice, formats, progress, LRU |
| UI | `scripts/modules/music.js`, `styles/music/player.css` | player, status line, controls |

The theme never needs the plugin. Without it there is simply no music UI,
and everything else works the same.

## Windows GSMTC usage

`helper/src/Media.cs` uses exactly these APIs:

| API | Used for |
| --- | --- |
| `GlobalSystemMediaTransportControlsSessionManager.RequestAsync` | one manager per helper |
| `GetSessions`, `GetCurrentSession` | list apps; the OS "current" session |
| `SessionsChanged`, `CurrentSessionChanged` | apps opening/closing |
| `TryGetMediaPropertiesAsync` (+ `Thumbnail.OpenReadAsync`) | title, artist, album, artwork |
| `GetPlaybackInfo` (`Controls`, `PlaybackStatus`, `PlaybackRate`) | status and **per-app capabilities** |
| `GetTimelineProperties` | position / duration for the progress bar |
| `MediaPropertiesChanged`, `PlaybackInfoChanged`, `TimelinePropertiesChanged` | event-driven updates (debounced 120 ms) |
| `TryPlayAsync`, `TryPauseAsync`, `TryTogglePlayPauseAsync`, `TrySkipNextAsync`, `TrySkipPreviousAsync`, `TryChangePlaybackPositionAsync` | controls, only when the capability flag is set |

Nothing is polled. Between events the helper sleeps; the UI extrapolates the
progress bar with one CSS transition and updates the time text once per
second only while something is playing and the window is visible.

## IPC boundary (security)

| Property | Value |
| --- | --- |
| Transport | WebSocket (RFC 6455 subset) on **127.0.0.1**, random port from the OS |
| Authentication | 256-bit random token per helper run, compared in constant time |
| Origin | must be `https://steamloopback.host` (Steam's UI); browsers on other origins are refused |
| Endpoint hand-off | `%LOCALAPPDATA%\SteamLiveMessenger\media-endpoint.json` (per-user profile folder), read by the Lua backend only, deleted when the helper stops. A file left behind after Steam closes is used only if its process id is a running `slm-media-helper.exe`; otherwise the backend deletes it and starts a new helper |
| Client limits | 4 clients, 4 KiB text frames, unmasked/binary/oversized frames close the connection |
| Commands accepted | `hello`, `command` with `play`/`pause`/`toggle`/`next`/`previous`/`seek` for an existing session id |
| Output | JSON `state`, `artwork` (JPEG/PNG/WebP/GIF/BMP only, sniffed by magic bytes, ≤ 768 KiB), `result` |
| Lifetime | exits when Millennium's plugin process exits (`--parent-pid`), when the plugin is disabled, or when Steam closes |
| Privileges | runs as the user; no admin, no service, no autostart, no firewall rule (loopback only) |

Messages (all UTF-8 JSON):

```text
helper → client  {"type":"hello","version":"1.0.0"}
helper → client  {"type":"state","seq":12,"current":"<AUMID>","sessions":[{
                    "id":"SpotifyAB.SpotifyMusic_…!Spotify","app":"Spotify","kind":"spotify",
                    "title":"…","artist":"…","album":"…","albumArtist":"…","status":"playing",
                    "controls":{"play":false,"pause":true,"toggle":true,"next":true,"previous":true,"seek":true},
                    "timeline":{"position":61234,"start":0,"end":196133,"rate":1,"updatedAt":1796241502061},
                    "artwork":"2d210db87ec774ca"}]}
helper → client  {"type":"artwork","key":"2d210db87ec774ca","mime":"image/png","data":"<base64>"}
client → helper  {"type":"command","id":"m1","session":"<AUMID>","action":"next"}
helper → client  {"type":"result","id":"m1","result":"ok|unsupported|refused|no-session|error"}
```

Inside Steam the plugin frontend re-validates every field (types, lengths,
known enums, base64 alphabet, image MIME types) before relaying it on the
`BroadcastChannel` as `media-bridge`, `media-state`, `media-artwork` and
`media-result`; the theme answers with `media-hello` and `media-command`.
The UI writes metadata with `textContent` only.

## Privacy

- Music information stays on your PC. It is not sent to Steam, friends,
  this project or anyone else.
- "What I'm listening to" is **local**: only you see it. Steam's own status,
  rich presence and game activity are never modified.
- No listening history: the helper keeps the current snapshot and at most 8
  artworks in memory; the bridge and the theme keep at most 8 each. Nothing is
  written to disk except the short-lived endpoint file (port + token).
- The only persisted UI value is whether you collapsed the player
  (`localStorage['slm.music.collapsed']`).

## Sources

| App | Session | Tested in this release |
| --- | --- | --- |
| Spotify (Microsoft Store build 1.311) | ✅ title, artist, album, artwork, all controls, seek | ✅ full QA (see TESTING.md) |
| Media Player (Windows 11) | ✅ title, play/pause, seek; next/previous disabled for single files | ✅ switching and capabilities |
| Spotify (classic installer build) | uses the same Windows session API | ⚠️ not tested |
| YouTube etc. in Chrome / Edge / Firefox / Opera | browsers publish sessions for media tabs | ⚠️ not tested |
| Apple Music, VLC, foobar2000, … | depends on the app publishing a GSMTC session | ⚠️ not tested |

"Preferred media source" (Spotify, Media Player, Web browser, Apple Music,
VLC) picks that app when it has a session and falls back to automatic
otherwise. Automatic follows the playing session, preferring the one Windows
considers current.

## Friends' music (remote status): investigated, disabled

The 2009 Messenger showed your contacts' music too. Steam has **no legitimate
channel** for a theme or plugin to share that:

- Rich presence can only be set by a running Steam game for its own app id;
  setting it from another app would mean impersonating a game.
- The persona name and status text are account data; overwriting them to
  smuggle track names would change what every friend sees.
- Hidden or disguised chat messages would spam people who don't use the
  theme and abuse the chat channel.

None of these are acceptable, so friend music status, friend artwork, "open
in app" for friends' tracks and listening notifications are **not
implemented**, and the UI never shows fabricated music for friends. If Steam
ever offers an opt-in, supported channel, the provider-neutral model makes it
straightforward to add.

## Linux (future)

The model and UI only know "sessions". A Linux provider can speak the same
WebSocket protocol by reading MPRIS over D-Bus (`org.mpris.MediaPlayer2.*`:
`PlaybackStatus`, `Metadata`, `Position`, `CanGoNext`/`CanGoPrevious`/
`CanPlay`/`CanPause`/`CanSeek`, `PropertiesChanged`). The Lua launcher
would start that binary instead of the Windows helper.

## Building the helper

```powershell
powershell -ExecutionPolicy Bypass -File helper\build.ps1
```

Uses `%WINDIR%\Microsoft.NET\Framework64\v4.0.30319\csc.exe` and the WinRT
metadata in `%WINDIR%\System32\WinMetadata`; both ship with Windows 10 1809+
and Windows 11. No SDK, NuGet or downloads. Diagnostics:

```powershell
plugin\bin\slm-media-helper.exe --probe            # current sessions as JSON
plugin\bin\slm-media-helper.exe --command toggle   # play/pause the current session
```

(The default build is a windowless app; build with `-Console` to see the
`--probe` output in a terminal.)

## Troubleshooting

| Symptom | Check |
| --- | --- |
| No player at all | Millennium → Plugins → *Steam Live Messenger: Media Bridge* enabled? Style set to *Messenger 2026 Evolution*, or *Music player* set to *Every style*? |
| "Nothing is playing" | Does Windows' own media overlay (volume keys) show the track? If not, the app doesn't publish a session. |
| A button is greyed out | The app reports it can't do that right now (e.g. no next track for a single file). |
| Previous restarts the song | That is the player's own rule (Spotify restarts the track after ~3 s); press twice. |
