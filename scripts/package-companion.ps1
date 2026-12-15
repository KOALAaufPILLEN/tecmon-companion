param([string]$NodeExe, [string]$NodeLicense)
$ErrorActionPreference = 'Stop'
$repo = Split-Path -Parent $PSScriptRoot
$packageRoot = Join-Path ([IO.Path]::GetTempPath()) ('tecmon-package-' + [guid]::NewGuid().ToString('N'))
$stage = Join-Path $packageRoot 'TecMon-Companion'
New-Item -ItemType Directory -Path $stage -Force | Out-Null
# Include every local service module, matching the installer; new features must not be omitted.
Copy-Item -Path (Join-Path $repo 'tools/cs2-companion/*.mjs') -Destination $stage
Copy-Item -LiteralPath (Join-Path $repo 'tools/cs2-companion/Start-TecMon.cmd'),(Join-Path $repo 'tools/cs2-companion/README.md'),(Join-Path $repo 'tools/cs2-companion/unpack-tools.ps1') -Destination $stage
Copy-Item -LiteralPath (Join-Path $repo 'tools/cs2-companion/public') -Destination $stage -Recurse
Copy-Item -LiteralPath (Join-Path $repo 'tools/cs2-companion/windows') -Destination $stage -Recurse
Copy-Item -LiteralPath (Join-Path $repo 'tools/cs2-companion/figure-model.json') -Destination $stage
Copy-Item -LiteralPath (Join-Path $repo 'tools/cs2-companion/figure-model-catalog.json') -Destination $stage -Force
New-Item -ItemType Directory -Path (Join-Path $stage 'figure-model') -Force | Out-Null
Copy-Item -LiteralPath (Join-Path $repo 'tools/cs2-companion/windows/desktop-bot-model.zip') -Destination (Join-Path $stage 'figure-model/desktop-bot-model.zip') -Force
& node (Join-Path $repo 'scripts/assemble-base-models.mjs') (Join-Path $stage 'figure-model')
if($LASTEXITCODE -ne 0){throw 'Base model assembly failed'}
if ($NodeExe -or $NodeLicense) {
  if (-not ($NodeExe -and $NodeLicense)) { throw 'NodeExe und NodeLicense zusammen angeben.' }
  New-Item -ItemType Directory -Path (Join-Path $stage 'runtime') | Out-Null
  Copy-Item -LiteralPath $NodeExe -Destination (Join-Path $stage 'runtime/node.exe')
  Copy-Item -LiteralPath $NodeLicense -Destination (Join-Path $stage 'runtime/LICENSE')
}
$downloads = Join-Path $repo 'public/downloads'
New-Item -ItemType Directory -Path $downloads -Force | Out-Null
$zip = Join-Path $downloads 'tecmon-cs2-companion.zip'
Compress-Archive -LiteralPath $stage -DestinationPath $zip -Force
Write-Output $zip
# The uniquely named temporary staging directory is intentionally retained for inspection.
