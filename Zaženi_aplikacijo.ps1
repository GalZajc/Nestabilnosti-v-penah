param(
	[switch]$VerifyOnly
)

$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)
Add-Type -AssemblyName System.Windows.Forms

$projectDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$url = 'http://127.0.0.1:3000/'
$healthUrl = 'http://127.0.0.1:3000/__princen_health'
$serverScript = Join-Path $projectDir 'serve-dist.mjs'
$outputDir = Join-Path $projectDir 'OUTPUT'
$stdoutLog = Join-Path $outputDir 'launcher-output.log'
$stderrLog = Join-Path $outputDir 'launcher-error.log'

function Test-PrincenServer {
	try {
		$response = Invoke-RestMethod -Uri $healthUrl -TimeoutSec 1
		return $response.app -eq 'parallelogram-shear-solver' -and $response.status -eq 'ok'
	} catch {
		return $false
	}
}

function Show-LauncherError([string]$message) {
	[System.Windows.Forms.MessageBox]::Show(
		$message,
		'Princenov model',
		[System.Windows.Forms.MessageBoxButtons]::OK,
		[System.Windows.Forms.MessageBoxIcon]::Error
	) | Out-Null
}

if (Test-PrincenServer) {
	if (-not $VerifyOnly) {
		Start-Process $url
	}
	exit 0
}

$occupied = Get-NetTCPConnection -LocalPort 3000 -State Listen -ErrorAction SilentlyContinue
if ($occupied) {
	Show-LauncherError 'Vrata 3000 uporablja drug program. Zapri ga in poskusi znova.'
	exit 1
}

$nodeCommand = Get-Command node.exe -ErrorAction SilentlyContinue
$nodePath = if ($nodeCommand) { $nodeCommand.Source } else { $null }
if (-not $nodePath) {
	$knownNodePaths = @(
		(Join-Path $env:ProgramFiles 'nodejs\node.exe'),
		(Join-Path $env:LOCALAPPDATA 'Programs\nodejs\node.exe')
	)
	$nodePath = $knownNodePaths | Where-Object { Test-Path -LiteralPath $_ } | Select-Object -First 1
}
if (-not $nodePath) {
	Show-LauncherError 'Aplikacije ni mogoče zagnati, ker Node.js ni nameščen ali ni v uporabniški poti PATH.'
	exit 1
}
if (-not (Test-Path -LiteralPath $serverScript)) {
	Show-LauncherError "Manjka zagonska datoteka:`n$serverScript"
	exit 1
}
if (-not (Test-Path -LiteralPath (Join-Path $projectDir 'dist\index.html'))) {
	Show-LauncherError 'Manjka zgrajena aplikacija dist\index.html. V projektu zaženi npm run build.'
	exit 1
}

New-Item -ItemType Directory -Path $outputDir -Force | Out-Null
$serverProcess = Start-Process `
	-FilePath $nodePath `
	-ArgumentList @("`"$serverScript`"") `
	-WorkingDirectory $projectDir `
	-WindowStyle Hidden `
	-RedirectStandardOutput $stdoutLog `
	-RedirectStandardError $stderrLog `
	-PassThru

for ($attempt = 0; $attempt -lt 80; $attempt++) {
	Start-Sleep -Milliseconds 250
	if (Test-PrincenServer) {
		if ($VerifyOnly) {
			Stop-Process -Id $serverProcess.Id -Force -ErrorAction SilentlyContinue
			Wait-Process -Id $serverProcess.Id -ErrorAction SilentlyContinue
		} else {
			Start-Process $url
		}
		exit 0
	}
	if ($serverProcess.HasExited) {
		break
	}
}

if (-not $serverProcess.HasExited) {
	Stop-Process -Id $serverProcess.Id -Force -ErrorAction SilentlyContinue
}
$details = if (Test-Path -LiteralPath $stderrLog) {
	(Get-Content -LiteralPath $stderrLog -Raw -Encoding UTF8).Trim()
} else {
	''
}
if (-not $details) {
	$details = 'Strežnik se v 20 sekundah ni odzval.'
}
Show-LauncherError "Aplikacije ni bilo mogoče zagnati.`n`n$details`n`nDnevnik:`n$stderrLog"
exit 1
