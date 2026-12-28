# Run the downloaded installer only on disposable GitHub-hosted Windows runners.
param([string]$Archive = 'dist/themes/elide-fonts.zip')
$ErrorActionPreference = 'Stop'
if ($env:GITHUB_ACTIONS -ne 'true' -or $env:RUNNER_ENVIRONMENT -ne 'github-hosted' -or
    $env:RUNNER_OS -ne 'Windows' -or $env:OS -ne 'Windows_NT') {
    throw 'Use a GitHub-hosted Windows runner for this smoke test.'
}

$id = 'ElideFonts-' + [guid]::NewGuid()
$scratch = Join-Path $env:RUNNER_TEMP $id
$root = "HKEY_CURRENT_USER\Software\$id"
$key = 'HKCU:\Software\Microsoft\Windows NT\CurrentVersion\Fonts'
$original = $env:LOCALAPPDATA

function Assert-InstallRejected([string]$message) {
    try {
        & $installer
        throw 'Installer accepted a conflicting or corrupted font.'
    } catch {
        if ($_.Exception.Message -notlike $message) { throw }
    }
    if ((Test-Path -LiteralPath $first.Target) -or (Get-Item -LiteralPath $key).GetValue($first.Name)) {
        throw 'The installer changed another font before reporting a conflict.'
    }
}

try {
    # Shadow HKCU in this script scope. Exercise the real registry provider under a disposable key.
    New-Item -Path "Registry::$root" | Out-Null
    New-PSDrive -Name HKCU -PSProvider Registry -Root $root -Scope Local | Out-Null
    if ((Get-PSDrive HKCU).Root -ne $root) { throw 'Could not isolate the test registry.' }
    $env:LOCALAPPDATA = Join-Path $scratch 'AppData'
    $destination = Join-Path $env:LOCALAPPDATA 'Microsoft\Windows\Fonts'
    $download = Join-Path $scratch 'download'
    Expand-Archive -LiteralPath $Archive -DestinationPath $download
    $installer = Join-Path $download 'install.ps1'
    $manifest = Get-Content -LiteralPath (Join-Path $download 'sources.json') -Raw | ConvertFrom-Json
    $faces = foreach ($item in $manifest.PSObject.Properties) {
        if ($item.Name -notlike 'desktop/*.ttf') { continue }
        [PSCustomObject]@{
            Name = $item.Value.name + ' (TrueType)'
            Target = Join-Path $destination (Split-Path $item.Name -Leaf)
            Source = Join-Path $download $item.Name
            Hash = $item.Value.sha256
        }
    }
    if ($faces.Count -ne 13) { throw 'Expected thirteen desktop fonts.' }

    $stamp = [datetime]::new(2000, 1, 1, 0, 0, 0, [DateTimeKind]::Utc)
    foreach ($pass in 1, 2) {
        & $installer
        foreach ($face in $faces) {
            $file = Get-Item -LiteralPath $face.Target
            if ((Get-FileHash -LiteralPath $file.FullName -Algorithm SHA256).Hash -ne $face.Hash -or
                (Get-Item -LiteralPath $key).GetValue($face.Name) -ne $file.FullName) {
                throw "Incorrect file or registration for $($face.Name)"
            }
            if ($pass -eq 1) { $file.LastWriteTimeUtc = $stamp }
            elseif ($file.LastWriteTimeUtc -ne $stamp) { throw "Replaced $($face.Name) on reinstall." }
        }
    }

    # Leave the first face missing to detect partial writes when a later check fails.
    $first = $faces[0]
    $last = $faces[-1]
    Remove-Item -LiteralPath $first.Target
    Remove-ItemProperty -LiteralPath $key -Name $first.Name
    Set-Content -LiteralPath $last.Source -Value 'corrupt'
    Assert-InstallRejected 'Invalid font checksum*'
    Copy-Item -LiteralPath $last.Target -Destination $last.Source
    Set-Content -LiteralPath $last.Target -Value 'existing'
    Assert-InstallRejected 'A different font exists*'
    if ((Get-Content -LiteralPath $last.Target) -ne 'existing') { throw 'Overwrote a conflicting file.' }
    Copy-Item -LiteralPath $last.Source -Destination $last.Target
    Set-ItemProperty -LiteralPath $key -Name $last.Name -Value 'existing.ttf'
    Assert-InstallRejected '* is registered to existing.ttf'
    if ((Get-Item -LiteralPath $key).GetValue($last.Name) -ne 'existing.ttf') {
        throw 'Overwrote a conflicting registration.'
    }
    Write-Host 'Verified Windows font registration, checksums, repeat install and conflict handling.'
} finally {
    $env:LOCALAPPDATA = $original
    if (Test-Path -LiteralPath $scratch) { Remove-Item -LiteralPath $scratch -Recurse -Force }
    if (Test-Path -LiteralPath "Registry::$root") { Remove-Item -LiteralPath "Registry::$root" -Recurse -Force }
}
