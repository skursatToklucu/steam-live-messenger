# Test report

Newest first: v1.0.1 (store readiness), v0.4.1-alpha (in-game tab and card), v0.4.0-alpha (style button, status menu, nudge), v0.3.1-alpha (profile card, contact menu, dialogs), v0.3.0-alpha (Evolution refinement), v0.2.1-alpha (endpoint fix), v0.2.0-alpha (music integration), v0.1.0-alpha (theme).

## v1.0.1 — store readiness

Date: 2026-12-03 · Windows 11, Steam build 1794536281, Millennium 3.6.3, English UI for the captures. A steambrew.app install can only be run once the theme is listed, so it was reproduced step by step from Millennium's own installer (`install_theme` / `update_theme` in `src/bindings/theme_mgr.cc`): GitHub's archive of a commit, its single top-level folder moved to `millennium\themes\steam-live-messenger` (install) or copied over it (update), then `metadata.json` {owner, repo, commit}.

| # | Scenario | Result |
| --- | --- | --- |
| R1 | Store install of `main` **without** the Media Bridge plugin: theme 1.0.1 loads; no player, no "♫" line, no empty or disabled controls; style button works; no console errors | Pass |
| R2 | GitHub's real archive of `main` (what Millennium downloads): 156 files, 445 KB; no screenshots, media or store images (`export-ignore`) | Pass |
| R3 | New synthesized nudge (and the other three sounds) decode and play in Steam's audio element (620 / 1000 / 420 / 800 ms) | Pass |
| R4 | Rollback: install the 1.0.0 archive over it, restart Steam → 1.0.0 runs; the chosen style (Messenger 2009) is kept | Pass |
| R5 | Update: copy the 1.0.1 archive over 1.0.0, restart Steam → 1.0.1 runs; style kept | Pass |
| R6 | Uninstall the Millennium way (theme folder deleted): Steam falls back to the default theme; every other section of Millennium's `config.json` unchanged; the theme's settings are kept for a reinstall | Pass |
| R7 | Clean install after the uninstall, then activate: works, settings restored | Pass |
| R8 | ThemeDatabase checks (`check-skin.sh`) replayed against the public repo: `skin.json` at the root, `github` matches, `header_image` / `splash_image` return HTTP 206 `image/png` | Pass |
| R9 | Release workflow: v1.0.1 zips built from the tag, checksums match, the CI-built helper starts from the installed plugin folder | Pass |
| R10 | `npm run validate`, 20 unit tests; sounds and emoticons reproducible on Linux CI | Pass |
## v0.4.1-alpha — in-game tab and card

Date: 2026-12-03 · a friend was in a game (first time during testing), so the in-game states could be checked live.

| # | Scenario | Result |
| --- | --- | --- |
| G1 | Conversation tab of a friend in a game: Steam's "twoLine" label (28 px) no longer overflows the 22 px tab; name centred (centre 31 px in a tab centred at 30 px); game only in the header | Pass |
| G2 | Contact row in a game: blue presence frame (#468ACB gradient), "Oynuyor: Valheim" in the in-game blue | Pass (closes V2's open item) |
| G3 | Profile card in a game: light "In game / Valheim" section, name in the text colour (Steam colours `.personaNameLabel` #E3FFC2), the friend's animated frame kept | Pass |

## v0.4.0-alpha — style button, status menu, nudge

Date: 2026-12-03 · same setup. Real mouse events through DevTools, both clicks of a menu choice in one session (a second DevTools connection blurs the window, which closes Steam's and our menus).

Finding: after `Core_ChangeCondition` Millennium keeps injecting the previous style's stylesheet — into open windows and into windows opened later — until Steam's UI reloads. Hence the live switch (`scripts/core/style-live.js`).

| # | Scenario | Result |
| --- | --- | --- |
| S1 | Paint button in the header top-right in Evolution, 2009 and 7.5; menu lists the three styles with ✓ on the current one | Pass |
| S2 | Evolution → 2009 from the menu: whole Friends window restyled in 147 ms, no reload; music player hides (Evolution-only scope); setting saved as "Messenger 2009" | Pass |
| S3 | The open conversation window switched at the same moment (bus) | Pass |
| S4 | A menu window opened **after** the switch arrives in the new style (record on Steam's main UI window, found through the opener chain) | Pass (after fixing: a menu's opener is the Friends window) |
| S5 | 2009 → 7.5 (142 ms) and 7.5 → Evolution (140 ms); after a UI reload the saved style is used | Pass |
| S6 | Status menu (inside the Friends window): light, ✓ on the current status, muted descriptions, light Do Not Disturb checkbox, hover | Pass |
| S7 | Voice button with an offline friend: greyed out (opacity 0.45), tooltip with Steam's reason ("Voice chat unavailable: <friend> is not online", Turkish UI) | Pass (not clicked with an online friend: that would start a call) |
| S8 | Nudge icon on the same line as Steam's emoticon and attachment buttons (icon centres 517 px vs 516 px) | Pass |
| S9 | New nudge sound (ElevenLabs, chosen by the maintainer from 4 takes) decodes in Steam's audio element; embedded by `tools/build-sounds.py` | Pass |
| S10 | `npm run validate` (style values exist in skin.json), 20 unit tests | Pass |

## v0.3.1-alpha — profile card, contact menu, dialogs

Date: 2026-12-03 · same setup as v0.3.0. Real mouse events through DevTools; menus and dialogs are separate popup windows, found by their body classes (`ContextMenuPopupBody` / `ModalDialogBody` + `friendsui-container`). Nothing in a menu or dialog was activated: menus were only hovered and closed, the Invite dialog was closed with its own Cancel button.

| # | Scenario | Result |
| --- | --- | --- |
| C1 | Profile card for yourself (online), an away friend with an animated frame and video background, an offline friend without frame: light card, presence colours (green / amber / grey), ring only when there is no Steam frame | Pass (Evolution and 2009) |
| C2 | Animated avatar frame keeps animating: two captures 0.4 s apart differ in 63 % of the frame's pixels | Pass |
| C3 | Contact menu: light, items keep Steam's 27 px height (window 306×170, menu 170 px), group separator, hover / keyboard selection, sub-menu (Manage ▸) themed in its own window | Pass (Evolution and 2009) |
| C4 | Steam's other menus (Library, Store, menu bar) keep `DesktopUI` and are not matched | Pass (by body class) |
| C5 | Invite friends dialog: light surface, title, highlighted names, filter field, friend list with presence frames, buttons (disabled primary, cancel), theme scrollbars | Pass (Evolution and 2009) |
| C6 | 2009 Friends window still matches the 0.2.1 baseline above the group-chat section (only hover/selection state, a scrollbar thumb and a relative time differ) | Pass |
| — | Not seen live: a friend in game (card game section), other friends-UI dialogs | Not run |

## v0.3.0-alpha — Messenger 2026 Evolution refinement

Date: 2026-12-03 · Steam build 1794536281 · Millennium 3.6.3 · Windows 11 Pro 26300 · Spotify (Microsoft Store) · Turkish UI.

Method: all checks in the real Steam client (`-dev`, DevTools on 127.0.0.1:8080). Screenshots with `tools/dev/cdp.mjs shotx` (viewport emulation for 320/360/380 px and 2×). Real-data screenshots were reviewed locally; the ones in `screenshots/` were anonymised with `tools/dev/anonymize.js` (which now also covers group-chat headers). Before shots: 0.2.1 Evolution, same windows, same size.

Findings that shaped the change:
- Steam's `sp.css` gives every contact row `.friendStatusHover { transform: scale(1) rotateX(1deg) }`. Each row becomes a GPU layer and Chromium drops ClearType there, so names were rendered with grey anti-aliasing (7 of 235 dark pixels colour-fringed in a crop of one contact's name and status line). With the transform removed in Evolution: 283 of 396, i.e. ClearType, plus semibold. No blanket font-smoothing rules are used.
- `Segoe UI Variable Text/Display/Small` are available to Steam's CEF (measured, not `document.fonts.check`, which is true for any local name); weight 500 renders as Semibold, so names use 600.
- Steam already has a collapse button for group chats (`.ToggleGroupChatList`, adds `.Collapsed`); it worked but was a barely visible 10 px glyph. Steam stores the section height and clamps it to the rooms' height on expand/drag.
- Group initials are gradient-clipped text with a transparent fill in Steam; the theme removed the gradient, so only a blurred shadow was left ("Di", "Th"). Fixed in Evolution and in group-chat headers.

| # | Scenario | Result |
| --- | --- | --- |
| V1 | Real Steam pictures for online, away and all 45 offline contacts (45/45 rows have a Steam avatar URL; 4 are Steam's own "?" picture, which is what those accounts use) | Pass |
| V2 | Presence frames: online green, away amber, offline grey + desaturated (live); in-game blue and Busy red come from the same rules (no friend was in game; Busy exists only for yourself) | Pass / ⚠️ in-game and Busy not seen live |
| V3 | Typography: profile 17 px/600 (Display), names 13 px/600, secondary 12 px/400 (Small), section headers 11.5 px/600 uppercase, Turkish uppercase correct (ÇEVRİMİÇİ, ÇEVRİMDIŞI) | Pass |
| V4 | ClearType in the contact list (crop analysis above) | Pass |
| V5 | Group chats: title click collapses/expands (real mouse events), a 20 px drag on the title does **not** toggle, Steam's own toggle still works, section 266 → 222 px with 5 rooms (36 px rows), ≤ 24 vh in windows under 860 px | Pass |
| V6 | Music card: expanded and collapsed layouts, play → pause with real clicks on the new buttons (Spotify confirmed with `--probe`) | Pass |
| V7 | Widths 320 / 360 / 380 px, 2× DPI, English strings (lang emulation) | Pass |
| V8 | Conversation (1:1): header, picture column, "**Name** diyor ki (time):", 14 px messages, rounded composer, Send button; 420 px narrow layout (picture column hidden, action bar icons only) | Pass |
| V9 | Group conversation: light header (group picture, name, bell / invite / settings), member list with presence frames and light filter, voice icon centred; Evolution and 2009 | Pass |
| V10 | Hover pop-up on a message (☺ / ⋮) light in both styles | Pass |
| V11 | Messaging: one marked test message sent to the authorised test contact from the restyled composer with Enter; delivered once, composer cleared | Pass |
| V12 | **2009 style unchanged**: Friends window and 1:1 conversation captured before any change and after, compared pixel by pixel. Remaining differences: the real mouse hovering one row in the baseline, the parked test mouse, a relative time that moved from "7" to "8 saat önce", and Steam's stored group-chat height (restored by dragging, see LIMITATIONS) | Pass |
| V13 | `npm run validate`, 20 unit tests | Pass |
| — | Not tested: docked chats, Steam's English UI for real (only theme strings were switched) | Not run |

## v0.2.1-alpha — stale endpoint file / process-id reuse

Date: 2026-12-03 · same Steam, Millennium, Windows and Spotify versions as below.

The bug: after Steam closes, `media-endpoint.json` can stay behind. If Windows hands its recorded process id to another program before Steam starts again, 0.2.0 trusted that id, never started a helper and the music panel stayed hidden. To reproduce it on purpose, the leftover file's `pid` was set to the id of the running `explorer.exe` (a live process that is not the helper).

| # | Scenario | Result |
| --- | --- | --- |
| M23 | **0.2.0 code**, Steam started (`-dev`) with the file pointing at `explorer.exe`: plugin process running, **no helper**, panel hidden | Bug reproduced |
| M24 | **0.2.1 code**, same file, plugin backend reloaded (Millennium → plugin off/on): stale file deleted, one new helper started, new endpoint written (version 0.2.1-alpha), panel connected and showed Spotify's paused track | Pass |
| M25 | **0.2.1 code**, Steam closed (file left behind again), file pointed at `explorer.exe`, Steam started **normally** (no `-dev`): one new helper, new endpoint, `steamwebhelper` holds an established connection to the helper's port | Pass |
| M26 | Normal path still works: a live helper's id passes the new image-name check (otherwise the panel could not connect in M24/M25), and only one helper runs (no restart loop) | Pass |
| M27 | `npm run validate` (now also checks package.json and helper versions, and that the Lua backend checks the image name); 20 unit tests | Pass |

## v0.2.0-alpha — Media Bridge and music player

Date: 2026-12-02 · Steam build 1794536281 · Millennium 3.6.3 · Windows 11 Pro 26300 · Spotify (Microsoft Store) 1.311.2657.0 · Windows Media Player (Windows 11) · Style: Messenger 2026 Evolution.

Method: the plugin ran in the real Steam client through Millennium (helper started by the Lua backend). Spotify's real state was checked independently after every step with `slm-media-helper.exe --probe`. Steam UI actions were triggered in the real Friends window through DevTools; where DevTools mouse input was unavailable (window covered by another app) the button's own `click()` was used, which runs the same code path with `isTrusted = false`.

| # | Scenario | Result |
| --- | --- | --- |
| M0 | Helper builds with the in-box compiler (49 KB) and lists GSMTC sessions | Pass |
| M1 | Steam Friends open while Spotify plays: panel and ♫ line show the real track, artist, album | Pass |
| M2 | Track info matches Spotify (probe) at every step | Pass |
| M3 | Album artwork shown (PNG from Spotify, ~150 KB) | Pass |
| M4 | Pause from Steam → Spotify paused (probe) | Pass |
| M5 | Resume from Steam → Spotify playing | Pass |
| M6 | Next track from Steam → new title + artwork in ≈0.3 s | Pass |
| M7 | Previous from Steam (twice: restart, then previous track) | Pass |
| M8 | Track changed outside Steam (system media command) → panel follows | Pass (via helper CLI; not via clicks in Spotify's own window) |
| M9 | Spotify killed (unexpected close) → panel and ♫ line hide, helper survives | Pass |
| M10 | Spotify reopened → panel returns with the paused track | Pass |
| M11 | Two sources (Spotify paused + Media Player playing): Automatic follows Media Player; next/previous disabled because Media Player reports them unsupported; missing artwork placeholder | Pass |
| M11b | Preferred media source = Spotify → Spotify shown while Media Player plays | Pass |
| M12 | Resize: 290 px (app name and time hide), 380 px, 800 px wide | Pass (viewport emulation) |
| M13 | Full Steam restart: helper exits with Steam, new helper on start, panel back | Pass (twice). One of the two exits left the endpoint file behind (handled since 0.2.1, see M23–M25) |
| M22 | Final restart in normal mode (no `-dev`): DevTools port closed, plugin starts the helper by itself | Pass (desktop screenshot not taken: another session held the screen) |
| M14 | Media Bridge plugin disabled: helper exits, no player/status line, theme otherwise unchanged, no console errors | Pass |
| M15 | Native messaging and game activity with the plugin on: one test message sent to the authorised contact, delivered once, emoticon rendered; in-game rows unchanged | Pass |
| M16 | CPU / RAM (below) | Pass |
| M17 | Turkish strings (Çevrimiçi, Oynuyor, Duraklat…) live; English (Online, Search contacts…) by `lang` emulation; non-ASCII track text escaped and rendered | Pass |
| M18 | High-DPI 2× (player, glyphs, artwork crisp) | Pass (emulation) |
| M19 | Demonstration recorded from the real window (re-recorded for v1.0.0 as `media/spotify-demo.*`) | Pass |
| M20 | Unit tests for source selection, formats, progress, LRU, untrusted text (10 tests) | Pass |
| M21 | 2009 style with Music → Every style: player in the 2009 skin; default Evolution-only keeps 2009/7.5 unchanged | Pass |
| — | Not tested: browsers (YouTube), Apple Music, VLC, the classic Spotify installer build, changing tracks by clicking inside Spotify's own window, Linux | Not run |

### Measurements (M16)

| Process / window | Idle (Spotify paused) | Active (Spotify playing) |
| --- | --- | --- |
| `slm-media-helper.exe` | 0.016 s CPU per 30 s, ~49 MB working set | 0.016 s CPU per 30 s, ~49 MB |
| Millennium plugin process (`millennium.luavm64`) | 0.03 s CPU total, 8.9 MB | same |
| Friends window (DevTools metrics, 20 s) | script 1.6 ms, style 1.4 ms | script 7.5 ms, layout 5.2 ms, style 22.7 ms (1 Hz time text + progress) |
| Command latency (bus → Spotify → new state) | | play 174 ms, next ≈300 ms, pause ≈400 ms |

## v0.1.0-alpha — theme


Date: 2026-12-02 · Steam client build 1794536281 (Chrome 126) · Millennium
3.6.3 (official release zip, SHA-256 verified) · Windows 11 Pro 26300 ·
3440×1440 at 100% · Steam UI language: Turkish.

Method: the theme ran in the real Steam client through Millennium. Steam was
started with `-dev` so the DevTools protocol (127.0.0.1:8080) could be used
to inspect windows, take screenshots and read metrics
(`tools/dev/cdp.mjs`). Messages were sent only to one contact the owner
authorised, and only one clearly marked test message was sent.

Legend: **Pass** = executed in the live client · **Simulated** = the real
code path ran in the live client, but the trigger was simulated ·
**Not run** = could not be exercised.

| # | Area | Test | Result |
| --- | --- | --- | --- |
| 1 | Millennium | Theme discovered (`Core_FindAllThemes`), activated, CSS + JS injected into Friends window | Pass |
| 2 | Scope | Main Steam window (Library/Store) has no theme files and no `window.__slm` | Pass |
| 3 | Friends list | Opens and renders: header, presence frame, search, groups, rows, group chats, toolbar | Pass |
| 4 | Friends list | Presence colours for online, in-game, away, offline | Pass |
| 5 | Friends list | "What I'm Playing" line with game names | Pass |
| 6 | Friends list | Collapsed group shows the closed tree triangle | Pass |
| 7 | Friends list | Search: field opens Steam's input, filters live ("kon" → 1 contact), Escape closes | Pass |
| 8 | Friends list | Presence selector hit area lands on Steam's own status button (`elementFromPoint`) | Pass |
| 9 | Friends list | Status menu actually opening from that click | Not run (Steam menus need a focused window; the desktop belonged to the user) |
| 10 | Friends list | Toolbar Add contact / New group chat buttons | Not run (would open Steam dialogs / create a chat) |
| 11 | Friends list | Unread badge styling | Not run (no message arrived) |
| 12 | Conversation | 1:1 window: header (name, presence, last-online / game), DP column, status bar | Pass |
| 13 | Conversation | "Name says (time):" format, Turkish "diyor ki" | Pass |
| 14 | Conversation | Send a message (Enter) to the authorised contact; message appears, styled | Pass (1 message) |
| 15 | Conversation | Emoticon substitution `:)` → picture; original span hidden; off-setting restores text | Pass |
| 16 | Conversation | Group chat tab opens with the light skin | Pass |
| 17 | Conversation | Receiving a message, incoming sound, "Last message received" text | Not run (no reply arrived) |
| 18 | Conversation | Typing indicator in status bar | Not run (nobody typed) |
| 19 | Conversation | Invite / Send files / Voice buttons | Not run (would send invites or open file dialogs) |
| 20 | Nudge | Shake animation, status notice, 4 s cooldown message | Pass |
| 21 | Nudge | Reduced motion → frame flash instead of shake | Pass |
| 22 | Sounds | `online`, `message`, `notify`, `nudge` play in the Friends window (`audio.play()` resolved) | Pass |
| 23 | Sounds | "Sound pack: off" → nothing plays | Pass |
| 24 | Notifications | Sign-in pop-up "X az önce oturum açtı." with DP, via the real presence-watch pipeline | Simulated (row class toggled offline → online, then restored) |
| 25 | Notifications | "Now playing" pop-up | Simulated (same pipeline, observed during screenshot preparation) |
| 26 | Notifications | "Classic notifications: off" → `settings().notifications === false`, pop-up host hidden | Pass |
| 27 | Settings | Every condition changed through Millennium's own API and read back by CSS/JS: Style, Compact, Reduced motion, Sound pack, Notifications, Nudge, Emoticons | Pass |
| 28 | Variants | Messenger 7.5 style (XP caption, Tahoma, DP column on the right) | Pass |
| 29 | Compact | One-line rows with presence orbs (after a fix for in-game rows) | Pass |
| 30 | Resize | Friends list at 340 px wide; chat at 460 px (DP column hides, tab overflow menu styled) | Pass (viewport emulation) |
| 31 | High-DPI | Friends list at device scale factor 2 — SVG assets crisp | Pass (emulation) |
| 32 | Language | Turkish strings live; English strings with `lang="en"` | Pass (Turkish live, English emulated) |
| 33 | Enable/disable | Millennium → Default: zero theme files in the Friends window, stock dark look; re-enable restores | Pass |
| 34 | Steam UI restart | Theme reloads after `RestartJSContext` (≈15 cycles) | Pass |
| 35 | Steam restart | Full Steam shutdown and start | Pass (see note at the end) |
| 36 | Errors | Buffered console in Friends and chat windows: no errors or warnings, only `[SLM] … ready` | Pass |
| 37 | Performance | 20 s idle: 0 ms script, 0 ms layout, 0 ms style recalculation in Friends and chat windows | Pass |
| 38 | Docked chats | Chats docked into the Friends list | Not run |
| 39 | Unit tests | `npm test` — 10 tests (emoticon tokenizer, compat helpers) | Pass |
| 40 | Static checks | `npm run validate` — skin.json refs, imports, url()s, scoping, no network, sounds in sync | Pass |

## Bugs found and fixed during testing
- Away contacts were 50% transparent (Steam sets `opacity: .5` on the label).
- Steam's `flex: 0 1 0%` collapsed the composer toolbar buttons to 2 px.
- Steam's inset shadow on the composer form drew a frame around Send.
- Compact rows put the game on a second line for in-game contacts.
- Classic scrollbars appeared on the horizontal tab strip in narrow windows.
- Forwarded (synthetic) clicks can't open Steam's status menu → replaced by a
  CSS hit area on Steam's own button.
- Contacts sharing a display name could trigger a wrong "now playing"
  pop-up → contacts are now keyed by name + avatar hash.

## Screenshots
`screenshots/` holds real captures of the client. Friend names, group names
and pictures were anonymised in the page before capture
(`tools/dev/anonymize.js`); because of that, the 2009 conversation shows the
fictional contact with another fictional friend's game.

## Note on test 35 (full Steam restart)
Steam was shut down with `steam.exe -shutdown` and started normally (without
`-dev`, so the DevTools port was closed again). After the cold start the
Friends list opened with the theme applied and the Store/Library window kept
Steam's stock look (checked visually on the desktop).
