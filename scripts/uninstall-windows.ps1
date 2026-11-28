[CmdletBinding()]
param(
  [switch]$PurgeData
)

$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$RootDir = (Resolve-Path (Join-Path $ScriptDir '..')).Path
$PluginRoot = Join-Path $HOME '.gemini\config\plugins\antigravity-custom'
$DataDir = Join-Path $HOME '.gemini\antigravity\sidecar_data\antigravity-custom'
$PidFile = Join-Path $DataDir 'daemon.pid'
$ShortcutBackupPath = Join-Path $DataDir 'shortcuts-backup.json'

# 1. Remove manifests first so Antigravity does not auto-restart the sidecar
foreach ($manifest in @(
  (Join-Path $PluginRoot 'sidecars\daemon\sidecar.json'),
  (Join-Path $PluginRoot 'plugin.json')
)) {
  if (Test-Path $manifest) {
    Remove-Item -Path $manifest -Force -ErrorAction SilentlyContinue
  }
}

# 2. Stop daemon process so its working directory handle on sidecars\daemon is released
if (Test-Path $PidFile) {
  $OldPidRaw = (Get-Content -Path $PidFile -ErrorAction SilentlyContinue | Select-Object -First 1)
  if ($OldPidRaw -match '^\d+$') {
    Stop-Process -Id ([int]$OldPidRaw) -Force -ErrorAction SilentlyContinue
  }
  Remove-Item -Path $PidFile -Force -ErrorAction SilentlyContinue
}

Get-CimInstance Win32_Process -Filter "Name = 'node.exe'" -ErrorAction SilentlyContinue |
  Where-Object { $_.CommandLine -and $_.CommandLine -match 'antigravity-custom[\\/]+src[\\/]+daemon\.mjs' } |
  ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }

# 3. Restore any live Antigravity DOM immediately
$NodeCmd = Get-Command node.exe -ErrorAction SilentlyContinue
if ($NodeCmd) {
  try {
    & $NodeCmd.Source (Join-Path $RootDir 'src\cli.mjs') unmount 2>$null | Out-Null
  } catch {
    # Ignore if app is not running
  }
}

# 4. Remove plugin directory cleanly (retry briefly for Windows handle release)
if (Test-Path $PluginRoot) {
  for ($attempt = 0; $attempt -lt 8; $attempt++) {
    try {
      Remove-Item -Path $PluginRoot -Recurse -Force -ErrorAction Stop
      break
    } catch {
      if ($attempt -eq 7) { throw }
      Start-Sleep -Milliseconds 200
    }
  }
  Write-Host "[antigravity-custom] Removed plugin directory: $PluginRoot"
} else {
  Write-Host "[antigravity-custom] Plugin directory not present: $PluginRoot"
}

# 5. Restore shortcuts to original arguments
$WshShell = New-Object -ComObject WScript.Shell
$RestoredPaths = @{}

if (Test-Path $ShortcutBackupPath) {
  try {
    $Entries = Get-Content -Path $ShortcutBackupPath -Raw | ConvertFrom-Json
    if ($Entries -isnot [System.Collections.IEnumerable] -or $Entries -is [string]) {
      $Entries = @($Entries)
    }
    foreach ($entry in $Entries) {
      if ($entry.path -and (Test-Path $entry.path)) {
        $sc = $WshShell.CreateShortcut($entry.path)
        $sc.Arguments = [string]$entry.originalArguments
        $sc.Save()
        $RestoredPaths[$entry.path] = $true
        Write-Host "[antigravity-custom] Restored shortcut: $($entry.path)"
      }
    }
  } catch {
    Write-Warning "[antigravity-custom] Could not read shortcut backup: $($_.Exception.Message)"
  }
  Remove-Item -Path $ShortcutBackupPath -Force -ErrorAction SilentlyContinue
}

# Also strip --remote-debugging-port=0 from any remaining Antigravity shortcuts not covered by backup
$SearchRoots = @(
  (Join-Path $env:APPDATA 'Microsoft\Windows\Start Menu\Programs'),
  (Join-Path $env:USERPROFILE 'Desktop'),
  (Join-Path $env:APPDATA 'Microsoft\Internet Explorer\Quick Launch\User Pinned\TaskBar')
)
foreach ($dir in $SearchRoots) {
  if ($dir -and (Test-Path $dir)) {
    Get-ChildItem -Path $dir -Filter '*Antigravity*.lnk' -Recurse -ErrorAction SilentlyContinue | ForEach-Object {
      if ($RestoredPaths.ContainsKey($_.FullName)) { return }
      try {
        $sc = $WshShell.CreateShortcut($_.FullName)
        if ($sc.TargetPath -match 'Antigravity\.exe$' -and $sc.Arguments -match '--remote-debugging-port=0') {
          $cleaned = ($sc.Arguments -replace '(^|\s)--remote-debugging-port=0(\s|$)', ' ').Trim()
          $sc.Arguments = $cleaned
          $sc.Save()
          Write-Host "[antigravity-custom] Cleaned flag from shortcut: $($_.FullName)"
        }
      } catch {
        # Ignore
      }
    }
  }
}

if ($PurgeData -and (Test-Path $DataDir)) {
  Remove-Item -Path $DataDir -Recurse -Force
  Write-Host "[antigravity-custom] Removed local config data: $DataDir"
}

Write-Host '[antigravity-custom] Uninstalled cleanly. Antigravity.exe and app.asar were never modified.'
Write-Host 'Relaunch Antigravity normally to return to 100% stock state.'
