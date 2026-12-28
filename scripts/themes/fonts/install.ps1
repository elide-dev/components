# Install for the current user only. Open a new session to load the registered faces.
$ErrorActionPreference = 'Stop'
if ($env:OS -ne 'Windows_NT') { throw 'Use install.sh on macOS or Linux.' }
$directory = Join-Path $env:LOCALAPPDATA 'Microsoft\Windows\Fonts'
$key = 'HKCU:\Software\Microsoft\Windows NT\CurrentVersion\Fonts'
$manifest = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'sources.json') -Raw | ConvertFrom-Json
$existing = if (Test-Path -LiteralPath $key) { Get-Item -LiteralPath $key }

# Check every source, destination and registration before changing any of them.
$fonts = foreach ($item in $manifest.PSObject.Properties) {
    if ($item.Name -notmatch '^desktop/([a-zA-Z0-9-]+\.ttf)$') { continue }
    $target = Join-Path $directory $Matches[1]
    $source = Join-Path $PSScriptRoot $item.Name
    $name = $item.Value.name + ' (TrueType)'
    if ((Get-FileHash -LiteralPath $source -Algorithm SHA256).Hash -ne $item.Value.sha256) {
        throw "Invalid font checksum for $source"
    }
    if (Test-Path -LiteralPath $target) {
        $file = Get-Item -LiteralPath $target
        if (($file.Attributes -band [IO.FileAttributes]::ReparsePoint) -or
            (Get-FileHash -LiteralPath $target -Algorithm SHA256).Hash -ne $item.Value.sha256) {
            throw "A different font exists at $target"
        }
    }
    $registered = if ($existing) { $existing.GetValue($name) }
    if ($registered -and $registered -ne $target) { throw "$name is registered to $registered" }
    [PSCustomObject]@{ Source = $source; Target = $target; Name = $name; Registered = $registered }
}

[void][IO.Directory]::CreateDirectory($directory)
if (-not $existing) { New-Item -Path $key -Force | Out-Null }
foreach ($font in $fonts) {
    if (-not (Test-Path -LiteralPath $font.Target)) { [IO.File]::Copy($font.Source, $font.Target, $false) }
    if (-not $font.Registered) {
        New-ItemProperty -LiteralPath $key -Name $font.Name -Value $font.Target -PropertyType String | Out-Null
    }
}
Write-Host "Fonts registered in $directory. Sign out and back in to load them."
