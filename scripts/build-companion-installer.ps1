param(
  [Parameter(Mandatory=$true)][string]$DependenciesCache,
  [Parameter(Mandatory=$true)][string]$NodeFolder,
  [Parameter(Mandatory=$true)][string]$BuildDirectory,
  [Parameter(Mandatory=$true)][string]$OutputDirectory,
  [switch]$DownloadVideoTools
)
$ErrorActionPreference='Stop'
$repo=Split-Path -Parent $PSScriptRoot
$source=Join-Path $repo 'tools/cs2-companion'
$manifest=Get-Content -LiteralPath (Join-Path $source 'windows/dependency-manifest.json') -Raw | ConvertFrom-Json
New-Item -ItemType Directory -Path $BuildDirectory,$DependenciesCache,$OutputDirectory -Force | Out-Null
foreach($entry in $manifest.PSObject.Properties) {
  if($DownloadVideoTools -and $entry.Name -in @('hlae','ffmpeg')) { continue }
  $dependency=$entry.Value
  $file=Join-Path $DependenciesCache $dependency.file
  if(-not(Test-Path -LiteralPath $file)) { Invoke-WebRequest $dependency.url -OutFile $file }
  # Veralteter Cache (Prüfsumme im Manifest geändert): einmal frisch laden, dann streng prüfen.
  elseif((Get-FileHash -LiteralPath $file -Algorithm SHA256).Hash -ine $dependency.sha256) { Remove-Item -LiteralPath $file -Force; Invoke-WebRequest $dependency.url -OutFile $file }
  if((Get-FileHash -LiteralPath $file -Algorithm SHA256).Hash -ine $dependency.sha256) { throw ('Checksum mismatch: '+$entry.Name+' (erwartet '+$dependency.sha256+', erhalten '+(Get-FileHash -LiteralPath $file -Algorithm SHA256).Hash.ToLowerInvariant()+')') }
  # Microsoft tauscht die Datei hinter aka.ms bei neuen Runtime-Versionen aus: zusätzlich die Microsoft-Signatur prüfen.
  if($entry.Name -eq 'vcruntime') {
    $signature=Get-AuthenticodeSignature -LiteralPath $file
    if($signature.Status -ne 'Valid' -or $signature.SignerCertificate.Subject -notmatch 'O=Microsoft Corporation') { throw ('vc_redist ist nicht gültig von Microsoft signiert: '+$signature.Status) }
  }
}
$seven=Join-Path $DependenciesCache '7zip/7z.exe'
if(-not(Test-Path -LiteralPath $seven)) { throw '7-Zip CLI aus der offiziellen Distribution im Cache unter 7zip/7z.exe bereitstellen.' }
$stage=Join-Path $BuildDirectory 'app'
if($DownloadVideoTools -and ((Test-Path -LiteralPath (Join-Path $stage 'tools/hlae')) -or (Test-Path -LiteralPath (Join-Path $stage 'tools/ffmpeg')))) { throw 'Für den Download-Installer einen frischen Build-Ordner verwenden.' }
if(Test-Path -LiteralPath (Join-Path $stage 'installation.json')) { throw 'Build-Ordner enthält eine eingerichtete Installation. Einen frischen Build-Ordner wählen.' }
New-Item -ItemType Directory -Path $stage,(Join-Path $stage 'tools') -Force | Out-Null
Copy-Item -Path (Join-Path $source '*.mjs') -Destination $stage -Force
Copy-Item -LiteralPath (Join-Path $source 'unpack-tools.ps1') -Destination $stage -Force
# Eigener Demo-Rewriter (Agenten-Tausch); die Release-Pipeline baut ihn vorher mit cargo.
$rewriter=Join-Path $source 'tecmon-demo-rewriter.exe'
if(Test-Path -LiteralPath $rewriter) { Copy-Item -LiteralPath $rewriter -Destination $stage -Force } else { Write-Warning 'tecmon-demo-rewriter.exe fehlt: Agenten-Tausch ist in diesem Paket nicht verfügbar.' }
Copy-Item -LiteralPath (Join-Path $source 'public') -Destination $stage -Recurse -Force
# Nur als Ressourcen der EXE gebraucht, nicht als Dateien.
foreach($name in @('desktop-bot.png','desktop-bot-3d.png','splash-logo.png')) {Remove-Item -LiteralPath (Join-Path $stage ('public/'+$name))}
# 3D-Modell als Datei (seit 0.62.0 nicht mehr in der EXE); figure-model.json nennt Größe und SHA-256.
New-Item -ItemType Directory -Path (Join-Path $stage 'figure-model') -Force | Out-Null
Copy-Item -LiteralPath (Join-Path $source 'windows/desktop-bot-model.zip') -Destination (Join-Path $stage 'figure-model/desktop-bot-model.zip') -Force
Copy-Item -LiteralPath (Join-Path $source 'figure-model.json') -Destination $stage -Force
Copy-Item -LiteralPath (Join-Path $repo 'tools/cs2-companion/figure-model-catalog.json') -Destination $stage -Force
New-Item -ItemType Directory -Path (Join-Path $stage 'figure-model') -Force | Out-Null
& node (Join-Path $repo 'scripts/assemble-base-models.mjs') (Join-Path $stage 'figure-model')
if($LASTEXITCODE -ne 0){throw 'Base model assembly failed'}
# Vollständiger Installer: Branding und Animationen lokal, ohne ersten Netzwerkabruf.
New-Item -ItemType Directory -Path (Join-Path $stage 'branding') -Force | Out-Null
Copy-Item -LiteralPath (Join-Path $source 'branding/TecMon-Branding-v3.json'),(Join-Path $source 'branding/TecMon-Motion-v4.json') -Destination (Join-Path $stage 'branding') -Force
Copy-Item -LiteralPath (Join-Path $source 'README.md'),(Join-Path $source 'windows/dependency-manifest.json'),(Join-Path $source 'windows/THIRD-PARTY-NOTICES.txt') -Destination $stage -Force
Copy-Item -LiteralPath (Join-Path $DependenciesCache 'vc_redist.x64.exe') -Destination (Join-Path $stage 'tools/vc_redist.x64.exe') -Force
New-Item -ItemType Directory -Path (Join-Path $stage 'runtime') -Force | Out-Null
Copy-Item -LiteralPath (Join-Path $NodeFolder 'node.exe'),(Join-Path $NodeFolder 'LICENSE') -Destination (Join-Path $stage 'runtime') -Force
if(-not $DownloadVideoTools) {
& $seven x (Join-Path $DependenciesCache 'hlae.zip') ('-o'+(Join-Path $stage 'tools/hlae')) -y | Out-Null
if($LASTEXITCODE -ne 0) { throw 'HLAE extraction failed.' }
& $seven x (Join-Path $DependenciesCache 'ffmpeg.zip') ('-o'+(Join-Path $BuildDirectory 'ffmpeg')) -y | Out-Null
if($LASTEXITCODE -ne 0) { throw 'FFmpeg extraction failed.' }
$ffmpeg=Get-ChildItem -LiteralPath (Join-Path $BuildDirectory 'ffmpeg') -Directory | Select-Object -First 1
$ffTarget=Join-Path $stage 'tools/ffmpeg'
New-Item -ItemType Directory -Path (Join-Path $ffTarget 'bin') -Force | Out-Null
Copy-Item -LiteralPath (Join-Path $ffmpeg.FullName 'bin/ffmpeg.exe'),(Join-Path $ffmpeg.FullName 'bin/ffprobe.exe') -Destination (Join-Path $ffTarget 'bin') -Force
Get-ChildItem -LiteralPath $ffmpeg.FullName -File | Copy-Item -Destination $ffTarget -Force
Copy-Item -LiteralPath (Join-Path $source 'windows/THIRD-PARTY-NOTICES.txt') -Destination (Join-Path $stage 'tools/ffmpeg/TECMON-SOURCE-NOTICE.txt') -Force
}
& (Join-Path $PSScriptRoot 'prepare-companion-desktop.ps1') -Stage $stage -Cache (Join-Path $BuildDirectory 'desktop-cache')
$compiler=Join-Path $env:WINDIR 'Microsoft.NET/Framework64/v4.0.30319/csc.exe'
$native=Join-Path $source 'windows/TecMon.cs'
$refs=@('/nologo','/target:winexe','/platform:x64','/optimize+','/r:System.Windows.Forms.dll','/r:System.Drawing.dll','/r:System.IO.Compression.dll','/r:System.IO.Compression.FileSystem.dll','/r:System.Web.Extensions.dll','/r:Microsoft.CSharp.dll')
$refs+=('/win32icon:'+(Join-Path $source 'windows/tecmon.ico'))
$refs+=('/resource:'+(Join-Path $source 'public/splash-logo.png')+',TecMonLogo')
$refs+=('/resource:'+(Join-Path $source 'public/desktop-bot.png')+',TecMonBot')
$refs+=('/resource:'+(Join-Path $source 'public/desktop-bot-3d.png')+',TecMonBot3D')
# Echtzeit-3D-Figur (High process): liegt seit 0.62.0 als Datei figure-model/desktop-bot-model.zip im Programmordner.
& $compiler @refs ('/out:'+(Join-Path $stage 'TecMon Companion.exe')) $native
if($LASTEXITCODE -ne 0) { throw 'Native launcher build failed.' }
Set-Content -LiteralPath (Join-Path $stage 'tecmon-app.marker') -Value 'TecMon Companion 0.3' -Encoding utf8
$payload=Join-Path $BuildDirectory 'payload.zip'
Add-Type -AssemblyName System.IO.Compression.FileSystem
if(Test-Path -LiteralPath $payload) { Remove-Item -LiteralPath $payload }
[IO.Compression.ZipFile]::CreateFromDirectory($stage,$payload,[IO.Compression.CompressionLevel]::Optimal,$false)
$version=(Get-Content -LiteralPath (Join-Path $repo 'package.json') -Raw|ConvertFrom-Json).version
$setup=Join-Path $OutputDirectory ('TecMon-Companion-Setup-'+$version+'.exe')
$temporarySetup=Join-Path $OutputDirectory ('TecMon-Setup-'+[guid]::NewGuid().ToString('N')+'.exe')
& $compiler @refs ('/out:'+$temporarySetup) ('/resource:'+$payload+',TecMonPayload') ('/resource:'+(Join-Path $source 'windows/THIRD-PARTY-NOTICES.txt')+',TecMonNotices') $native
if($LASTEXITCODE -ne 0) { throw 'Installer build failed.' }
Move-Item -LiteralPath $temporarySetup -Destination $setup -Force
Get-FileHash -LiteralPath $setup -Algorithm SHA256 | Format-List
Write-Output $setup
