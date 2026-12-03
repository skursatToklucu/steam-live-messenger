// Steam Live Messenger media helper — entry point.
//
//   slm-media-helper.exe --probe
//       Print the current media sessions as JSON and exit (diagnostics).
//   slm-media-helper.exe --serve [--parent-pid N] [--verbose]
//       Run the loopback WebSocket bridge until the parent process exits.
//   slm-media-helper.exe --command <action> [--session <AUMID>]
//       Run one transport command (play|pause|toggle|next|previous) and exit.
//
// No administrator rights, no network beyond 127.0.0.1, no disk writes other
// than the endpoint file in %LOCALAPPDATA%\SteamLiveMessenger (deleted on
// exit), no logs, no listening history. MIT License.
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Security.Cryptography;
using System.Text;
using System.Threading;
using System.Threading.Tasks;

namespace SteamLiveMessenger.MediaHelper
{
    internal static class Program
    {
        const string Version = "1.0.1";

        [MTAThread]
        static int Main(string[] args)
        {
            Log.Verbose = args.Contains("--verbose");
            try
            {
                if (args.Contains("--probe")) return Probe().GetAwaiter().GetResult();
                if (args.Contains("--command")) return Command(Arg(args, "--command"), Arg(args, "--session")).GetAwaiter().GetResult();
                if (args.Contains("--serve")) return Serve(Arg(args, "--parent-pid"));
                Console.Error.WriteLine("usage: slm-media-helper --probe | --serve [--parent-pid N] | --command <action> [--session id]");
                return 2;
            }
            catch (Exception ex)
            {
                Console.Error.WriteLine("[slm-media] fatal: " + ex.Message);
                return 1;
            }
        }

        static string Arg(string[] args, string name)
        {
            int i = Array.IndexOf(args, name);
            return i >= 0 && i + 1 < args.Length ? args[i + 1] : null;
        }

        static async Task<int> Probe()
        {
            var provider = new MediaProvider();
            var done = new TaskCompletionSource<bool>();
            provider.StateChanged += json => done.TrySetResult(true);
            await provider.StartAsync();
            await Task.WhenAny(done.Task, Task.Delay(1500));
            Console.WriteLine(provider.LastStateJson ?? "{\"type\":\"state\",\"sessions\":[],\"current\":null}");
            return 0;
        }

        static async Task<int> Command(string action, string session)
        {
            var provider = new MediaProvider();
            var ready = new TaskCompletionSource<bool>();
            provider.StateChanged += json => ready.TrySetResult(true);
            await provider.StartAsync();
            await Task.WhenAny(ready.Task, Task.Delay(1500));
            if (session == null)
            {
                var m = System.Text.RegularExpressions.Regex.Match(provider.LastStateJson ?? "", "\"current\":\"([^\"]*)\"");
                session = m.Success ? m.Groups[1].Value.Replace("\\\\", "\\") : null;
            }
            var result = await provider.CommandAsync(session, action, double.NaN);
            Console.WriteLine(result);
            return result == "ok" ? 0 : 3;
        }

        static int Serve(string parentPid)
        {
            bool created;
            using (var mutex = new Mutex(true, @"Local\SteamLiveMessenger.MediaHelper", out created))
            {
                if (!created) { Log.Debug("another helper is already running"); return 0; }

                var token = NewToken();
                var server = new WebSocketServer(token);
                var provider = new MediaProvider();
                var exit = new ManualResetEventSlim(false);

                provider.ArtworkAdded += art =>
                {
                    foreach (var c in server.Clients) SendArtwork(server, c, art);
                };
                provider.StateChanged += json => server.Broadcast(json);

                server.ClientConnected += c =>
                {
                    var _ = server.SendText(c, Json.Obj("type", Json.Str("hello"), "version", Json.Str(Version)));
                    SendCurrent(server, provider, c);
                };
                server.MessageReceived += (c, text) => { var _ = OnMessage(server, provider, c, text); };

                server.Start();
                provider.StartAsync().GetAwaiter().GetResult();

                var endpointFile = EndpointPath();
                WriteEndpoint(endpointFile, server.Port, token);
                Log.Debug("listening on 127.0.0.1:" + server.Port);

                // Exit with the parent (Millennium's plugin process), or on Ctrl+C.
                int pid;
                if (int.TryParse(parentPid, out pid))
                {
                    try
                    {
                        var parent = Process.GetProcessById(pid);
                        parent.EnableRaisingEvents = true;
                        parent.Exited += (s, e) => exit.Set();
                        if (parent.HasExited) exit.Set();
                    }
                    catch (ArgumentException) { exit.Set(); }
                }
                Console.CancelKeyPress += (s, e) => { e.Cancel = true; exit.Set(); };

                exit.Wait();
                server.Stop();
                try { File.Delete(endpointFile); } catch { }
                return 0;
            }
        }

        static void SendCurrent(WebSocketServer server, MediaProvider provider, WsClient c)
        {
            var state = provider.LastStateJson;
            if (state == null) return;
            foreach (System.Text.RegularExpressions.Match m in System.Text.RegularExpressions.Regex.Matches(state, "\"artwork\":\"([0-9a-f]{16})\""))
            {
                var art = provider.GetArtwork(m.Groups[1].Value);
                if (art != null) SendArtwork(server, c, art);
            }
            var _ = server.SendText(c, state);
        }

        static void SendArtwork(WebSocketServer server, WsClient c, Artwork art)
        {
            lock (c.SentArtwork)
            {
                if (c.SentArtwork.Contains(art.Key)) return;
                c.SentArtwork.Add(art.Key);
                if (c.SentArtwork.Count > 32) c.SentArtwork.Clear();
            }
            var _ = server.SendText(c, Json.Obj("type", Json.Str("artwork"), "key", Json.Str(art.Key), "mime", Json.Str(art.Mime),
                "data", "\"" + Convert.ToBase64String(art.Data) + "\""));
        }

        static async Task OnMessage(WebSocketServer server, MediaProvider provider, WsClient c, string text)
        {
            var msg = Json.ParseObject(text);
            var type = Json.GetString(msg, "type");
            if (type == "hello") { lock (c.SentArtwork) c.SentArtwork.Clear(); SendCurrent(server, provider, c); return; }
            if (type != "command") return;
            var id = Json.GetString(msg, "id") ?? "";
            var result = await provider.CommandAsync(Json.GetString(msg, "session"), Json.GetString(msg, "action"), Json.GetNumber(msg, "position"));
            await server.SendText(c, Json.Obj("type", Json.Str("result"), "id", Json.Str(id.Length > 64 ? id.Substring(0, 64) : id), "result", Json.Str(result)));
        }

        static string NewToken()
        {
            var bytes = new byte[32];
            using (var rng = RandomNumberGenerator.Create()) rng.GetBytes(bytes);
            return Convert.ToBase64String(bytes).TrimEnd('=').Replace('+', '-').Replace('/', '_');
        }

        static string EndpointPath()
        {
            var dir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "SteamLiveMessenger");
            Directory.CreateDirectory(dir);
            return Path.Combine(dir, "media-endpoint.json");
        }

        static void WriteEndpoint(string file, int port, string token)
        {
            var json = Json.Obj("version", Json.Str(Version), "port", Json.Num(port), "token", Json.Str(token),
                "pid", Json.Num(Process.GetCurrentProcess().Id));
            var tmp = file + ".tmp";
            File.WriteAllText(tmp, json, new UTF8Encoding(false));
            if (File.Exists(file)) File.Delete(file);
            File.Move(tmp, file);
        }
    }
}
