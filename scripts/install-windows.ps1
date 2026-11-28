[CmdletBinding()]
param(
  [switch]$NoShortcutPatch
)

$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$RootDir = (Resolve-Path (Join-Path $ScriptDir '..')).Path
$PluginRoot = Join-Path $HOME '.gemini\config\plugins\antigravity-custom'
$SidecarDir = Join-Path $PluginRoot 'sidecars\daemon'
$DataDir = Join-Path $HOME '.gemini\antigravity\sidecar_data\antigravity-custom'
$ShortcutBackupPath = Join-Path $DataDir 'shortcuts-backup.json'

function Find-NodeExe {
  if ($env:ANTIGRAVITY_CUSTOM_NODE -and (Test-Path $env:ANTIGRAVITY_CUSTOM_NODE)) {
    return (Resolve-Path $env:ANTIGRAVITY_CUSTOM_NODE).Path
  }
  $cmd = Get-Command node.exe -ErrorAction SilentlyContinue
  if ($cmd) { return $cmd.Source }

  $candidates = @(
    "$env:ProgramFiles\nodejs\node.exe",
    "$env:LOCALAPPDATA\fnm_multishells\node.exe",
    "$env:APPDATA\fnm\aliases\default\node.exe",
    "$env:LOCALAPPDATA\Programs\nodejs\node.exe"
  )
  foreach ($c in $candidates) {
    if ($c -and (Test-Path $c)) { return (Resolve-Path $c).Path }
  }
  return $null
}

$NodeExe = Find-NodeExe
if (-not $NodeExe) {
  throw '[antigravity-custom] Node.js 22+ executable (node.exe) not found.'
}

$NodeVerRaw = (& $NodeExe --version).Trim()
$Major = [int]($NodeVerRaw.TrimStart('v').Split('.')[0])
if ($Major -lt 22) {
  throw "[antigravity-custom] Node.js 22+ is required, found $NodeVerRaw"
}

New-Item -ItemType Directory -Path $SidecarDir -Force | Out-Null
New-Item -ItemType Directory -Path $DataDir -Force | Out-Null

# Copy plugin manifest and generate Windows-native sidecar.json pointing directly to repo src/daemon.mjs
Copy-Item -Path (Join-Path $RootDir 'plugin.json') -Destination (Join-Path $PluginRoot 'plugin.json') -Force

$DaemonScript = (Resolve-Path (Join-Path $RootDir 'src\daemon.mjs')).Path
$SidecarConfig = [ordered]@{
  name = 'daemon'
  command = $NodeExe
  args = @($DaemonScript)
  restart_policy = 'on_failure'
}
$Utf8NoBom = New-Object System.Text.UTF8Encoding($false)
[System.IO.File]::WriteAllText(
  (Join-Path $SidecarDir 'sidecar.json'),
  ($SidecarConfig | ConvertTo-Json -Depth 4) + "`n",
  $Utf8NoBom
)

Write-Host "[antigravity-custom] Installed Windows plugin at: $PluginRoot"
Write-Host "[antigravity-custom] Sidecar target: $NodeExe $DaemonScript"

if (-not $NoShortcutPatch) {
  $ShortcutCandidates = @()
  $SearchRoots = @(
    (Join-Path $env:APPDATA 'Microsoft\Windows\Start Menu\Programs'),
    (Join-Path $env:USERPROFILE 'Desktop'),
    (Join-Path $env:APPDATA 'Microsoft\Internet Explorer\Quick Launch\User Pinned\TaskBar')
  )
  foreach ($dir in $SearchRoots) {
    if ($dir -and (Test-Path $dir)) {
      $found = Get-ChildItem -Path $dir -Filter '*Antigravity*.lnk' -Recurse -ErrorAction SilentlyContinue
      foreach ($item in $found) { $ShortcutCandidates += $item.FullName }
    }
  }

  $WshShell = New-Object -ComObject WScript.Shell
  $BackupEntries = @()
  $PatchedCount = 0

  foreach ($lnkPath in ($ShortcutCandidates | Select-Object -Unique)) {
    try {
      $sc = $WshShell.CreateShortcut($lnkPath)
      if ($sc.TargetPath -notmatch 'Antigravity\.exe$') { continue }
      $origArgs = [string]$sc.Arguments
      if ($origArgs -notmatch '--remote-debugging-port') {
        $BackupEntries += [ordered]@{
          path = $lnkPath
          originalArguments = $origArgs
        }
        $sc.Arguments = if ([string]::IsNullOrWhiteSpace($origArgs)) {
          '--remote-debugging-port=0'
        } else {
          "$origArgs --remote-debugging-port=0"
        }
        $sc.Save()
        $PatchedCount++
        Write-Host "[antigravity-custom] Added --remote-debugging-port=0 to shortcut: $lnkPath"
      }
    } catch {
      Write-Warning "[antigravity-custom] Could not update shortcut: $lnkPath ($($_.Exception.Message))"
    }
  }

  if ($BackupEntries.Count -gt 0 -and -not (Test-Path $ShortcutBackupPath)) {
    [System.IO.File]::WriteAllText(
      $ShortcutBackupPath,
      (ConvertTo-Json -InputObject @($BackupEntries) -Depth 4) + "`n",
      $Utf8NoBom
    )
  }

  if ($PatchedCount -eq 0) {
    Write-Host '[antigravity-custom] Shortcuts already include --remote-debugging-port or none found (cold-start auto-relay remains active).'
  }
}

Write-Host ''
Write-Host 'Next step (zero app.asar modification):'
Write-Host '  Launch Antigravity from your Start Menu / Desktop shortcut, or run:'
Write-Host "  powershell -NoProfile -ExecutionPolicy Bypass -File `"$RootDir\scripts\launch-windows.ps1`" -Relaunch"
