# Steam markup the theme depends on

Verified against the live Steam client build **1794536281** (November 2026,
Chrome 126) with Millennium **3.6.3**, Windows 11, Turkish UI.

When Steam changes its markup, start here. JavaScript selectors live in
[`scripts/core/compat.js`](../scripts/core/compat.js); CSS uses the same names.

## Window detection

| What | How | Used by |
| --- | --- | --- |
| Friends & chat windows | `html.friendsui-container` | `skin.json` patch, every CSS rule |
| Friends list content | `.friendlist` | JS boot |
| Chat content | `.multiChatDialog` | JS boot |
| Window title | **not used**; titles are localised | — |

## Friends list

| Purpose | Selector | Notes |
| --- | --- | --- |
| Header | `.friendListHeaderContainer`, `.TitleBar.chatTitleBar` (absolute drag region) | |
| You | `.currentUserContainer.{online,ingame,offline}` | away = `.avatarHolder.awayOrSnooze` inside |
| Do Not Disturb | `.currentUserContainer .SVGIcon_DoNotDisturb` | only for yourself |
| Status menu button | `.currentUserContainer .statusAndName .ContextMenuButton` | the CSS enlarges its hit area |
| Search | `.TabSearchButton`, `input.friendSearchInput` | |
| Add contact | `.friendListButton.addFriendButton` | |
| Groups | `.friendGroup.{gameGroup,onlineFriends,offlineFriends}`, `.groupName`, `.groupCount(.collapsed)`, `.ExpandPlusMinus` | |
| Contact row | `.friendlistListContainer .friend.{online,ingame,offline,awayOrSnooze}` | |
| Row parts | `.avatarHolder`, `img.avatar`, `.labelHolder`, `.statusAndName`, `.playerName`, `.richPresenceContainer`, `.richPresenceLabel(.gameName)` | `.labelHolder` has opacity .5 for away contacts in stock Steam |
| Unread | `.unreadFriend`, `.FriendMessageCount` | |
| Group chats | `.FriendsListChatSection`, `.ChatRoomListGroupItem`, `.ChatRoomListGroupItem_header`, `.chatRoomName`, `.ChatRoomGroupAvatar(.Small)`, `.ChatRoomMultiFriendAvatar(.Small)`, `.ChatRoomGroupAvatar_initials`, `.createChatRoomButton` | initials are gradient-clipped text with a transparent fill |
| Group chats collapse | `.ToggleGroupChatList` (Steam's button), `.FriendsListChatSection.Collapsed`, `.groupChatSectionTitle` inside `.voiceRoomDragBar` | Steam stores the list height inline on `.chatRoomListContainer` (`height`/`max-height`; `0` when collapsed); the title bar is also a resize handle |
| Row transform | `.friendStatusHover { transform: scale(1) rotateX(1deg) }` in Steam's `sp.css` | removed in Evolution: it forces grey (non-ClearType) text |
| Footer | `.friendListFooter` | toolbar host |
| Profile hover card | `.HoverPosition.miniProfileHover`, `.miniProfileHoverInner.miniProfile`, `.miniProfileContent`, `.miniProfileVideoBackgroundContainer` / `.miniProfileBackground(Blur)`, `.miniProfileHeader`, `.miniProfilePlayer.{online,ingame,offline,awayOrSnooze}`, `.playerAvatar` (`img.avatar`, animated `img.Frame`, `.avatarStatus`), `.persona`, `.personaName`, `.miniProfileBottom.miniProfileBackdropBlur`, `.miniProfileFeaturedContainer`, `.featuredTitle`, `.featuredSubTitle`, `.friendPlayerLevel.lvl_N`, `.mutualFriends` | rendered inside the Friends / chat document |

## Popup windows opened from the friends UI

Menus and dialogs are separate windows. Their `<html>` has no
`friendsui-container`, their `<body>` does, and Millennium loads the theme
there. Styles therefore start from `body.friendsui-container`.

| Purpose | Selector | Notes |
| --- | --- | --- |
| Status menu (inside the Friends window) | `html.friendsui-container .contextMenu.ContextMenuPosition`, `.contextMenuItem.menuChecked`, `.personaContextMenuItem`, `.DNDCheckBox`, `.DialogCheckbox` | items have a second description line; sized by content |
| Style button → Millennium | `window.opener` chain up to Steam's main UI window; `Millennium.callServerMethod('core', 'Core_ChangeCondition', { theme, newData, condition: 'Style' })`; Millennium's injected links have `id="millennium-injected"` | Millennium keeps the old style until a UI reload, so the theme swaps `styles/themes/<style>/variant.css` itself |
| Contact menu window | `body.ContextMenuPopupBody.friendsui-container` | Steam's other menus have `body.ContextMenuPopupBody.DesktopUI` and are not matched |
| Menu parts | `.contextMenu`, `.contextMenuContents.friendsContextMenu`, `.contextMenuItem`, `.contextMenuItem.SubMenu` (`.Label`, `.Arrow`), `.ContextMenuSeparator` | Steam sizes the window to the measured menu: items stay 27 px |
| Dialog window | `body.ModalDialogBody.friendsui-container`, `.TitleBar .closeButton`, `.ModalPosition` | |
| Dialog parts | `.DialogContent`, `.DialogHeader`, `.DialogBody`, `.DialogBodyText`, `.DialogHighlight`, `.DialogLabel`, `.FriendPicker`, `.DialogFooter`, `.DialogButton.{Primary,Secondary,Disabled}` | Steam's generic dialog building blocks |

## Chat windows

| Purpose | Selector | Notes |
| --- | --- | --- |
| Tabs | `.ChatTabs`, `.chatTabSetContainer`, `.ChatTab(.Active)`, `.ChatTabContent_Friend`, `.ChatTabContent_ChatRoom`, `.chatTabSelector` | the overflow menu appears in narrow windows |
| Conversation | `.chatDialogs > .chatWindow` (one per tab; inactive ones are empty) | `.chatWindow` also has `.MultiUserChat` for 1:1 chats, so 1:1 vs group comes from the tab type |
| History | `.chatHistory`, `.ChatMessageBlock`, `.ChatSpeaker(.isCurrentUser)`, `.speakerName`, `.speakerTimeStamp`, `.msg(.isCurrentUser)`, `.msgText > span[bbcode-text]`, `.msg.timeDivision` | |
| Typing | `.FriendChatTypingNotification(.FriendIsTyping)` | |
| Composer | `.chatEntry`, `form.chatEntryControls` (inset shadow), `.chatTextarea`, `.chatSubmitButton[type=submit]`, `input[type=file]` | Steam sets `flex: 0 1 0%` on the toolbar buttons |
| Composer actions | `.chatEntryActionsContainer`, `.EmoticonPickerButton`, `.EmbedButton`, `.ChatMessageEntryVoice(.Disabled)`, `.VoiceToggle` | |
| Invite | `.inviteAnotherFriendButton` | |
| Group header | `.chatHeader.titleBarContainer`, `.chatRoomGroupHeader`, `.chatRoomGroupHeaderName`, `.chatRoomGroupHeaderTagline`, `.chatRoomButton.{ManageNotifications,InviteToGroupChat,GroupChatSettings}` | the 2×2 member mosaic positions its pictures absolutely inside a 2 px border |
| Member list | `.MemberListColumn`, `.MemberListOptionsContainer`, `.MemberListOption.ToggleMemberListView`, `input.friendSearchInput`, `.groupMemberList`, `.groupNameLabel`, `.groupMemberList .friend` (`.avatarHolder`, `.avatarStatus`, `.avatarFrame`, `.rankIcon`) | |
| Message hover pop-up | `.msg.MsgWithAddon .Addons`, `.AddReactionIcon` | the container also has a hashed class; only `.Addons` is used |
| Jump to latest | `.ScrollToBottomButton span` | |
| Voice button | `.chatEntry .VoiceToggle`, `.VoiceToggleIconCtn` | icon sat 10 px low in group chats |

## Avatars

`https://avatars.<cdn>.steamstatic.com/<40-hex>[_medium|_full].jpg`. The
theme requests `_full` (184 px) for large display pictures and falls back to
the original URL, then to a placeholder.

## Test matrix

| Steam build | Millennium | OS | Result |
| --- | --- | --- | --- |
| 1794536281 | 3.6.3 | Windows 11 26300 | ✅ see [TESTING.md](TESTING.md) |

Please add a row (via pull request or issue) when you test another build.

## Media Bridge (music)

| Dependency | Version tested | Notes |
| --- | --- | --- |
| Millennium plugin loader | 3.6.3 | loose-file ("v1") plugin: `plugin.json`, `backend/main.lua`, `.millennium/Dist/index.js` |
| Millennium RPC from frontend | `Millennium.callServerMethod` | marked deprecated in favour of compiled "starlight" plugins but present in 3.6.3; the only call is `get_endpoint` |
| Lua backend | LuaJIT FFI (`CreateProcessW`, `OpenProcess`, `GetExitCodeProcess`, `TerminateProcess`) | Windows only |
| Windows API | `Windows.Media.Control` (GSMTC) | Windows 10 1809+ / Windows 11 |
| .NET | Framework 4.8 (in-box) | helper built with `%WINDIR%\Microsoft.NET\Framework64\v4.0.30319\csc.exe` |
| Steam UI → helper | `WebSocket('ws://127.0.0.1:<port>')` from `https://steamloopback.host` | allowed by Steam's CEF (Chrome 126) |
| Friends window anchors | `.friendListHeaderContainer`, `.currentUserContainer`, `.currentUserContainer .labelHolder` | player is inserted after the header; ♫ line appended to the label holder |
