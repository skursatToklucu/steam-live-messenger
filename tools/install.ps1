<#
.SYNOPSIS
  Install Steam Live Messenger into Millennium's themes folder (Windows).

.DESCRIPTION
  - Finds Steam from the registry (HKCU\Software\Valve\Steam\SteamPath).
  - Checks that Millennium is installed (it never installs Millennium for you;
    see docs/INSTALL.md for the official installer).
  - Copies the theme to <Steam>\millennium\themes\steam-live-messenger, or with
    -Link creates a directory junction to this checkout for development.
  - Never touches other themes or Millennium's configuration. Activate the
    theme yourself in Steam: Millennium > Themes > Steam Live Messenger.

.PARAMETER Link           Junction to this folder instead of copying (live editing).
.PARAMETER Force          Replace an existing steam-live-messenger folder/junction.
.PARAMETER NoMediaBridge  Install only the theme, not the optional music plugin.

  The Media Bridge plugin goes to <Steam>\millennium\plugins\steam-live-messenger-media.
  Its helper (plugin\bin\slm-media-helper.exe) is built from helper\src with
  the compiler that ships with Windows if it isn't there yet. Enable the
  plugin yourself in Steam: Millennium > Plugins.
#>
[CmdletBinding()]
param([switch]$Link, [switch]$Force, [switch]$NoMediaBridge)

$ErrorActionPreference = 'Stop'
$repo = Split-Path -Parent $PSScriptRoot

$steam = (Get-ItemProperty 'HKCU:\Software\Valve\Steam' -ErrorAction SilentlyContinue).SteamPath
if (-not $steam) { $steam = 'C:\Program Files (x86)\Steam' }
$steam = [IO.Path]::GetFullPath($steam)
if (-not (Test-Path (Join-Path $steam 'steam.exe'))) { throw "Steam not found at $steam" }

$millennium = Join-Path $steam 'millennium'
if (-not (Test-Path (Join-Path $millennium 'lib\millennium.dll'))) {
	throw "Millennium is not installed in $steam. Install it first: https://docs.steambrew.app/users/getting-started/installation"
}

$themes = Join-Path $millennium 'themes'
New-Item -ItemType Directory -Force $themes | Out-Null
$target = Join-Path $themes 'steam-live-messenger'

if (Test-Path $target) {
	if (-not $Force) { throw "$target already exists. Re-run with -Force to replace it (only this theme's folder is touched)." }
	$item = Get-Item $target -Force
	if ($item.LinkType) { $item.Delete() } else { Remove-Item $target -Recurse -Force }
}

if ($Link) {
	New-Item -ItemType Junction -Path $target -Target $repo | Out-Null
	Write-Host "Linked $target -> $repo"
} else {
	New-Item -ItemType Directory $target | Out-Null
	foreach ($p in 'skin.json', 'friends.custom.css', 'friends.custom.js', 'styles', 'scripts', 'assets', 'LICENSE', 'THIRD_PARTY_NOTICES.md', 'README.md', 'CHANGELOG.md') {
		Copy-Item (Join-Path $repo $p) -Destination $target -Recurse
	}
	Write-Host "Copied theme to $target"
}
if (-not $NoMediaBridge) {
	$exe = Join-Path $repo 'plugin\bin\slm-media-helper.exe'
	if (-not (Test-Path $exe)) { & (Join-Path $repo 'helper\build.ps1') }
	$plugins = Join-Path $millennium 'plugins'
	New-Item -ItemType Directory -Force $plugins | Out-Null
	$ptarget = Join-Path $plugins 'steam-live-messenger-media'
	if (Test-Path $ptarget) {
		if (-not $Force) { throw "$ptarget already exists. Re-run with -Force to replace it." }
		$item = Get-Item $ptarget -Force
		if ($item.LinkType) { $item.Delete() } else { Remove-Item $ptarget -Recurse -Force }
	}
	$psource = Join-Path $repo 'plugin'
	if ($Link) {
		New-Item -ItemType Junction -Path $ptarget -Target $psource | Out-Null
		Write-Host "Linked $ptarget -> $psource"
	} else {
		New-Item -ItemType Directory $ptarget | Out-Null
		foreach ($p in 'plugin.json', 'backend', '.millennium', 'bin') { Copy-Item (Join-Path $psource $p) -Destination $ptarget -Recurse }
		Copy-Item (Join-Path $repo 'LICENSE') -Destination $ptarget
		Write-Host "Copied Media Bridge plugin to $ptarget"
	}
	Write-Host 'Enable it in Steam > Millennium > Plugins > "Steam Live Messenger: Media Bridge".'
}
Write-Host 'Now open Steam > Millennium > Themes and select "Steam Live Messenger".'
