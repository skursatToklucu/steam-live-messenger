// Minimal JSON writer (output) and a strict reader for small command
// messages (input). Media metadata is untrusted text: every string goes
// through Str(), which escapes control characters, quotes, backslashes and
// the HTML-sensitive characters < > & so the payload can never break out of
// a JSON string. MIT License.
using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Text;
using System.Web.Script.Serialization;

namespace SteamLiveMessenger.MediaHelper
{
    internal static class Json
    {
        const int MaxString = 512;

        public static string Str(string s)
        {
            if (s == null) return "null";
            if (s.Length > MaxString) s = s.Substring(0, MaxString);
            var sb = new StringBuilder(s.Length + 2);
            sb.Append('"');
            foreach (char c in s)
            {
                switch (c)
                {
                    case '"': sb.Append("\\\""); break;
                    case '\\': sb.Append("\\\\"); break;
                    case '\n': sb.Append("\\n"); break;
                    case '\r': sb.Append("\\r"); break;
                    case '\t': sb.Append("\\t"); break;
                    case '<': sb.Append("\\u003c"); break;
                    case '>': sb.Append("\\u003e"); break;
                    case '&': sb.Append("\\u0026"); break;
                    default:
                        if (c < 0x20 || c == (char)0x2028 || c == (char)0x2029) sb.Append("\\u").Append(((int)c).ToString("x4"));
                        else sb.Append(c);
                        break;
                }
            }
            sb.Append('"');
            return sb.ToString();
        }

        public static string Num(double d)
        {
            if (double.IsNaN(d) || double.IsInfinity(d)) return "0";
            return Math.Round(d, 3).ToString(CultureInfo.InvariantCulture);
        }

        public static string Num(long n) { return n.ToString(CultureInfo.InvariantCulture); }
        public static string Bool(bool b) { return b ? "true" : "false"; }

        public static string Arr(IEnumerable<string> items) { return "[" + string.Join(",", items) + "]"; }

        /// Obj("key", value, "key2", value2...) with already-encoded values.
        public static string Obj(params string[] kv)
        {
            var sb = new StringBuilder("{");
            for (int i = 0; i + 1 < kv.Length; i += 2)
            {
                if (i > 0) sb.Append(',');
                sb.Append(Str(kv[i])).Append(':').Append(kv[i + 1]);
            }
            return sb.Append('}').ToString();
        }

        /// Parse a small JSON object from a client. Returns null if invalid.
        public static Dictionary<string, object> ParseObject(string text)
        {
            if (text == null || text.Length > 4096) return null;
            try
            {
                var js = new JavaScriptSerializer { MaxJsonLength = 4096, RecursionLimit = 4 };
                return js.DeserializeObject(text) as Dictionary<string, object>;
            }
            catch (Exception) { return null; }
        }

        public static string GetString(Dictionary<string, object> o, string key)
        {
            object v;
            return o != null && o.TryGetValue(key, out v) ? v as string : null;
        }

        public static double GetNumber(Dictionary<string, object> o, string key)
        {
            object v;
            if (o == null || !o.TryGetValue(key, out v) || v == null) return double.NaN;
            try { return Convert.ToDouble(v, CultureInfo.InvariantCulture); } catch { return double.NaN; }
        }
    }

    internal static class Log
    {
        public static bool Verbose;
        public static void Debug(string msg) { if (Verbose) Console.Error.WriteLine("[slm-media] " + msg); }
    }
}
