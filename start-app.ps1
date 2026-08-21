param(
	[switch]$VerifyOnly
)

$launcher = Get-ChildItem -LiteralPath $PSScriptRoot -Filter '*aplikacijo.ps1' |
	Where-Object { $_.Name -ne $MyInvocation.MyCommand.Name } |
	Select-Object -First 1

if (-not $launcher) {
	Add-Type -AssemblyName System.Windows.Forms
	[System.Windows.Forms.MessageBox]::Show(
		'Manjka glavni zaganjalnik aplikacije.',
		'Princenov model',
		[System.Windows.Forms.MessageBoxButtons]::OK,
		[System.Windows.Forms.MessageBoxIcon]::Error
	) | Out-Null
	exit 1
}

& $launcher.FullName -VerifyOnly:$VerifyOnly
exit $LASTEXITCODE
