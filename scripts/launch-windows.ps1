[CmdletBinding()]
param(
  [switch]$Relaunch,
  [int]$Port = 0
)

$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

$Candidates = @(
  $env:ANTIGRAVITY_EXE_PATH,
  (Join-Path $env:LOCALAPPDATA 'Programs\antigravity\Antigravity.exe'),
  (Join-Path $env:LOCALAPPDATA 'Programs\Antigravity\Antigravity.exe'),
  (Join-Path $env:ProgramFiles 'Antigravity\Antigravity.exe')
) | Where-Object { $_ -and (Test-Path $_) }

$ExePath = $Candidates | Select-Object -First 1
if (-not $ExePath) {
  throw '[antigravity-custom] Antigravity.exe not found. Set ANTIGRAVITY_EXE_PATH if installed in a custom directory.'
}

$MainProc = Get-CimInstance Win32_Process -Filter "Name = 'Antigravity.exe'" -ErrorAction SilentlyContinue |
  Where-Object { $_.CommandLine -notmatch '--type=' } |
  Select-Object -First 1

if ($MainProc) {
  if ($Relaunch) {
    Write-Host "[antigravity-custom] Requesting Antigravity (pid=$($MainProc.ProcessId)) to close gracefully..."
    $p = Get-Process -Id $MainProc.ProcessId -ErrorAction SilentlyContinue
    if ($p) { $null = $p.CloseMainWindow() }
    for ($i = 0; $i -lt 40; $i++) {
      if (-not (Get-Process -Id $MainProc.ProcessId -ErrorAction SilentlyContinue)) { break }
      Start-Sleep -Milliseconds 250
    }
    if (Get-Process -Id $MainProc.ProcessId -ErrorAction SilentlyContinue) {
      throw '[antigravity-custom] Antigravity is still running. Close it manually and re-run.'
    }
    Start-Sleep -Milliseconds 600
  } else {
    Write-Host "[antigravity-custom] Antigravity is already running (pid=$($MainProc.ProcessId))."
    Write-Host 'Close it first or pass -Relaunch.'
    exit 0
  }
}

Write-Host "[antigravity-custom] Launching $ExePath with --remote-debugging-port=$Port"
Start-Process -FilePath $ExePath -ArgumentList "--remote-debugging-port=$Port"
