# Mirrors this folder (Synology, the source of truth) into the local working copy
# at %LOCALAPPDATA%\taisi-portal, where node_modules, .next, .git and .env.local
# live. Synology doesn't sync dotfolders and `next dev` hangs on a synced folder.
$src = Split-Path -Parent $PSScriptRoot
$dst = Join-Path $env:LOCALAPPDATA "taisi-portal"
robocopy $src $dst /MIR /XD node_modules .next .git .vercel /XF .env.local /NFL /NDL /NJH /NJS /NP | Out-Null
if ($LASTEXITCODE -ge 8) { throw "robocopy failed ($LASTEXITCODE)" }
Write-Output "Synced to $dst"
exit 0
