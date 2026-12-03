# Known limitations (and why)

## Personal message
Steam has no personal/status message you can set or read for friends. The
header shows your current game instead, and contacts show Steam's rich
presence. The "Share a quick message" box is intentionally not imitated,
because a box that does nothing would be misleading.

## Nudge
**Local only.** The button shakes *your* conversation window and plays the
nudge sound. Delivering a nudge to the other person would need a protocol
both clients understand. Steam offers no supported, opt-in channel for that,
and sending a disguised control message (e.g. a magic string in chat) would
spam people who don't use this theme. So remote nudges are not implemented.
They would be reconsidered only if a legitimate, opt-in mechanism appears.

## Busy
Steam's *Do Not Disturb* is a local setting and isn't shared with friends, so
**Busy** is shown only for yourself. Friends appear as Online, Away (Steam's
Away/Snooze), Playing (in a game) or Offline.

## Notifications
Classic pop-ups appear in the bottom-right corner **of the Friends list
window**, only while that window exists (it can be minimised). Themes can't
create new desktop windows through a supported API, and Steam's own desktop
toasts are left as they are. You may see both; turn one off if you prefer.

## Sounds
The theme cannot silence Steam's built-in sounds. Turn off Steam's chat
sounds (Steam → Settings → Friends & Chat) to avoid hearing both. Sounds are
embedded as data: URIs because Millennium's theme file server does not serve
audio files.

## Emoticons
Display-only substitution in messages that contain plain text. Messages with
links, mentions, quotes or embeds are left untouched. Your friend sees
exactly what you typed (e.g. `:)`), with or without this theme.

## Contacts that share a name
Steam's list markup has no stable friend ID. The theme tells contacts apart by
display name plus avatar, which is fine in practice; two friends with the same
name *and* the same picture could share pop-up history.

## Not restyled yet
Steam's menus outside the friends UI (Library, Store, the Steam menu bar),
the group-chat settings and notification panels, the emoticon picker,
desktop toasts and the docked-chat layout keep Steam's own look. Contact
menus, profile hover cards and the dialogs opened from the friends UI are
themed since 0.3.1 (only the Invite dialog was checked live).

## Style button
The paint button saves the style through Millennium's settings API, which
it reaches through Steam's main UI window. If that API is not reachable
(another Millennium version), the style still changes for the current
session and the menu says where to save it (Millennium ▸ Themes ▸ ▾ ▸
Configure). Millennium itself only applies a changed setting after Steam's
UI reloads; the theme swaps its own stylesheet in every window instead.
Steam windows that don't load this theme (Library, Store) are not affected
by the style at all.

## Profile hover card
The card hides the profile's own mini-profile background (a video or image
chosen on the Steam profile): it is dark art made for Steam's dark card. The
animated avatar frame, badge and level stay. With a Steam frame the frame is
the decoration and presence shows in the name line; without one the picture
gets the presence ring.

## Group chats
Group chats get the light skin, message format, tabs and status bar, and
since 0.3 Steam's own group header and member list in the theme's colours,
but no display-picture column (there is no single contact to show).

The height of the "Group chats" section in the Friends list is Steam's own
setting (drag its title to resize). Steam shrinks it to the rooms' height
whenever you expand or drag it, so after using Evolution's compact rows the
2009 style can show a shorter section with a scrollbar until you drag the
title up again.

## Group initials in the 2009 list
Groups without a picture show two initials. In the 2009 and 7.5 styles they
look faint and blurred in the Friends list: Steam draws them as
gradient-filled text and the theme removes the gradient. Evolution and the
group-chat header draw them as plain text; the 2009 list was left as it was
so that style stays pixel-identical to the previous release.

## Fonts in Evolution
Evolution uses Windows 11's Segoe UI Variable (Text, Display and Small
optical sizes). On Windows 10 it falls back to Segoe UI, which has no
optical sizes but the same weights.

## Fonts
The theme names Segoe UI and Tahoma and relies on the operating system to
provide them (standard on Windows). Other systems fall back to Verdana /
sans-serif.

## Steam updates
Steam can rename classes at any time. Everything the theme depends on is
listed in [COMPATIBILITY.md](COMPATIBILITY.md); JavaScript features switch
themselves off when their anchors are missing, and the theme can always be
turned off from Millennium → Themes → Default.

## Music
- Needs the optional Media Bridge plugin and Windows 10 1809+ (Windows'
  media-session API). Linux support needs an MPRIS provider (planned).
- Only apps that publish a Windows media session appear. Tested: Spotify
  (Microsoft Store build) and Windows Media Player. Others are expected but
  unverified.
- "Previous" follows the app's own behaviour (Spotify restarts the song after
  a few seconds; press twice).
- **Friends' music is not shown.** There is no legitimate Steam channel for
  it; see [MEDIA.md](MEDIA.md#friends-music-remote-status-investigated-disabled).
- The helper listens on 127.0.0.1 only and requires a per-run token, but any
  program already running as your Windows user could read that token from
  your profile, just as it could read your other files. This is the same
  trust level as every desktop app you run.
- When Steam exits, Millennium ends the plugin process and the helper with
  it, which can leave `%LOCALAPPDATA%\SteamLiveMessenger\media-endpoint.json`
  (port and token of a helper that no longer runs) behind until the next
  start. On start the plugin trusts the file only if its process id is still
  running **and** that process is `slm-media-helper.exe`; otherwise it deletes
  the file and starts a new helper. (0.2.0 checked the id only, so an
  unrelated program that got the same id kept the music panel hidden; fixed
  in 0.2.1.)
