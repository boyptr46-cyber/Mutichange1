# Buka profil pakai Google Chrome: tiap profil punya folder sesi sendiri.
param([Parameter(Mandatory=$true)][string]$Profile, [string]$Url = 'https://app.runwayml.com/signup')

$ErrorActionPreference = 'SilentlyContinue'
$log = Join-Path $PSScriptRoot 'run.log'
"=== buka profil chrome '$Profile' $(Get-Date -Format s) ===" | Out-File $log -Append

$chromePaths = @(
    "$env:ProgramFiles\Google\Chrome\Application\chrome.exe",
    "${env:ProgramFiles(x86)}\Google\Chrome\Application\chrome.exe",
    "$env:LOCALAPPDATA\Google\Chrome\Application\chrome.exe"
)
$chrome = $chromePaths | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $chrome) {
    $cmd = Get-Command chrome -ErrorAction SilentlyContinue
    if ($cmd) { $chrome = $cmd.Source }
}
if (-not $chrome) {
    'chrome.exe tidak ditemukan' | Out-File $log -Append
    Add-Type -AssemblyName PresentationFramework
    [System.Windows.MessageBox]::Show('Google Chrome tidak ditemukan di komputer ini.') | Out-Null
    exit
}

$profileDir = Join-Path $PSScriptRoot "profiles\$Profile\chrome"
New-Item -ItemType Directory -Force -Path $profileDir | Out-Null
New-Item -ItemType Directory -Force -Path (Join-Path $PSScriptRoot 'profiles') | Out-Null
Set-Content -Path (Join-Path $PSScriptRoot 'profiles\current.txt') -Value $Profile -NoNewline

# Profil Chrome terpisah + remote debugging untuk macro
$chromeArgs = @(
    "--user-data-dir=$profileDir",
    '--remote-debugging-port=9222',
    '--no-first-run',
    '--no-default-browser-check',
    $Url
)
Start-Process -FilePath $chrome -ArgumentList $chromeArgs
"profil chrome '$Profile' dibuka: $Url" | Out-File $log -Append

$macroFile = Join-Path $PSScriptRoot 'macros.json'
if (Test-Path $macroFile) {
    Start-Process powershell -WindowStyle Hidden -ArgumentList '-NoProfile','-ExecutionPolicy','Bypass','-File',(Join-Path $PSScriptRoot 'macro-runner.ps1')
}
