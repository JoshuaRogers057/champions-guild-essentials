# Sets every required mod in module.json to the version installed in your Foundry, then shows what changed.
#
#   .\tools\update-requirements.ps1                      update module.json from your installed mods
#   .\tools\update-requirements.ps1 -DryRun              only show what would change
#   .\tools\update-requirements.ps1 -Add monks-tokenbar  also start requiring another installed mod
#   .\tools\update-requirements.ps1 -Recommend torch     also start recommending another installed mod
#
# After running: test, add a "## <version>" section to CHANGELOG.md, then .\tools\release.ps1 -Version <version>.
param(
  [switch]$DryRun,
  [string[]]$Add = @(),
  [string[]]$Recommend = @(),
  [string]$DataPath = "$env:LOCALAPPDATA\FoundryVTT\Data",
  [string]$FoundryExe = "E:\Foundry\Foundry Virtual Tabletop\Foundry Virtual Tabletop.exe"
)
$ErrorActionPreference = "Stop"
$root = Split-Path $PSScriptRoot -Parent
$appPath = Join-Path (Split-Path $FoundryExe -Parent) "resources\app"
if (-not (Test-Path $FoundryExe)) { throw "Foundry not found at $FoundryExe - pass -FoundryExe <path to Foundry Virtual Tabletop.exe>." }

$scriptArgs = @((Join-Path $PSScriptRoot "update-requirements.mjs"), (Join-Path $root "module.json"), $DataPath, $appPath)
foreach ($id in $Add) { $scriptArgs += @("--add", $id) }
foreach ($id in $Recommend) { $scriptArgs += @("--recommend", $id) }
if ($DryRun) { $scriptArgs += "--dry-run" }

$env:ELECTRON_RUN_AS_NODE = "1"
try {
  # Electron prints nothing to the console unless its output is piped.
  & $FoundryExe @scriptArgs 2>&1 | Out-String | Write-Host
} finally {
  Remove-Item Env:\ELECTRON_RUN_AS_NODE -ErrorAction SilentlyContinue
}
