param(
    [string]$SourcePath = '.local/venue-import/vietnam-latest.osm.pbf',
    [switch]$Stage
)
$ErrorActionPreference = 'Stop'
$osmProjectRoot = Split-Path -Parent $PSScriptRoot
Push-Location -LiteralPath $osmProjectRoot
try {
    $osmSource = (Resolve-Path -LiteralPath $SourcePath).Path
    New-Item -ItemType Directory -Path (Join-Path $osmProjectRoot '.local/venue-import') -Force | Out-Null
    $osmWslRoot = (& wsl.exe -d Ubuntu -- wslpath -a ($osmProjectRoot.Replace('\','/'))).Trim()
    $osmWslSource = (& wsl.exe -d Ubuntu -- wslpath -a ($osmSource.Replace('\','/'))).Trim()
    if ($LASTEXITCODE -ne 0 -or -not $osmWslRoot.StartsWith('/mnt/') -or -not $osmWslSource.StartsWith('/mnt/')) { throw 'Could not resolve the local OSM extract in WSL.' }
    $osmOutput = & wsl.exe -d Ubuntu -- bash ($osmWslRoot + '/scripts/import-osm-vietnam.sh') $osmWslRoot $osmWslSource
    if ($LASTEXITCODE -ne 0) { throw 'OSM export failed.' }
    $osmTimestamp = [string]($osmOutput | Select-Object -Last 1)
    $osmTimestamp = $osmTimestamp.Trim()
    if ($osmTimestamp -notmatch '^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$') { throw 'OSM source timestamp is missing.' }
    $osmArguments = @('--experimental-strip-types','apps/web/scripts/import-venue-candidates.mjs','--input','.local/venue-import/sports.geojsonseq','--extract-at',$osmTimestamp)
    if ($Stage) { $osmArguments += '--apply' }
    & node @osmArguments
    if ($LASTEXITCODE -ne 0) { throw 'Venue candidate import failed.' }
} finally { Pop-Location }
