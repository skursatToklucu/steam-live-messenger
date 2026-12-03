<div align="center">

<img src="assets/brand/logo.svg" width="96" alt="Steam Live Messenger logo">

# Steam Live Messenger

**It's 2009 again. But you're on Steam.**

Bring the golden age of instant messaging back to Steam: three nostalgic Messenger styles, real Steam avatars, retro conversations, presence indicators and an optional Spotify integration.

[![Latest release](https://img.shields.io/github/v/release/skursatToklucu/steam-live-messenger?label=release&color=2f8fe0)](https://github.com/skursatToklucu/steam-live-messenger/releases/latest)
[![Validate](https://github.com/skursatToklucu/steam-live-messenger/actions/workflows/validate.yml/badge.svg)](https://github.com/skursatToklucu/steam-live-messenger/actions/workflows/validate.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-2a9150)](https://github.com/skursatToklucu/steam-live-messenger/blob/main/LICENSE)
![Windows](https://img.shields.io/badge/Windows-10%20%7C%2011-1c5fb5)
![Millennium 3.x](https://img.shields.io/badge/Millennium-3.x-6cc0f5)

[**Download**](https://github.com/skursatToklucu/steam-live-messenger/releases/latest) · [Install](#install) · [Features](#features) · [Troubleshooting](#troubleshooting) · [Roadmap](#roadmap)

</div>

![Steam Live Messenger: the Steam Friends list as a classic desktop messenger, in the Messenger 2026 Evolution and Messenger 2009 styles](assets/brand/social-preview.png)

> **Unofficial fan project.** Not affiliated with, endorsed by or sponsored by Valve, Microsoft or Spotify. No Microsoft, Valve or Spotify artwork, logos, sounds or binaries are included. [Details](#disclaimer)

## Before and after

<p align="center"><img src="media/before-after.gif" width="270" alt="Steam's Friends list turning into Steam Live Messenger and back"></p>

| Steam | Steam Live Messenger (Messenger 2026 Evolution) |
| :---: | :---: |
| <img src="screenshots/stock-friends.png" width="330" alt="Stock Steam Friends list"> | <img src="screenshots/evolution-friends.png" width="330" alt="Steam Live Messenger Friends list with the music player"> |
| <img src="screenshots/stock-chat.png" width="430" alt="Stock Steam conversation"> | <img src="screenshots/evolution-chat.png" width="430" alt="Steam Live Messenger conversation in the Messenger 2026 Evolution style"> |

<sub>All screenshots and the recording are of the real Steam client running this theme. Friend names, pictures and message text were replaced with fictional ones before capture.</sub>

## Three styles, one click

Click the little **paint palette** in the top-right corner of your Friends list — right where Messenger 2009 kept its scene button — and switch styles **instantly, in every open Steam window, no restart**.

<p align="center"><img src="screenshots/style-menu.png" width="300" alt="Style menu with Messenger 2009, Messenger 2026 Evolution and Messenger 7.5"></p>

| Messenger 2026 Evolution (default) | Messenger 2009 | Messenger 7.5 (preview) |
| :---: | :---: | :---: |
| <img src="screenshots/evolution-friends.png" width="250" alt="Messenger 2026 Evolution style"> | <img src="screenshots/classic-2009-friends.png" width="250" alt="Messenger 2009 style"> | <img src="screenshots/messenger-75-friends.png" width="250" alt="Messenger 7.5 style"> |
| What if Messenger had kept getting updates until 2026: Windows 11 type, crisp ClearType text, soft Aero surfaces, built-in music player. | The faithful recreation: glossy Aero caption, sky-blue scene, glossy display-picture frames. | The older classic look: XP-blue caption, Tahoma, display pictures on the right. |

<details>
<summary>Conversations in the 2009 and 7.5 styles</summary>

| Messenger 2009 | Messenger 7.5 |
| :---: | :---: |
| <img src="screenshots/classic-2009-chat.png" width="430" alt="Conversation, Messenger 2009 style"> | <img src="screenshots/messenger-75-chat.png" width="430" alt="Conversation, Messenger 7.5 style"> |

</details>

## Your music, Messenger-style

<p align="center"><img src="media/spotify-demo.gif" width="380" alt="Changing a Spotify track from the Steam Friends list"></p>

With the optional **Media Bridge** plugin (Windows), a compact player lives under your name: album art, title, artist and album, previous / play-pause / next, progress with click-to-seek, and the source app. The classic **"♫ What I'm listening to"** line is back too.

- Works with **Spotify** and any app that shows up in Windows' media controls (tested: Spotify, Windows Media Player).
- **No Spotify login, no API keys, no servers, no internet**: it reads Windows' own media sessions on your PC.
- Buttons an app doesn't support are disabled; several players at once, automatic or preferred source.
- Your "♫" line is visible **only to you** — nothing is shared with friends.

How it works and the security boundary: [docs/MEDIA.md](https://github.com/skursatToklucu/steam-live-messenger/blob/main/docs/MEDIA.md).

## Features

**Friends list**
- Real Steam display pictures for every contact — online, away, in game and offline — in frames coloured by presence (green, amber, blue, grey; red Busy for yourself).
- "What I'm Playing": the game under each contact; Steam's in-game groups kept.
- Profile card on hover, contact menu and your status menu in the theme's look; Steam's animated avatar frames are kept.
- Compact, collapsible group chats; search; classic bottom toolbar (Add a contact, New group chat, mute).
- Classic sign-in / now-playing pop-ups inside the Friends window.

| Profile card | Status menu | Contact menu |
| :---: | :---: | :---: |
| <img src="screenshots/profile-card.png" width="250" alt="Profile card on hover"> | <img src="screenshots/status-menu.png" width="300" alt="Status menu"> | <img src="screenshots/contact-menu.png" width="250" alt="Contact menu"> |

**Conversations**
- "**Name** says (time):" messages, date dividers, display-picture column (contact on top, you below), status bar with the last-message time.
- Action bar (Invite, Send files, Voice) that uses Steam's own controls; Voice is greyed out with Steam's reason when it isn't available.
- **Nudge** (shakes your own window, with its own sound), **retro emoticons** for `:) ;) :D :P (Y) <3` and friends, and an original **sound pack** — each can be switched off.
- Group chats, the Invite dialog and message pop-ups in the theme's colours.

**Everything else**
- Settings in Millennium (Steam ▸ Millennium ▸ Themes ▸ ▾ ▸ Configure): style, compact list, sounds, notifications, nudge, emoticons, reduced motion and the music options.
- English and Turkish strings (other Steam languages use English).
- Respects Windows' "show animations" setting, or force reduced motion.

<p align="center"><img src="screenshots/notification.png" width="300" alt="Sign-in notification"></p>

## Requirements

| | |
| --- | --- |
| Operating system | **Windows 10 (1809+) or 11**. The theme itself is plain CSS/JS; Linux is untested and the music player is Windows-only for now. |
| Steam | The desktop client (tested on build 1794536281, November 2026). |
| [Millennium](https://steambrew.app) | **3.x** (tested 3.6.3), installed with its official installer. |
| Music (optional) | A player that appears in Windows' media controls, e.g. Spotify. |

## Install

1. **Install Millennium** with its official installer: <https://docs.steambrew.app/users/getting-started/installation>. Start Steam once.
2. **Download** `steam-live-messenger-v1.0.1.zip` from the [latest release](https://github.com/skursatToklucu/steam-live-messenger/releases/latest) (check it against the `.sha256` file if you like).
3. **Extract** it into your Steam folder's `millennium` folder, usually `C:\Program Files (x86)\Steam\millennium\`. You get `themes\steam-live-messenger` and `plugins\steam-live-messenger-media`.
   No music player wanted? Use `steam-live-messenger-v1.0.1-theme-only.zip` instead.
4. In Steam: **Steam ▸ Millennium ▸ Themes** → select **Steam Live Messenger** and let Millennium reload Steam.
5. For music: **Steam ▸ Millennium ▸ Plugins** → enable **Steam Live Messenger: Media Bridge**.
6. Pick your style with the **paint palette** in the Friends list header.

Tip: if you keep the sound pack on, turn off Steam's own chat sounds (Steam ▸ Settings ▸ Friends & Chat) so you don't hear both.

### The music player is optional

The theme is complete on its own: without the Media Bridge plugin there is simply no player and no "♫" line, and nothing else changes. The plugin is Windows-only and is distributed here on GitHub, not through the Millennium plugin store. Already have the theme and want music later? From the release zip, copy just `plugins\steam-live-messenger-media` into `millennium\plugins\`, then enable it as in step 5.

From a clone, `powershell -ExecutionPolicy Bypass -File tools\install.ps1` does step 3 for you (and builds the music helper with the compiler that ships with Windows). Full guide, developer setup and rollback: [docs/INSTALL.md](https://github.com/skursatToklucu/steam-live-messenger/blob/main/docs/INSTALL.md).
### Uninstall

Steam ▸ Millennium ▸ Themes → **Default**, disable the Media Bridge plugin, then delete `millennium\themes\steam-live-messenger`, `millennium\plugins\steam-live-messenger-media` and `%LOCALAPPDATA%\SteamLiveMessenger` — or run `tools\uninstall.ps1`, which removes those three for you. Steam itself is never modified.

## Compatibility

| | Status |
| --- | --- |
| Steam Friends list window | ✅ |
| Chat windows, 1:1 and group | ✅ |
| Chats docked into the Friends list | ⚠️ untested |
| Big Picture / Steam Deck | ❌ not targeted |
| Linux / macOS | ⚠️ theme untested; music player Windows-only |
| Spotify (Microsoft Store build) | ✅ all controls, artwork, seek |
| Windows Media Player | ✅ |
| Classic Spotify installer, browsers (YouTube), Apple Music, VLC | ⚠️ untested — any app in Windows' media controls should work |

Steam can change its interface at any time. Every Steam class the theme relies on is listed in [docs/COMPATIBILITY.md](https://github.com/skursatToklucu/steam-live-messenger/blob/main/docs/COMPATIBILITY.md); features switch themselves off when they can't find what they need, and the theme can always be turned off from Millennium.

## Privacy and security

- **No network access, telemetry, accounts or credentials.** CI fails if a remote import or network call appears.
- **Nothing you send changes.** Messages, presence and files go through Steam untouched; the theme only changes how things look.
- **No message content is stored.** Emoticons are drawn from the message already on screen.
- **Music stays on your PC.** The helper talks to Steam's UI only over a token-protected **127.0.0.1** connection and keeps no history.
- **Local only:** two preferences in `localStorage` (mute sounds, player collapsed); settings live in Millennium's config.
- No Steam binaries are modified, no game processes are touched, nothing interacts with anti-cheat. The helper needs no admin rights and exits with Steam.

Report a vulnerability privately: [SECURITY.md](https://github.com/skursatToklucu/steam-live-messenger/blob/main/SECURITY.md).

## Troubleshooting

| Problem | Fix |
| --- | --- |
| The Friends list still looks like Steam | Check **Steam ▸ Millennium ▸ Themes** shows Steam Live Messenger as active, then let Millennium reload Steam. |
| No player / no "♫" line | Enable the **Media Bridge** plugin; the player shows in Messenger 2026 Evolution by default (Configure ▸ Music ▸ Music player ▸ *Every style* for the others). It hides while nothing is playing. |
| Player says nothing is playing | Make sure your app appears in Windows' media controls (the volume flyout). |
| I hear every sound twice | Turn off Steam's chat sounds, or the theme's Sound pack. |
| Something looks broken after a Steam update | Switch to Default in Millennium, then [open a "Steam update" issue](https://github.com/skursatToklucu/steam-live-messenger/issues/new/choose) with your Steam build number. |

More: [docs/INSTALL.md](https://github.com/skursatToklucu/steam-live-messenger/blob/main/docs/INSTALL.md#8-troubleshooting).

## Known limitations

- **Nudges are local** (they shake your own window). Steam has no legitimate, opt-in way to deliver one, and this project won't hide control codes in chat messages.
- **Busy** is only known for yourself; friends' music isn't shown (no legitimate channel).
- Pop-ups appear inside the Friends window; Steam's own desktop toasts stay.
- The group chat settings panels, the emoticon picker and Steam's menus outside the friends UI keep Steam's look.

All of them, with the reasons: [docs/LIMITATIONS.md](https://github.com/skursatToklucu/steam-live-messenger/blob/main/docs/LIMITATIONS.md). Test report: [docs/TESTING.md](https://github.com/skursatToklucu/steam-live-messenger/blob/main/docs/TESTING.md).

## Roadmap

Planned, not promised — ideas and help welcome:

- **v1.1** — Remote Nudge between Steam Live Messenger users, if it can be done with a legitimate, opt-in channel; more retro notification sounds.
- **v1.2** — Animated stickers and Winks.
- **v1.3** — Optional, opt-in sharing of what you're listening to with friends who also use the theme.
- Also: Linux media support (MPRIS), desktop notifications, a dark style.

## How it's made

Steam Live Messenger is **AI-assisted**: most of its code, documentation and the scripts that draw its emoticons and synthesize its sounds were written with [Claude](https://www.anthropic.com/claude) (Anthropic), directed by the maintainer. Every release is tested on the real Steam client before it is published ([test report](https://github.com/skursatToklucu/steam-live-messenger/blob/main/docs/TESTING.md)), and the maintainer keeps the theme working as Steam and Millennium change. The artwork is SVG and CSS code and the sounds are synthesized by a script, so no output of image- or audio-generation models is shipped.

## Contributing

Bug reports, Steam-update reports, translations and pull requests are welcome — see [CONTRIBUTING.md](https://github.com/skursatToklucu/steam-live-messenger/blob/main/CONTRIBUTING.md). Ground rules in one line: original assets only, no network access, and never change what Steam sends.

## Disclaimer

Steam Live Messenger is an unofficial fan project. It is not affiliated with, endorsed by or sponsored by Valve Corporation, Microsoft Corporation or Spotify AB. "Steam" is a trademark of Valve; "Windows", "MSN" and "Windows Live" are trademarks of Microsoft; "Spotify" is a trademark of Spotify AB. They are used only to describe compatibility and the era being recreated. All artwork, emoticons and sounds were made for this project ([THIRD_PARTY_NOTICES.md](https://github.com/skursatToklucu/steam-live-messenger/blob/main/THIRD_PARTY_NOTICES.md)).

## License

[MIT](https://github.com/skursatToklucu/steam-live-messenger/blob/main/LICENSE) for the code. Project artwork and sounds (all synthesized by `tools/build-sounds.py`) are CC0; details in [THIRD_PARTY_NOTICES.md](https://github.com/skursatToklucu/steam-live-messenger/blob/main/THIRD_PARTY_NOTICES.md).
