--[[
  Steam Live Messenger — Media Bridge (Millennium plugin backend, LuaJIT)

  Responsibilities, and nothing else:
    1. start bin/slm-media-helper.exe hidden (CreateProcessW, CREATE_NO_WINDOW),
       passing this process id so the helper exits together with the plugin;
    2. hand the frontend the helper's loopback endpoint (port + session token)
       read from %LOCALAPPDATA%\SteamLiveMessenger\media-endpoint.json;
    3. stop the helper on unload.

  No network calls and no media data pass through Lua. The only file it
  changes is the endpoint file, which it deletes when the helper that wrote
  it no longer runs.
  MIT License.
]]

local logger = require("logger")
local millennium = require("millennium")
local ffi = require("ffi")

ffi.cdef [[
typedef struct {
  unsigned long cb; void* lpReserved; void* lpDesktop; void* lpTitle;
  unsigned long dwX, dwY, dwXSize, dwYSize, dwXCountChars, dwYCountChars, dwFillAttribute, dwFlags;
  unsigned short wShowWindow, cbReserved2; void* lpReserved2; void* hStdInput; void* hStdOutput; void* hStdError;
} SLM_STARTUPINFOW;
typedef struct { void* hProcess; void* hThread; unsigned long dwProcessId, dwThreadId; } SLM_PROCESS_INFORMATION;
int CreateProcessW(const uint16_t* app, uint16_t* cmd, void* pa, void* ta, int inherit, unsigned long flags,
                   void* env, const uint16_t* cwd, SLM_STARTUPINFOW* si, SLM_PROCESS_INFORMATION* pi);
int MultiByteToWideChar(unsigned int cp, unsigned long flags, const char* s, int n, uint16_t* w, int wn);
int WideCharToMultiByte(unsigned int cp, unsigned long flags, const uint16_t* w, int wn, char* s, int n,
                        const char* defchar, int* used);
unsigned long GetCurrentProcessId(void);
void* OpenProcess(unsigned long access, int inherit, unsigned long pid);
int GetExitCodeProcess(void* h, unsigned long* code);
int QueryFullProcessImageNameW(void* h, unsigned long flags, uint16_t* name, unsigned long* size);
int TerminateProcess(void* h, unsigned int code);
int CloseHandle(void* h);
unsigned long GetLastError(void);
]]

local k32 = ffi.C
local CP_UTF8 = 65001
local CREATE_NO_WINDOW = 0x08000000
local PROCESS_QUERY_LIMITED_INFORMATION = 0x1000
local STILL_ACTIVE = 259
local HELPER_EXE = "slm-media-helper.exe"

local helper = nil -- { handle = <HANDLE>, pid = number }

local function wide(s)
  local n = k32.MultiByteToWideChar(CP_UTF8, 0, s, -1, nil, 0)
  local buf = ffi.new("uint16_t[?]", n)
  k32.MultiByteToWideChar(CP_UTF8, 0, s, -1, buf, n)
  return buf
end

local function plugin_dir()
  local src = debug.getinfo(1, "S").source:gsub("^@", "")
  return (src:gsub("[/\\]backend[/\\]main%.lua$", ""))
end

local function endpoint_file()
  local base = os.getenv("LOCALAPPDATA") or ""
  return base .. "\\SteamLiveMessenger\\media-endpoint.json"
end

local function read_endpoint()
  local f = io.open(endpoint_file(), "rb")
  if not f then return nil end
  local text = f:read("*a")
  f:close()
  if not text or #text > 4096 then return nil end
  local pid = tonumber(text:match('"pid":(%d+)'))
  if not pid then return nil end
  return text, pid
end

-- Full path of a process's executable, as UTF-8 (nil if Windows won't say).
local function image_path(h)
  local cap = 1024
  local buf = ffi.new("uint16_t[?]", cap)
  local len = ffi.new("unsigned long[1]", cap)
  if k32.QueryFullProcessImageNameW(h, 0, buf, len) == 0 then return nil end
  local n = k32.WideCharToMultiByte(CP_UTF8, 0, buf, len[0], nil, 0, nil, nil)
  if n <= 0 then return nil end
  local out = ffi.new("char[?]", n)
  k32.WideCharToMultiByte(CP_UTF8, 0, buf, len[0], out, n, nil, nil)
  return ffi.string(out, n)
end

-- True only if `pid` is running AND is a media helper. Process ids are
-- reused by Windows, so a live id alone could belong to any program after
-- Steam was closed (the helper ends with the plugin process and can't
-- always remove its endpoint file).
local function helper_alive(pid)
  local h = k32.OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, 0, pid)
  if h == nil then return false end
  local code = ffi.new("unsigned long[1]")
  local ok = k32.GetExitCodeProcess(h, code) ~= 0 and code[0] == STILL_ACTIVE
  if ok then
    local path = image_path(h)
    local name = path and path:match("[^\\/]+$")
    ok = name ~= nil and name:lower() == HELPER_EXE
  end
  k32.CloseHandle(h)
  return ok
end

local function start_helper()
  local exe = plugin_dir() .. "\\bin\\" .. HELPER_EXE
  local f = io.open(exe, "rb")
  if not f then
    logger:error("media helper not found: " .. exe)
    return false
  end
  f:close()

  local cmd = string.format('"%s" --serve --parent-pid %d', exe, tonumber(k32.GetCurrentProcessId()))
  local si = ffi.new("SLM_STARTUPINFOW")
  si.cb = ffi.sizeof(si)
  local pi = ffi.new("SLM_PROCESS_INFORMATION")
  local ok = k32.CreateProcessW(wide(exe), wide(cmd), nil, nil, 0, CREATE_NO_WINDOW, nil, nil, si, pi)
  if ok == 0 then
    logger:error("could not start media helper, error " .. tonumber(k32.GetLastError()))
    return false
  end
  k32.CloseHandle(pi.hThread)
  helper = { handle = pi.hProcess, pid = tonumber(pi.dwProcessId) }
  logger:info("media helper started, pid " .. helper.pid)
  return true
end

local function ensure_helper()
  local text, pid = read_endpoint()
  if pid and helper_alive(pid) then return end
  if helper and helper_alive(helper.pid) then return end -- starting up
  if text then
    -- Left behind by a helper that is gone: drop it so nobody connects to a
    -- dead port, then start a fresh helper (it writes a new file).
    os.remove(endpoint_file())
    logger:info("removed stale media endpoint (pid " .. pid .. " is not a media helper)")
  end
  start_helper()
end

-- RPC called by the frontend: returns the endpoint JSON, or "" while the
-- helper is still starting (the frontend retries with back-off).
function get_endpoint()
  local text, pid = read_endpoint()
  if text and helper_alive(pid) then return text end
  ensure_helper()
  return ""
end

local function on_load()
  millennium.ready() -- first, as Millennium asks: never delay Steam's start-up
  ensure_helper()
end

local function on_unload()
  if helper then
    k32.TerminateProcess(helper.handle, 0)
    k32.CloseHandle(helper.handle)
    helper = nil
    os.remove(endpoint_file()) -- the helper can't clean up after TerminateProcess
  end
end

return {
  on_load = on_load,
  on_unload = on_unload,
}
