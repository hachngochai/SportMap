# Start the preinstalled local stack in Ubuntu WSL, then run SportMap in this terminal.
$ErrorActionPreference = 'Stop'
$projectPath = Split-Path -Parent $PSScriptRoot
Push-Location -LiteralPath $projectPath
try {
    if (-not (Test-Path -LiteralPath '.local/supabase/supabase' -PathType Leaf)) {
        throw 'The WSL Supabase CLI is missing. See the local setup section in README.md.'
    }
    # Probe an actual loopback listener; stale Windows socket/TIME_WAIT records are not listeners.
    & node scripts/check-local-port.mjs 3100
    $portCheck = $LASTEXITCODE
    if ($portCheck -eq 1) {
        throw 'Port 3100 is already in use. Open http://127.0.0.1:3100 or stop the other web server.'
    }
    if ($portCheck -ne 0) { throw 'Unable to check port 3100 safely.' }
    $wslCommand = (Get-Command wsl.exe).Source
    $wslPath = (& $wslCommand -d Ubuntu -- wslpath -a ($projectPath.Replace('\','/'))).Trim()
    if ($LASTEXITCODE -ne 0 -or -not $wslPath.StartsWith('/mnt/')) {
        throw 'Ubuntu WSL could not resolve the SportMap directory.'
    }
    $keepAlive = Start-Process -FilePath $wslCommand -ArgumentList @('-d','Ubuntu','--','sleep','infinity') -WindowStyle Hidden -PassThru
    try {
        # Execute a UTF-8/LF file. Windows PowerShell pipes append CRLF to native stdin.
        & $wslCommand -d Ubuntu -u root -- bash ($wslPath + '/scripts/start-supabase-local.sh') $wslPath
        if ($LASTEXITCODE -ne 0) { throw 'Supabase failed to start. Check the local log at .local/supabase-start.log.' }
        & node apps/web/scripts/setup-local.mjs .local/supabase.env
        if ($LASTEXITCODE -ne 0) { throw 'SportMap local setup failed.' }
        $jobs = Start-Process -FilePath (Get-Command node).Source -ArgumentList @('apps/web/scripts/run-jobs.mjs') -WorkingDirectory $projectPath -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $projectPath '.local/jobs.out.log') -RedirectStandardError (Join-Path $projectPath '.local/jobs.err.log')
        try {
            & pnpm --filter '@sportmap/web' dev --hostname 127.0.0.1 --port 3100
        } finally {
            if (-not $jobs.HasExited) { Stop-Process -InputObject $jobs }
        }
        if ($LASTEXITCODE -ne 0) { throw 'The SportMap web server stopped with an error.' }
    } finally {
        if (-not $keepAlive.HasExited) { Stop-Process -InputObject $keepAlive }
    }
} finally {
    Pop-Location
}
