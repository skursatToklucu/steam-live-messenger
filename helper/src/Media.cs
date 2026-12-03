// Steam Live Messenger media helper — Windows GSMTC provider.
//
// Wraps Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager:
// keeps one subscription per media session, turns WinRT events into
// debounced snapshots, reads artwork into a small bounded cache and executes
// transport commands only when the session reports the capability.
//
// C# 5 / .NET Framework 4.8 so it builds with the compiler that ships with
// Windows (see ../build.ps1). MIT License.
using System;
using System.Collections.Generic;
using System.Linq;
using System.Security.Cryptography;
using System.Threading;
using System.Threading.Tasks;
using Windows.Media.Control;
using Windows.Storage.Streams;

namespace SteamLiveMessenger.MediaHelper
{
    internal sealed class SessionSnapshot
    {
        public string Id;            // SourceAppUserModelId (stable per app)
        public string App;           // friendly name
        public string Kind;          // spotify | mediaplayer | browser | applemusic | vlc | other
        public string Title, Artist, Album, AlbumArtist;
        public string Status;        // playing | paused | stopped | changing | opened | closed
        public bool CanPlay, CanPause, CanToggle, CanNext, CanPrevious, CanSeek;
        public double PositionMs, StartMs, EndMs, Rate;
        public long UpdatedAtMs;     // unix ms when Position was sampled
        public string ArtworkKey;    // null when no artwork
    }

    internal sealed class Artwork
    {
        public string Key, Mime;
        public byte[] Data;
    }

    internal sealed class MediaProvider
    {
        const int ArtworkCacheSize = 8;
        const int MaxArtworkBytes = 768 * 1024;
        const int DebounceMs = 120;

        readonly object gate = new object();
        GlobalSystemMediaTransportControlsSessionManager manager;
        readonly Dictionary<string, GlobalSystemMediaTransportControlsSession> sessions = new Dictionary<string, GlobalSystemMediaTransportControlsSession>();
        readonly Dictionary<string, SessionSnapshot> snapshots = new Dictionary<string, SessionSnapshot>();
        readonly LinkedList<Artwork> artworks = new LinkedList<Artwork>(); // most recent first
        Timer debounce;
        string currentId;
        long seq;

        /// Fired (on a worker thread) with a new state JSON when anything changed.
        public event Action<string> StateChanged;
        /// Fired when a new artwork entered the cache.
        public event Action<Artwork> ArtworkAdded;

        public string LastStateJson { get; private set; }

        public async Task StartAsync()
        {
            manager = await WinRt.AsTask(GlobalSystemMediaTransportControlsSessionManager.RequestAsync());
            manager.SessionsChanged += (s, e) => { var _ = SyncSessionsAsync(); };
            manager.CurrentSessionChanged += (s, e) => Schedule();
            await SyncSessionsAsync();
        }

        async Task SyncSessionsAsync()
        {
            var live = manager.GetSessions().ToList();
            var liveIds = new HashSet<string>(live.Select(x => x.SourceAppUserModelId));
            var added = new List<GlobalSystemMediaTransportControlsSession>();
            lock (gate)
            {
                foreach (var id in sessions.Keys.ToList())
                {
                    if (!liveIds.Contains(id)) { sessions.Remove(id); snapshots.Remove(id); }
                }
                foreach (var s in live)
                {
                    if (sessions.ContainsKey(s.SourceAppUserModelId)) continue;
                    sessions[s.SourceAppUserModelId] = s;
                    added.Add(s);
                }
            }
            foreach (var s in added)
            {
                var session = s;
                session.MediaPropertiesChanged += (x, e) => { var _ = RefreshAsync(session, true); };
                session.PlaybackInfoChanged += (x, e) => { var _ = RefreshAsync(session, false); };
                session.TimelinePropertiesChanged += (x, e) => { var _ = RefreshAsync(session, false); };
                await RefreshAsync(session, true);
            }
            Schedule();
        }

        async Task RefreshAsync(GlobalSystemMediaTransportControlsSession session, bool withProperties)
        {
            try
            {
                string id = session.SourceAppUserModelId;
                SessionSnapshot snap;
                lock (gate)
                {
                    if (!sessions.ContainsKey(id)) return;
                    if (!snapshots.TryGetValue(id, out snap))
                    {
                        snap = new SessionSnapshot { Id = id, App = AppNames.Friendly(id), Kind = AppNames.Kind(id) };
                        snapshots[id] = snap;
                        withProperties = true;
                    }
                }

                var info = session.GetPlaybackInfo();
                var timeline = session.GetTimelineProperties();
                GlobalSystemMediaTransportControlsSessionMediaProperties props = null;
                if (withProperties) props = await WinRt.AsTask(session.TryGetMediaPropertiesAsync());
                string artworkKey = null;
                bool readArtwork = false;
                if (props != null)
                {
                    readArtwork = props.Thumbnail != null;
                    if (readArtwork) artworkKey = await ReadArtworkAsync(props.Thumbnail);
                }

                lock (gate)
                {
                    if (props != null)
                    {
                        snap.Title = props.Title;
                        snap.Artist = props.Artist;
                        snap.Album = props.AlbumTitle;
                        snap.AlbumArtist = props.AlbumArtist;
                        snap.ArtworkKey = artworkKey;
                    }
                    if (info != null)
                    {
                        snap.Status = StatusName(info.PlaybackStatus);
                        var c = info.Controls;
                        snap.CanPlay = c.IsPlayEnabled;
                        snap.CanPause = c.IsPauseEnabled;
                        snap.CanToggle = c.IsPlayPauseToggleEnabled;
                        snap.CanNext = c.IsNextEnabled;
                        snap.CanPrevious = c.IsPreviousEnabled;
                        snap.CanSeek = c.IsPlaybackPositionEnabled;
                        snap.Rate = info.PlaybackRate.HasValue ? info.PlaybackRate.Value : 1.0;
                    }
                    if (timeline != null)
                    {
                        snap.StartMs = timeline.StartTime.TotalMilliseconds;
                        snap.EndMs = timeline.EndTime.TotalMilliseconds;
                        snap.PositionMs = timeline.Position.TotalMilliseconds;
                        snap.UpdatedAtMs = timeline.LastUpdatedTime.ToUnixTimeMilliseconds();
                        if (snap.UpdatedAtMs <= 0) snap.UpdatedAtMs = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds();
                    }
                }
                Schedule();
            }
            catch (Exception ex)
            {
                // A media app closing mid-call throws COMException; the next
                // SessionsChanged event cleans up.
                Log.Debug("refresh failed: " + ex.Message);
            }
        }

        async Task<string> ReadArtworkAsync(IRandomAccessStreamReference reference)
        {
            try
            {
                using (var stream = await WinRt.AsTask(reference.OpenReadAsync()))
                {
                    if (stream.Size == 0 || stream.Size > MaxArtworkBytes) return null;
                    var bytes = new byte[stream.Size];
                    using (var reader = new DataReader(stream))
                    {
                        await WinRt.AsTask(reader.LoadAsync((uint)stream.Size));
                        reader.ReadBytes(bytes);
                    }
                    string key;
                    using (var sha = SHA1.Create()) key = BitConverter.ToString(sha.ComputeHash(bytes)).Replace("-", "").Substring(0, 16).ToLowerInvariant();
                    string mime = Sniff(bytes, stream.ContentType);
                    if (mime == null) return null;
                    Artwork art = null;
                    lock (gate)
                    {
                        var existing = artworks.FirstOrDefault(a => a.Key == key);
                        if (existing != null) { artworks.Remove(existing); artworks.AddFirst(existing); return key; }
                        art = new Artwork { Key = key, Mime = mime, Data = bytes };
                        artworks.AddFirst(art);
                        while (artworks.Count > ArtworkCacheSize) artworks.RemoveLast();
                    }
                    var h = ArtworkAdded;
                    if (h != null) h(art);
                    return key;
                }
            }
            catch (Exception ex)
            {
                Log.Debug("artwork failed: " + ex.Message);
                return null;
            }
        }

        // Only well-known image formats are forwarded (metadata is untrusted).
        static string Sniff(byte[] b, string declared)
        {
            if (b.Length > 3 && b[0] == 0xFF && b[1] == 0xD8 && b[2] == 0xFF) return "image/jpeg";
            if (b.Length > 8 && b[0] == 0x89 && b[1] == 0x50 && b[2] == 0x4E && b[3] == 0x47) return "image/png";
            if (b.Length > 12 && b[0] == 0x52 && b[1] == 0x49 && b[2] == 0x46 && b[3] == 0x46 && b[8] == 0x57 && b[9] == 0x45 && b[10] == 0x42 && b[11] == 0x50) return "image/webp";
            if (b.Length > 6 && b[0] == 0x47 && b[1] == 0x49 && b[2] == 0x46) return "image/gif";
            if (b.Length > 2 && b[0] == 0x42 && b[1] == 0x4D) return "image/bmp";
            return null;
        }

        public Artwork GetArtwork(string key)
        {
            lock (gate) return artworks.FirstOrDefault(a => a.Key == key);
        }

        void Schedule()
        {
            lock (gate)
            {
                if (debounce == null) debounce = new Timer(_ => Publish(), null, DebounceMs, Timeout.Infinite);
                else debounce.Change(DebounceMs, Timeout.Infinite);
            }
        }

        void Publish()
        {
            string json;
            lock (gate)
            {
                try { var cur = manager.GetCurrentSession(); currentId = cur == null ? null : cur.SourceAppUserModelId; }
                catch { currentId = null; }
                var body = Json.Obj(
                    "sessions", Json.Arr(snapshots.Values.OrderBy(s => s.Id).Select(SessionJson)),
                    "current", Json.Str(currentId));
                if (LastStateJson != null && LastStateJson.EndsWith(body)) return; // nothing changed
                seq++;
                json = Json.Obj("type", Json.Str("state"), "seq", Json.Num(seq)).TrimEnd('}') + "," + body.Substring(1);
                LastStateJson = json;
            }
            var h = StateChanged;
            if (h != null) h(json);
        }

        static string SessionJson(SessionSnapshot s)
        {
            return Json.Obj(
                "id", Json.Str(s.Id), "app", Json.Str(s.App), "kind", Json.Str(s.Kind),
                "title", Json.Str(s.Title), "artist", Json.Str(s.Artist), "album", Json.Str(s.Album), "albumArtist", Json.Str(s.AlbumArtist),
                "status", Json.Str(s.Status),
                "controls", Json.Obj("play", Json.Bool(s.CanPlay), "pause", Json.Bool(s.CanPause), "toggle", Json.Bool(s.CanToggle),
                    "next", Json.Bool(s.CanNext), "previous", Json.Bool(s.CanPrevious), "seek", Json.Bool(s.CanSeek)),
                "timeline", Json.Obj("position", Json.Num(s.PositionMs), "start", Json.Num(s.StartMs), "end", Json.Num(s.EndMs),
                    "rate", Json.Num(s.Rate), "updatedAt", Json.Num(s.UpdatedAtMs)),
                "artwork", Json.Str(s.ArtworkKey));
        }

        static string StatusName(GlobalSystemMediaTransportControlsSessionPlaybackStatus st)
        {
            switch (st)
            {
                case GlobalSystemMediaTransportControlsSessionPlaybackStatus.Playing: return "playing";
                case GlobalSystemMediaTransportControlsSessionPlaybackStatus.Paused: return "paused";
                case GlobalSystemMediaTransportControlsSessionPlaybackStatus.Stopped: return "stopped";
                case GlobalSystemMediaTransportControlsSessionPlaybackStatus.Changing: return "changing";
                case GlobalSystemMediaTransportControlsSessionPlaybackStatus.Opened: return "opened";
                default: return "closed";
            }
        }

        /// Run a transport command if the session supports it.
        public async Task<string> CommandAsync(string sessionId, string action, double positionMs)
        {
            GlobalSystemMediaTransportControlsSession s;
            SessionSnapshot snap;
            lock (gate)
            {
                if (sessionId == null || !sessions.TryGetValue(sessionId, out s)) return "no-session";
                snapshots.TryGetValue(sessionId, out snap);
            }
            if (snap == null) return "no-session";
            try
            {
                bool ok;
                switch (action)
                {
                    case "play": if (!snap.CanPlay) return "unsupported"; ok = await WinRt.AsTask(s.TryPlayAsync()); break;
                    case "pause": if (!snap.CanPause) return "unsupported"; ok = await WinRt.AsTask(s.TryPauseAsync()); break;
                    case "toggle":
                        if (snap.CanToggle) ok = await WinRt.AsTask(s.TryTogglePlayPauseAsync());
                        else if (snap.Status == "playing" && snap.CanPause) ok = await WinRt.AsTask(s.TryPauseAsync());
                        else if (snap.CanPlay) ok = await WinRt.AsTask(s.TryPlayAsync());
                        else return "unsupported";
                        break;
                    case "next": if (!snap.CanNext) return "unsupported"; ok = await WinRt.AsTask(s.TrySkipNextAsync()); break;
                    case "previous": if (!snap.CanPrevious) return "unsupported"; ok = await WinRt.AsTask(s.TrySkipPreviousAsync()); break;
                    case "seek":
                        if (!snap.CanSeek || double.IsNaN(positionMs) || positionMs < 0) return "unsupported";
                        ok = await WinRt.AsTask(s.TryChangePlaybackPositionAsync((long)(positionMs * TimeSpan.TicksPerMillisecond)));
                        break;
                    default: return "unknown-action";
                }
                return ok ? "ok" : "refused";
            }
            catch (Exception ex)
            {
                Log.Debug("command failed: " + ex.Message);
                return "error";
            }
        }
    }

    internal static class AppNames
    {
        // Friendly names for well-known AppUserModelIds. Anything else falls
        // back to the id itself (".exe" removed), shown as plain text.
        public static string Kind(string id)
        {
            string s = (id ?? "").ToLowerInvariant();
            if (s.Contains("spotify")) return "spotify";
            if (s.Contains("zunemusic") || s.Contains("wmplayer") || s.Contains("mediaplayer")) return "mediaplayer";
            if (s.Contains("applemusic") || s.Contains("itunes")) return "applemusic";
            if (s.Contains("vlc")) return "vlc";
            if (s.Contains("chrome") || s.Contains("msedge") || s.Contains("firefox") || s.Contains("opera") || s.Contains("brave") || s.Contains("vivaldi")) return "browser";
            return "other";
        }

        public static string Friendly(string id)
        {
            string s = (id ?? "").ToLowerInvariant();
            if (s.Contains("spotify")) return "Spotify";
            if (s.Contains("zunemusic") || s.Contains("mediaplayer")) return "Media Player";
            if (s.Contains("wmplayer")) return "Windows Media Player";
            if (s.Contains("applemusic")) return "Apple Music";
            if (s.Contains("itunes")) return "iTunes";
            if (s.Contains("vlc")) return "VLC";
            if (s.Contains("msedge")) return "Microsoft Edge";
            if (s.Contains("chrome")) return "Google Chrome";
            if (s.Contains("firefox")) return "Firefox";
            if (s.Contains("opera")) return "Opera";
            if (s.Contains("brave")) return "Brave";
            if (s.Contains("vivaldi")) return "Vivaldi";
            string name = id ?? "";
            int bang = name.LastIndexOf('!');
            if (bang >= 0) name = name.Substring(bang + 1);
            if (name.EndsWith(".exe", StringComparison.OrdinalIgnoreCase)) name = name.Substring(0, name.Length - 4);
            return name.Length > 40 ? name.Substring(0, 40) : name;
        }
    }
}
