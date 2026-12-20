$ErrorActionPreference = "Stop"
Set-Location -LiteralPath $PSScriptRoot
if (!(Test-Path .\frontend\dist\index.html)) {
    npm.cmd --prefix frontend run build
    if ($LASTEXITCODE) { exit 1 }
}
Write-Host "Shopping Guardian at http://127.0.0.1:8765/ (Ctrl+C to stop)"
.\backend\.venv\Scripts\python.exe -m uvicorn app.local_reader:factory --factory --app-dir backend --host 127.0.0.1 --port 8765 --no-proxy-headers --no-access-log
