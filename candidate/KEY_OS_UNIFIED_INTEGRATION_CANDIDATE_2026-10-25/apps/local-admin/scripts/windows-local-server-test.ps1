[CmdletBinding()]
param(
    [switch]$Stop,
    [switch]$StartOnly,
    [switch]$ResetDatabase
)

$ErrorActionPreference = 'Stop'
if ($env:OS -ne 'Windows_NT') { throw 'This launcher is for Windows 11 PowerShell only.' }
$modeCount = 0
if ($Stop) { $modeCount++ }
if ($StartOnly) { $modeCount++ }
if ($ResetDatabase) { $modeCount++ }
if ($modeCount -gt 1) { throw 'Choose only one of -Stop, -StartOnly or -ResetDatabase.' }

$localAdminRoot = Split-Path -Parent $PSScriptRoot
$appsRoot = Split-Path -Parent $localAdminRoot
$eventCoreRoot = Join-Path $appsRoot 'event-core/server'
$composeFile = Join-Path $eventCoreRoot 'docker-compose.postgres-test.yml'
$postgresImage = 'postgres:16.15-alpine@sha256:0cefaabd882e42bcb2a2f3dc56d3ce4770560ba62fd7f197f1a2e008fd5731ab'
$stateRoot = Join-Path $localAdminRoot '.local-test'
$pidFile = Join-Path $stateRoot 'processes.json'
$eventCoreEnv = Join-Path $stateRoot 'event-core.env'
$localAdminEnv = Join-Path $stateRoot 'local-admin.env'
$bootstrapEnv = Join-Path $stateRoot 'bootstrap.env'

function Invoke-Checked {
    param(
        [Parameter(Mandatory = $true)][string]$Executable,
        [Parameter(Mandatory = $true)][string[]]$Arguments,
        [string]$WorkingDirectory
    )
    $previous = Get-Location
    try {
        if ($WorkingDirectory) { Set-Location $WorkingDirectory }
        & $Executable @Arguments
        $exitCode = $LASTEXITCODE
    }
    finally {
        Set-Location $previous
    }
    if ($exitCode -ne 0) {
        throw "Command failed ($exitCode): $Executable $($Arguments -join ' ')"
    }
}

function Clear-ApplicationEnvironment {
    $names = @(
        'NODE_OPTIONS', 'NODE_ENV', 'HOST', 'PORT', 'DATABASE_URL', 'DATABASE_MIGRATION_URL',
        'KEY_OS_TEST_DATABASE_URL', 'KEY_OS_BOOTSTRAP_DATABASE_URL', 'KEY_OS_BOOTSTRAP_ENV', 'KEY_OS_PASSWORD_MIN_LENGTH', 'KEY_OS_ALLOW_DESTRUCTIVE_TESTS',
        'KEY_OS_MIGRATION_ENV', 'KEY_OS_MIGRATION_CONFIRM_DATABASE', 'KEY_OS_MIGRATION_ROLE',
        'KEY_OS_RUNTIME_ROLE', 'FORM_WEBHOOK_SECRET', 'FORM_PROVIDER_ID', 'INTERNAL_API_TOKEN', 'PGSSL',
        'KEY_OS_ALLOWED_ORIGINS', 'KEY_OS_ARGON2_MEMORY_COST_KIB', 'KEY_OS_ARGON2_TIME_COST',
        'KEY_OS_ARGON2_PARALLELISM', 'KEY_OS_ARGON2_HASH_LENGTH', 'KEY_OS_ARGON2_SALT_LENGTH',
        'KEY_OS_LOGIN_RATE_LIMIT_HMAC_SECRET', 'KEY_OS_LOGIN_RATE_WINDOW_SECONDS',
        'KEY_OS_LOGIN_RATE_MAX_ATTEMPTS', 'KEY_OS_LOGIN_RATE_BLOCK_SECONDS',
        'KEY_OS_LOGIN_RATE_RETENTION_SECONDS', 'KEY_OS_LOGIN_RATE_PRUNE_BATCH_SIZE',
        'KEY_OS_SESSION_IDLE_TIMEOUT_SECONDS', 'KEY_OS_SESSION_ABSOLUTE_LIFETIME_SECONDS',
        'KEY_OS_LOGIN_MAX_BODY_BYTES', 'KEY_OS_BFF_CLIENT_IDENTITY_SECRET',
        'KEY_EVENT_CORE_URL', 'KEY_EVENT_CORE_ORIGIN', 'KEY_EVENT_CORE_CLIENT_IDENTITY_SECRET',
        'KEY_LOCAL_ADMIN_PUBLIC_ORIGIN', 'KEY_LOCAL_ADMIN_TRUSTED_PROXY_CIDRS', 'KEY_LOCAL_ADMIN_ALLOW_LOOPBACK_HTTP_ORIGIN'
    )
    foreach ($name in $names) { Remove-Item "Env:$name" -ErrorAction SilentlyContinue }
}

function Protect-LocalState {
    New-Item -ItemType Directory -Force -Path $stateRoot | Out-Null
    $icacls = (Get-Command icacls.exe -ErrorAction Stop).Source
    $currentSid = [System.Security.Principal.WindowsIdentity]::GetCurrent().User.Value
    Invoke-Checked -Executable $icacls -Arguments @($stateRoot, '/inheritance:r', '/grant:r', "*$($currentSid):(OI)(CI)F", '/T')
}

function Stop-LocalApps {
    if (-not (Test-Path $pidFile)) {
        Write-Host 'No KEY OS process record found.'
        return
    }
    $state = Get-Content -Raw $pidFile | ConvertFrom-Json
    foreach ($entry in @(
        @{ Id = $state.eventCorePid; EnvFile = $eventCoreEnv },
        @{ Id = $state.localAdminPid; EnvFile = $localAdminEnv }
    )) {
        if (-not $entry.Id) { continue }
        $processInfo = Get-CimInstance Win32_Process -Filter "ProcessId = $($entry.Id)" -ErrorAction SilentlyContinue
        if (-not $processInfo) { continue }
        if ($processInfo.Name -ne 'node.exe' -or
            -not $processInfo.CommandLine.Contains($entry.EnvFile) -or
            -not $processInfo.CommandLine.Contains('src/server.mjs')) {
            Write-Warning "PID $($entry.Id) no longer matches the recorded KEY OS process; it was not stopped."
            continue
        }
        Stop-Process -Id $entry.Id -Force
        Write-Host "Stopped KEY OS process PID $($entry.Id)."
    }
    Remove-Item $pidFile -Force -ErrorAction SilentlyContinue
}

function Wait-ForHttp {
    param(
        [string]$Url,
        [System.Diagnostics.Process]$Process,
        [switch]$RequireAuthProxy
    )
    for ($attempt = 0; $attempt -lt 30; $attempt++) {
        if ($Process.HasExited) {
            throw "KEY OS process exited before becoming ready. Check logs in $stateRoot."
        }
        try {
            $response = Invoke-WebRequest -Uri $Url -UseBasicParsing -TimeoutSec 3
            if ($response.StatusCode -eq 200) {
                if ($RequireAuthProxy) {
                    $body = $response.Content | ConvertFrom-Json
                    if ($body.authProxyEnabled -ne $true) {
                        throw 'Local Admin did not enable the canonical Event Core auth proxy.'
                    }
                }
                return
            }
        }
        catch {
            if ($_.Exception.Message -like '*did not enable the canonical Event Core auth proxy*') { throw }
        }
        Start-Sleep -Seconds 2
    }
    throw "Timed out waiting for $Url. Check logs in $stateRoot."
}

function Start-LocalApps {
    if (-not (Test-Path $eventCoreEnv) -or -not (Test-Path $localAdminEnv)) {
        throw 'Local environment files are missing. Run the full setup first; -StartOnly cannot create credentials or migrate a database.'
    }
    Stop-LocalApps
    Clear-ApplicationEnvironment
    Protect-LocalState
    foreach ($port in @(8787, 4173)) {
        $listener = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue
        if ($listener) { throw "Port $port is already occupied. Stop the owning process before starting KEY OS." }
    }
    $node = (Get-Command node.exe -ErrorAction Stop).Source
    $nodeMajor = [int](& $node -p "process.versions.node.split('.')[0]")
    if ($nodeMajor -lt 22) { throw 'Node.js 22 or newer is required to start KEY OS.' }
    Remove-Item (Join-Path $stateRoot 'event-core.stdout.log'), (Join-Path $stateRoot 'event-core.stderr.log'),
        (Join-Path $stateRoot 'local-admin.stdout.log'), (Join-Path $stateRoot 'local-admin.stderr.log') -Force -ErrorAction SilentlyContinue

    $eventArguments = '--env-file="' + $eventCoreEnv + '" src/server.mjs'
    $eventProcess = Start-Process -FilePath $node -ArgumentList $eventArguments -WorkingDirectory $eventCoreRoot -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $stateRoot 'event-core.stdout.log') -RedirectStandardError (Join-Path $stateRoot 'event-core.stderr.log')
    $localProcess = $null
    try {
        Wait-ForHttp -Url 'http://127.0.0.1:8787/health' -Process $eventProcess
        Wait-ForHttp -Url 'http://127.0.0.1:8787/ready' -Process $eventProcess
        $localArguments = '--env-file="' + $localAdminEnv + '" src/server.mjs'
        $localProcess = Start-Process -FilePath $node -ArgumentList $localArguments -WorkingDirectory $localAdminRoot -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $stateRoot 'local-admin.stdout.log') -RedirectStandardError (Join-Path $stateRoot 'local-admin.stderr.log')
        Wait-ForHttp -Url 'http://127.0.0.1:4173/api/runtime' -Process $localProcess -RequireAuthProxy
        @{ eventCorePid = $eventProcess.Id; localAdminPid = $localProcess.Id } |
            ConvertTo-Json | Set-Content -Path $pidFile -Encoding utf8
    }
    catch {
        if ($localProcess -and -not $localProcess.HasExited) { Stop-Process -Id $localProcess.Id -Force }
        if (-not $eventProcess.HasExited) { Stop-Process -Id $eventProcess.Id -Force }
        throw
    }
    Write-Host 'KEY OS local server-test is ready.'
    Write-Host 'Event Core: http://127.0.0.1:8787/health and /ready'
    Write-Host 'Local Admin: http://localhost:4173'
    Start-Process 'http://localhost:4173'
}

if ($Stop) {
    Stop-LocalApps
    Write-Host 'Applications stopped. The disposable PostgreSQL container remains running; use -ResetDatabase to erase and rebuild it.'
    exit 0
}

$docker = (Get-Command docker.exe -ErrorAction Stop).Source
if ($StartOnly) {
    $container = & $docker inspect --format '{{.State.Running}}' 'key-os-postgres-acceptance' 2>$null
    if ($LASTEXITCODE -ne 0 -or $container -ne 'true') {
        throw 'The local PostgreSQL container is not running. Run the full setup or -ResetDatabase; do not start an empty database with -StartOnly.'
    }
    $image = & $docker inspect --format '{{.Config.Image}}' 'key-os-postgres-acceptance' 2>$null
    if ($LASTEXITCODE -ne 0 -or $image -ne $postgresImage) {
        throw 'The running KEY OS database container does not use the exact pinned PostgreSQL 16 image.'
    }
    Start-LocalApps
    exit 0
}

$node = (Get-Command node.exe -ErrorAction Stop).Source
$npm = (Get-Command npm.cmd -ErrorAction Stop).Source
$nodeMajor = [int](& $node -p "process.versions.node.split('.')[0]")
if ($nodeMajor -lt 22) { throw 'Node.js 22 or newer is required. Install Node.js 22 LTS, reopen PowerShell and retry.' }
Invoke-Checked -Executable $docker -Arguments @('compose', 'version')
$dockerOs = & $docker info --format '{{.OSType}}'
if ($LASTEXITCODE -ne 0 -or $dockerOs -ne 'linux') { throw 'Docker Desktop must be running in Linux containers mode.' }
if (-not (Test-Path $composeFile)) { throw "Missing PostgreSQL test compose file: $composeFile" }

Stop-LocalApps
Clear-ApplicationEnvironment
Protect-LocalState
if ($ResetDatabase) {
    Invoke-Checked -Executable $docker -Arguments @('compose', '-f', $composeFile, 'down')
}
else {
    $existing = & $docker ps -a --filter 'name=^/key-os-postgres-acceptance$' --format '{{.Names}}'
    if ($LASTEXITCODE -ne 0) { throw 'Could not inspect Docker containers.' }
    if ($existing) {
        $image = & $docker inspect --format '{{.Config.Image}}' 'key-os-postgres-acceptance'
        if ($image -ne $postgresImage) { throw 'A container with the KEY OS test container name exists but is not the exact pinned PostgreSQL 16 fixture.' }
        $running = & $docker inspect --format '{{.State.Running}}' 'key-os-postgres-acceptance'
        if ($running -eq 'true') {
            throw 'The disposable KEY OS database is already running. Use -StartOnly to restart apps, or -ResetDatabase to explicitly erase and rebuild the test database.'
        }
        throw 'A stopped KEY OS database container already exists. Use -ResetDatabase to explicitly erase and rebuild the disposable database before continuing.'
    }
}

foreach ($directory in @($eventCoreRoot, $localAdminRoot)) {
    Invoke-Checked -Executable $npm -Arguments @('ci') -WorkingDirectory $directory
}
Invoke-Checked -Executable $docker -Arguments @('compose', '-f', $composeFile, 'up', '-d', '--wait')

$roleSql = @'
CREATE ROLE keyos_migrator_acceptance LOGIN PASSWORD 'keyos_migrator_test_only';
CREATE ROLE keyos_runtime_acceptance LOGIN PASSWORD 'keyos_runtime_test_only';
GRANT CREATE ON DATABASE keyos_test TO keyos_migrator_acceptance;
GRANT CREATE ON SCHEMA public TO keyos_migrator_acceptance;
'@
Invoke-Checked -Executable $docker -Arguments @('exec', 'key-os-postgres-acceptance', 'psql', '-v', 'ON_ERROR_STOP=1', '-U', 'keyos_test', '-d', 'keyos_test', '-c', $roleSql)

$env:KEY_OS_TEST_DATABASE_URL = 'postgres://keyos_test:keyos_test_local_only@127.0.0.1:55432/keyos_test'
$env:DATABASE_MIGRATION_URL = 'postgres://keyos_migrator_acceptance:keyos_migrator_test_only@127.0.0.1:55432/keyos_test'
$env:DATABASE_URL = 'postgres://keyos_runtime_acceptance:keyos_runtime_test_only@127.0.0.1:55432/keyos_test'
$env:KEY_OS_BOOTSTRAP_DATABASE_URL = 'postgres://keyos_bootstrap_owner:keyos_bootstrap_local_only@127.0.0.1:55432/keyos_test'
$env:KEY_OS_ALLOW_DESTRUCTIVE_TESTS = '1'
$env:KEY_OS_MIGRATION_ENV = 'test'
$env:KEY_OS_MIGRATION_CONFIRM_DATABASE = 'keyos_test'
$env:KEY_OS_MIGRATION_ROLE = 'keyos_migrator_acceptance'
$env:KEY_OS_RUNTIME_ROLE = 'keyos_runtime_acceptance'
$acceptanceLog = Join-Path $stateRoot 'postgres-acceptance.log'
$previous = Get-Location
try {
    Set-Location $eventCoreRoot
    & $node 'scripts/run-runtime-role-postgres16-acceptance.mjs' *> $acceptanceLog
    $acceptanceExitCode = $LASTEXITCODE
}
finally {
    Set-Location $previous
}
if ($acceptanceExitCode -ne 0) {
    Write-Host 'PostgreSQL acceptance failed. Showing only the last 60 log lines; full log is in the ignored local state folder.'
    Get-Content -Path $acceptanceLog -Tail 60
    throw "PostgreSQL runtime-role acceptance failed ($acceptanceExitCode)."
}
Write-Host 'PostgreSQL 16 runtime-role acceptance passed. Final log excerpt:'
Get-Content -Path $acceptanceLog -Tail 12

$cleanupSql = @'
DO $$
DECLARE
    table_list text;
    schema_row record;
BEGIN
    SELECT string_agg(format('%I.%I', schemaname, tablename), ', ')
      INTO table_list
      FROM pg_tables
     WHERE schemaname = 'public'
       AND tablename <> 'key_schema_migrations';
    IF table_list IS NOT NULL THEN
        EXECUTE 'TRUNCATE TABLE ' || table_list || ' RESTART IDENTITY CASCADE';
    END IF;
    FOR schema_row IN
        SELECT schema_name FROM information_schema.schemata WHERE schema_name LIKE 'keyos_it_%'
    LOOP
        EXECUTE format('DROP SCHEMA %I CASCADE', schema_row.schema_name);
    END LOOP;
END $$;
'@
Invoke-Checked -Executable $docker -Arguments @('exec', 'key-os-postgres-acceptance', 'psql', '-v', 'ON_ERROR_STOP=1', '-U', 'keyos_test', '-d', 'keyos_test', '-c', $cleanupSql)

Clear-ApplicationEnvironment
New-Item -ItemType Directory -Force -Path $stateRoot | Out-Null
$argonCode = "import argon2 from 'argon2'; const t=performance.now(); await argon2.hash('KEY OS local calibration only',{type:argon2.argon2id,memoryCost:65536,timeCost:3,parallelism:2}); console.log('Local Argon2id example profile benchmark: '+Math.round(performance.now()-t)+' ms (memory=65536 KiB, time=3, parallelism=2).');"
Invoke-Checked -Executable $node -Arguments @('--input-type=module', '-e', $argonCode) -WorkingDirectory $eventCoreRoot
Write-Host 'The following auth values are copied from the repository .env.example LOCAL-TEST profile only: Argon2id 65536/3/2, rate window 60s / 5 attempts / 300s block, session idle 1800s / absolute 28800s.'
Write-Host 'They are not production policy. The Argon2 benchmark above is specific to this computer.'
$approval = Read-Host 'Type ACCEPT LOCAL TEST PROFILE to use these local-only example values'
if ($approval -cne 'ACCEPT LOCAL TEST PROFILE') { throw 'Local test profile was not approved; no app configuration or admin account was created.' }

function New-RandomSecret {
    $bytes = New-Object byte[] 48
    $generator = [System.Security.Cryptography.RandomNumberGenerator]::Create()
    try { $generator.GetBytes($bytes) } finally { $generator.Dispose() }
    return [Convert]::ToBase64String($bytes).TrimEnd('=').Replace('+', '-').Replace('/', '_')
}

$rateSecret = New-RandomSecret
$formSecret = New-RandomSecret
$internalToken = New-RandomSecret
New-Item -ItemType Directory -Force -Path $stateRoot | Out-Null
$eventConfig = @"
NODE_ENV=development
HOST=127.0.0.1
PORT=8787
DATABASE_URL=postgres://keyos_runtime_acceptance:keyos_runtime_test_only@127.0.0.1:55432/keyos_test
FORM_WEBHOOK_SECRET=$formSecret
FORM_PROVIDER_ID=external-form
INTERNAL_API_TOKEN=$internalToken
PGSSL=disable
KEY_OS_ALLOWED_ORIGINS=https://localhost:4173
KEY_OS_ARGON2_MEMORY_COST_KIB=65536
KEY_OS_ARGON2_TIME_COST=3
KEY_OS_ARGON2_PARALLELISM=2
KEY_OS_ARGON2_HASH_LENGTH=32
KEY_OS_ARGON2_SALT_LENGTH=16
KEY_OS_LOGIN_RATE_LIMIT_HMAC_SECRET=$rateSecret
KEY_OS_LOGIN_RATE_WINDOW_SECONDS=60
KEY_OS_LOGIN_RATE_MAX_ATTEMPTS=5
KEY_OS_LOGIN_RATE_BLOCK_SECONDS=300
KEY_OS_LOGIN_RATE_RETENTION_SECONDS=3600
KEY_OS_LOGIN_RATE_PRUNE_BATCH_SIZE=500
KEY_OS_SESSION_IDLE_TIMEOUT_SECONDS=1800
KEY_OS_SESSION_ABSOLUTE_LIFETIME_SECONDS=28800
KEY_OS_LOGIN_MAX_BODY_BYTES=4096
"@
$adminConfig = @'
NODE_ENV=development
HOST=127.0.0.1
PORT=4173
KEY_EVENT_CORE_URL=http://127.0.0.1:8787
KEY_EVENT_CORE_ORIGIN=https://localhost:4173
KEY_LOCAL_ADMIN_ALLOW_LOOPBACK_HTTP_ORIGIN=true
'@
$bootstrapConfig = @'
NODE_ENV=development
PGSSL=disable
KEY_OS_BOOTSTRAP_DATABASE_URL=postgres://keyos_bootstrap_owner:keyos_bootstrap_local_only@127.0.0.1:55432/keyos_test
KEY_OS_BOOTSTRAP_ENV=local
KEY_OS_PASSWORD_MIN_LENGTH=12
KEY_OS_ARGON2_MEMORY_COST_KIB=65536
KEY_OS_ARGON2_TIME_COST=3
KEY_OS_ARGON2_PARALLELISM=2
KEY_OS_ARGON2_HASH_LENGTH=32
KEY_OS_ARGON2_SALT_LENGTH=16
'@
$utf8 = New-Object System.Text.UTF8Encoding($false)
[System.IO.File]::WriteAllText($eventCoreEnv, $eventConfig.Trim() + [Environment]::NewLine, $utf8)
[System.IO.File]::WriteAllText($localAdminEnv, $adminConfig.Trim() + [Environment]::NewLine, $utf8)
[System.IO.File]::WriteAllText($bootstrapEnv, $bootstrapConfig.Trim() + [Environment]::NewLine, $utf8)
Protect-LocalState

Write-Host 'Create the first local administrator. The password is entered hidden and is not written to a file.'
Invoke-Checked -Executable $node -Arguments @("--env-file=$bootstrapEnv", 'scripts/bootstrap-first-admin.mjs') -WorkingDirectory $eventCoreRoot
Start-LocalApps
