<#
.SYNOPSIS
  Remove Steam Live Messenger (theme and optional Media Bridge plugin).

.DESCRIPTION
  Removes only:
    <Steam>\millennium\themes\steam-live-messenger
    <Steam>\millennium\plugins\steam-live-messenger-media
    %LOCALAPPDATA%\SteamLiveMessenger   (the media helper's endpoint file)
  Junctions are unlinked, never followed. Other themes, plugins, Millennium
  itself and its configuration are left alone.

  First pick "Default" in Steam > Millennium > Themes and disable the plugin in
  Millennium > Plugins (or quit Steam), so Steam's original look returns
  immediately and the helper isn't running. If you skip that, Millennium falls
  back to the default theme on the next start because the folders are gone.
#>
[CmdletBinding(SupportsShouldProcess)]
param()

$ErrorActionPreference = 'Stop'
$steam = (Get-ItemProperty 'HKCU:\Software\Valve\Steam' -ErrorAction SilentlyContinue).SteamPath
if (-not $steam) { $steam = 'C:\Program Files (x86)\Steam' }
$root = Join-Path ([IO.Path]::GetFullPath($steam)) 'millennium'
$targets = @(
	(Join-Path $root 'themes\steam-live-messenger'),
	(Join-Path $root 'plugins\steam-live-messenger-media')
)

if (Get-Process slm-media-helper -ErrorAction SilentlyContinue) {
	throw 'The media helper is running. Disable the Media Bridge plugin (Millennium > Plugins) or quit Steam first.'
}

foreach ($target in $targets) {
	if (-not (Test-Path $target)) { Write-Host "Nothing to remove at $target."; continue }
	$item = Get-Item $target -Force
	if ($PSCmdlet.ShouldProcess($target, 'Remove')) {
		if ($item.LinkType) { $item.Delete(); Write-Host "Unlinked $target (the linked source folder was not touched)." }
		else { Remove-Item $target -Recurse -Force; Write-Host "Removed $target." }
	}
}

$state = Join-Path $env:LOCALAPPDATA 'SteamLiveMessenger'
if ((Test-Path $state) -and $PSCmdlet.ShouldProcess($state, 'Remove')) {
	Remove-Item $state -Recurse -Force
	Write-Host "Removed $state."
}
Write-Host 'Restart Steam (or reload it from Millennium) to finish.'
