<#
.SYNOPSIS
  Build the Steam Live Messenger media helper with the C# compiler that ships
  with Windows (.NET Framework 4.8). No SDK, NuGet or downloads needed.

.DESCRIPTION
  Output: plugin\bin\slm-media-helper.exe (Windows GUI subsystem, so it never
  opens a console window when Millennium starts it).
  References only in-box assemblies and the WinRT metadata in
  %WINDIR%\System32\WinMetadata (Windows 10 1809+ for Windows.Media.Control).
#>
[CmdletBinding()]
param([switch]$Console)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$fw = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319'
$csc = Join-Path $fw 'csc.exe'
$winmd = Join-Path $env:WINDIR 'System32\WinMetadata'
if (-not (Test-Path $csc)) { throw ".NET Framework 4.x compiler not found at $csc" }

$out = Join-Path $root 'plugin\bin\slm-media-helper.exe'
New-Item -ItemType Directory -Force (Split-Path $out) | Out-Null

$refs = @(
	(Join-Path $winmd 'Windows.Foundation.winmd'),
	(Join-Path $winmd 'Windows.Media.winmd'),
	(Join-Path $winmd 'Windows.Storage.winmd'),
	(Join-Path $fw 'System.Runtime.WindowsRuntime.dll'),
	(Join-Path $fw 'System.Runtime.InteropServices.WindowsRuntime.dll'),
	(Join-Path $fw 'System.Runtime.dll'),
	(Join-Path $fw 'System.Threading.Tasks.dll'),
	(Join-Path $fw 'System.Web.Extensions.dll'),
	(Join-Path $fw 'System.Core.dll')
)
foreach ($r in $refs) { if (-not (Test-Path $r)) { throw "missing reference $r" } }

$target = if ($Console) { 'exe' } else { 'winexe' }
$sources = Get-ChildItem (Join-Path $PSScriptRoot 'src') -Filter *.cs | ForEach-Object FullName
$argsList = @('/nologo', '/optimize+', "/target:$target", '/platform:anycpu', "/out:$out") + ($refs | ForEach-Object { "/r:$_" }) + $sources
& $csc @argsList
if ($LASTEXITCODE -ne 0) { throw "csc failed with exit code $LASTEXITCODE" }
$hash = (Get-FileHash $out -Algorithm SHA256).Hash.ToLower()
Write-Host ("built {0} ({1:N1} KiB) sha256 {2}" -f $out, ((Get-Item $out).Length / 1KB), $hash)
