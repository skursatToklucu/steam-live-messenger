# Architecture

## How Millennium loads the theme

Millennium (3.x) runs inside Steam's UI process. For every Steam window it
tests the theme's `Patches` and `Conditions` against the window title and
the classes on `<html>`/`<body>`. Steam puts `friendsui-container` on the
`<html>` of the Friends list and of every chat pop-up, so this theme uses a
single patch:

```json
{ "MatchRegexString": ".friendsui-container", "TargetCss": "friends.custom.css", "TargetJs": "friends.custom.js" }
```

It deliberately does **not** use `UseDefaultPatches`, so nothing is injected
into the Library, Store, Settings, overlays or Big Picture.

Files are served from `<Steam>\millennium\themes\steam-live-messenger\` at
`https://millennium.host/v1/themes/steam-live-messenger/…`. CSS is added
as `<link>`, JavaScript as `<script type="module">`, so relative `@import`,
`url()` and ES `import` work. Millennium's file server only knows CSS, JS,
JSON, HTML, fonts and images; audio files would be served as broken text,
which is why the sound pack is embedded as data: URIs
(`scripts/generated/sounds.js`).

Menus and dialogs opened from the friends UI (a contact's ⌄ menu, "Invite
friends") are separate popup windows. There `friendsui-container` sits on
`<body>` instead of `<html>`; the patch still matches, so the same
stylesheets load, and the rules for those windows start from
`body.friendsui-container` (`styles/friends/menus.css`,
`styles/core/dialogs.css`).

Millennium also adds window "breadcrumb" classes such as
`MillenniumWindow_FriendsList` and `MillenniumWindow_FriendChatWindow`. The
theme styles by Steam component classes instead (`.friendlist`,
`.chatWindow`), so it also works when chats are docked into the Friends list.

## Layers

```
skin.json                      Patches + Conditions (settings)
friends.custom.css             entry: @imports in cascade order
  styles/core/tokens.css       design tokens (2009 palette)  :where(:root)
  styles/core/i18n.css         CSS strings, English + Turkish via :lang()
  styles/core/*.css            base, scrollbars, title bar, motion
  styles/friends/*.css         header, search, list, groups, chat rooms, toolbar
  styles/chat/*.css            tabs, conversation chrome, messages, composer, emoticons,
                               group header / member list / message pop-up
  styles/notifications/*.css   classic pop-ups
  styles/settings/**           files Millennium injects per setting
  styles/themes/<variant>/     variant overrides (tokens + a few structural rules)
friends.custom.js              entry → scripts/main.js
  scripts/core/compat.js       ALL Steam selectors and markup assumptions
  scripts/core/runtime.js      settings bridge, observers, bus, i18n, DOM helpers
  scripts/modules/*.js         features, each optional and isolated
assets/                        original SVG and WAV assets (CC0)
```

### Design tokens and variants

Every colour, font, size, radius and shadow is a custom property in
`styles/core/tokens.css`. Structural CSS only reads tokens. A variant is a
file of overrides in `styles/themes/<variant>/variant.css`.

Millennium injects setting/variant stylesheets *before* the main stylesheet.
Defaults therefore sit on `:where(:root)` (specificity 0), so a variant's
plain `:root { … }` wins without `!important`. Structural overrides in
setting/variant files add `:root` to the selector for the same reason.

### Switching style live

The paint button in the Friends header (`scripts/modules/style-switcher.js`)
saves the Style setting through Millennium (`Core_ChangeCondition`, reached
via `window.opener`) and calls `setLiveStyle()` in
`scripts/core/style-live.js`. Millennium would only inject the new
`variant.css` after a UI reload, so every themed window swaps the link
itself: open windows hear it on the bus, windows opened later read the
choice from Steam's main UI window at start-up (`startStyleLive()` runs
first in `main.js`, in friends, chat, menu and dialog windows alike). After a
UI reload the record is gone and Millennium's saved setting applies.

### Settings bridge (no backend)

Millennium has no theme-settings API for JavaScript, but it does inject a
CSS file per setting value. Each "off" value injects a tiny file such as
`styles/settings/flags/sounds-off.css`:

```css
:root { --slm-opt-sounds: 0; }
```

`settings()` in `scripts/core/runtime.js` reads those custom properties with
`getComputedStyle`. Visual settings (compact list, reduced motion, variants)
are pure CSS and work even with JavaScript disabled.

### Compatibility layer

`scripts/core/compat.js` owns every selector the JavaScript depends on, plus
helpers that turn Steam markup into plain data (`readFriendRows`,
`readActiveChat`, `presenceFromClassList`…). Rules:

- use Steam's readable class names, never hashed CSS-module names;
- never branch on localised text;
- every helper tolerates missing nodes.

CSS selectors follow the same rules and are listed in
[COMPATIBILITY.md](COMPATIBILITY.md).

### JavaScript runtime rules

- One boot per window (`window.__slm` guard); everything is torn down on
  `pagehide`.
- Each module runs inside `safe()`: if one fails, the others and the CSS keep
  working.
- Observation: one `MutationObserver` per module root, throttled to one
  callback per animation frame and a minimum interval (120–400 ms). No
  `setInterval` polling anywhere. Measured idle cost: 0 ms script, layout and
  style time over 20 s (see TESTING.md).
- Steam's React nodes are never modified. The theme only *adds* nodes
  (toolbar, header, DP column, status bar, emoticon render spans, pop-ups) and
  re-creates them if Steam re-renders.
- Actions forward to Steam's own controls (`element.click()` on Steam's
  buttons, or CSS that enlarges Steam's button), so Steam's flows run as usual.

### Cross-window bus

Friends list and chat windows share an origin, so a `BroadcastChannel`
(`steam-live-messenger`) carries in-memory messages only:

| Message | From → to | Purpose |
| --- | --- | --- |
| `self` / `self-request` | Friends → chats | your name, presence and display picture |
| `roster` / `roster-request` | Friends → chats | contact presence and game for conversation headers |
| `message-sound-claimed` | chat → all | the chat window that showed a message plays the sound; others skip |

### Events and anti-spam

`presence-watch.js` keeps the last seen state per contact (name plus avatar
hash) and only reacts to transitions it has seen: offline → online gives a
sign-in pop-up and sound; a new game gives a "now playing" pop-up. A 5-second
warm-up after start-up, per-event de-duplication (60 s), at most three pop-ups
on screen, per-sound cooldowns and a global minimum gap prevent floods.

## Variants

| Style | File | Notes |
| --- | --- | --- |
| Messenger 2009 | (tokens in `styles/core/tokens.css`) | default, reference recreation |
| Messenger 2026 Evolution | `styles/themes/messenger-2026/variant.css` | Windows 11 type (Segoe UI Variable optical sizes), 38 px presence-framed pictures, 6–8 px radii, compact group chats, music player on by default. Everything it changes is in this one file, plus a variant check in `friends-chrome.js` (title click collapses group chats) |
| Messenger 7.5 (preview) | `styles/themes/messenger-75/variant.css` | XP caption, Tahoma, DP column on the right |

## Media layer (optional)

```
plugin/                      Millennium "v1" loose-file plugin (no build step)
  plugin.json                name, backendType = lua
  backend/main.lua           starts/stops helper (LuaJIT FFI CreateProcessW), get_endpoint() RPC
  .millennium/Dist/index.js  SharedJSContext bridge: WebSocket ⇄ BroadcastChannel
  bin/slm-media-helper.exe   built from helper/src by helper/build.ps1
helper/src/*.cs              GSMTC provider, loopback WebSocket server, JSON
scripts/core/media-model.js  provider-neutral model (tested)
scripts/modules/music.js     player + "♫ What I'm listening to"
styles/music/player.css      component styles (token-driven)
```

Why this shape: Millennium 3 plugin backends are LuaJIT processes that handle
one RPC at a time, so a long-lived media watcher cannot live in Lua without
blocking it. The helper does the event-driven work; Lua only launches it and
hands out its endpoint; the plugin frontend keeps a single connection for all
of Steam and fans out over the BroadcastChannel the theme already uses. The
theme never depends on the plugin. Details, protocol and security boundary:
[MEDIA.md](MEDIA.md).

## Adding a variant

1. Copy `styles/themes/messenger-75/variant.css` to
   `styles/themes/<name>/variant.css` and change tokens.
2. Add a value to the `Style` condition in `skin.json`.
3. `npm run validate`, then check it in Steam with `tools/dev/cdp.mjs reload`.
