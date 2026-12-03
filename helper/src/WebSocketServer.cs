// Loopback-only WebSocket server (RFC 6455 subset) for the media helper.
//
// Security boundary (see ../README.md):
//  - binds 127.0.0.1 only, on a random port chosen by the OS
//  - the HTTP upgrade must carry the 256-bit session token (?token=…) and
//    Origin: https://steamloopback.host (Steam's UI); anything else gets 403
//  - client frames are limited to 4 KiB text messages; at most 4 clients
//  - no other HTTP endpoints exist
// MIT License.
using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Net;
using System.Net.Sockets;
using System.Security.Cryptography;
using System.Text;
using System.Threading;
using System.Threading.Tasks;

namespace SteamLiveMessenger.MediaHelper
{
    internal sealed class WsClient
    {
        public TcpClient Tcp;
        public Stream Stream;
        public readonly SemaphoreSlim SendLock = new SemaphoreSlim(1, 1);
        public readonly HashSet<string> SentArtwork = new HashSet<string>();
    }

    internal sealed class WebSocketServer
    {
        const string Guid = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11";
        const string AllowedOrigin = "https://steamloopback.host";
        const int MaxClients = 4;
        const int MaxMessage = 4096;

        readonly TcpListener listener = new TcpListener(IPAddress.Loopback, 0);
        readonly string token;
        readonly List<WsClient> clients = new List<WsClient>();
        readonly object gate = new object();

        public event Action<WsClient> ClientConnected;
        public event Action<WsClient, string> MessageReceived;

        public WebSocketServer(string token) { this.token = token; }

        public int Port { get { return ((IPEndPoint)listener.LocalEndpoint).Port; } }

        public void Start()
        {
            listener.Start(4);
            var _ = AcceptLoop();
        }

        public void Stop()
        {
            try { listener.Stop(); } catch { }
            lock (gate) { foreach (var c in clients) try { c.Tcp.Close(); } catch { } clients.Clear(); }
        }

        async Task AcceptLoop()
        {
            while (true)
            {
                TcpClient tcp;
                try { tcp = await listener.AcceptTcpClientAsync(); }
                catch (Exception) { return; } // listener stopped
                var _ = Handle(tcp);
            }
        }

        async Task Handle(TcpClient tcp)
        {
            var client = new WsClient { Tcp = tcp };
            try
            {
                tcp.NoDelay = true;
                var stream = tcp.GetStream();
                client.Stream = stream;
                if (!await HandshakeAsync(stream)) { tcp.Close(); return; }
                lock (gate)
                {
                    if (clients.Count >= MaxClients) { tcp.Close(); return; }
                    clients.Add(client);
                }
                var h = ClientConnected;
                if (h != null) h(client);
                await ReadLoop(client);
            }
            catch (Exception ex) { Log.Debug("client error: " + ex.Message); }
            finally
            {
                lock (gate) clients.Remove(client);
                try { tcp.Close(); } catch { }
            }
        }

        async Task<bool> HandshakeAsync(Stream stream)
        {
            // Read the HTTP request head (max 8 KiB).
            var buf = new byte[8192];
            int len = 0;
            while (true)
            {
                if (len == buf.Length) return false;
                int n = await stream.ReadAsync(buf, len, buf.Length - len);
                if (n <= 0) return false;
                len += n;
                if (Encoding.ASCII.GetString(buf, 0, len).Contains("\r\n\r\n")) break;
            }
            var head = Encoding.ASCII.GetString(buf, 0, len);
            var lines = head.Split(new[] { "\r\n" }, StringSplitOptions.None);
            var request = lines[0].Split(' ');
            var headers = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
            foreach (var line in lines.Skip(1))
            {
                int i = line.IndexOf(':');
                if (i > 0) headers[line.Substring(0, i).Trim()] = line.Substring(i + 1).Trim();
            }

            string key, origin, upgrade;
            headers.TryGetValue("Sec-WebSocket-Key", out key);
            headers.TryGetValue("Origin", out origin);
            headers.TryGetValue("Upgrade", out upgrade);
            string path = request.Length > 1 ? request[1] : "";
            string givenToken = null;
            int q = path.IndexOf("?token=", StringComparison.Ordinal);
            if (q >= 0) givenToken = Uri.UnescapeDataString(path.Substring(q + 7).Split('&')[0]);

            bool ok = request[0] == "GET" && key != null && "websocket".Equals(upgrade, StringComparison.OrdinalIgnoreCase)
                && AllowedOrigin.Equals(origin, StringComparison.Ordinal) && FixedTimeEquals(givenToken, token);
            if (!ok)
            {
                var deny = Encoding.ASCII.GetBytes("HTTP/1.1 403 Forbidden\r\nContent-Length: 0\r\nConnection: close\r\n\r\n");
                await stream.WriteAsync(deny, 0, deny.Length);
                Log.Debug("rejected connection (origin=" + origin + ")");
                return false;
            }
            string accept;
            using (var sha = SHA1.Create()) accept = Convert.ToBase64String(sha.ComputeHash(Encoding.ASCII.GetBytes(key + Guid)));
            var resp = Encoding.ASCII.GetBytes("HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: " + accept + "\r\n\r\n");
            await stream.WriteAsync(resp, 0, resp.Length);
            return true;
        }

        static bool FixedTimeEquals(string a, string b)
        {
            if (a == null || b == null || a.Length != b.Length) return false;
            int diff = 0;
            for (int i = 0; i < a.Length; i++) diff |= a[i] ^ b[i];
            return diff == 0;
        }

        async Task ReadLoop(WsClient c)
        {
            var header = new byte[2];
            var message = new MemoryStream();
            while (true)
            {
                if (!await ReadExact(c.Stream, header, 2)) return;
                bool fin = (header[0] & 0x80) != 0;
                int opcode = header[0] & 0x0F;
                bool masked = (header[1] & 0x80) != 0;
                long length = header[1] & 0x7F;
                if (!masked) return; // clients must mask (RFC 6455)
                if (length == 126) { var ext = new byte[2]; if (!await ReadExact(c.Stream, ext, 2)) return; length = (ext[0] << 8) | ext[1]; }
                else if (length == 127) return; // never needed for our small messages
                if (length + message.Length > MaxMessage) return;
                var mask = new byte[4];
                if (!await ReadExact(c.Stream, mask, 4)) return;
                var payload = new byte[length];
                if (length > 0 && !await ReadExact(c.Stream, payload, (int)length)) return;
                for (int i = 0; i < payload.Length; i++) payload[i] ^= mask[i % 4];

                if (opcode == 0x8) { await SendFrame(c, 0x8, new byte[0]); return; }          // close
                if (opcode == 0x9) { await SendFrame(c, 0xA, payload); continue; }              // ping → pong
                if (opcode == 0xA) continue;                                                     // pong
                if (opcode == 0x1 || opcode == 0x0) message.Write(payload, 0, payload.Length);
                else return;                                                                     // binary: not used
                if (!fin) continue;
                var text = Encoding.UTF8.GetString(message.ToArray());
                message.SetLength(0);
                var h = MessageReceived;
                if (h != null) h(c, text);
            }
        }

        static async Task<bool> ReadExact(Stream s, byte[] buf, int count)
        {
            int off = 0;
            while (off < count)
            {
                int n = await s.ReadAsync(buf, off, count - off);
                if (n <= 0) return false;
                off += n;
            }
            return true;
        }

        public Task SendText(WsClient c, string text) { return SendFrame(c, 0x1, Encoding.UTF8.GetBytes(text)); }

        public void Broadcast(string text)
        {
            WsClient[] all;
            lock (gate) all = clients.ToArray();
            foreach (var c in all) { var _ = SendText(c, text); }
        }

        public WsClient[] Clients { get { lock (gate) return clients.ToArray(); } }

        static async Task SendFrame(WsClient c, int opcode, byte[] payload)
        {
            await c.SendLock.WaitAsync();
            try
            {
                var head = new List<byte> { (byte)(0x80 | opcode) };
                if (payload.Length < 126) head.Add((byte)payload.Length);
                else if (payload.Length <= 0xFFFF) { head.Add(126); head.Add((byte)(payload.Length >> 8)); head.Add((byte)payload.Length); }
                else
                {
                    head.Add(127);
                    for (int i = 7; i >= 0; i--) head.Add((byte)((long)payload.Length >> (8 * i)));
                }
                var h = head.ToArray();
                await c.Stream.WriteAsync(h, 0, h.Length);
                await c.Stream.WriteAsync(payload, 0, payload.Length);
            }
            catch (Exception ex) { Log.Debug("send failed: " + ex.Message); try { c.Tcp.Close(); } catch { } }
            finally { c.SendLock.Release(); }
        }
    }
}
