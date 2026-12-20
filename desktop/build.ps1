[CmdletBinding()]
param(
    [switch]$Clean
)

$ErrorActionPreference = 'Stop'

$desktopDir = $PSScriptRoot
$webRoot = Split-Path $desktopDir -Parent
$buildDir = Join-Path $desktopDir '.build'
$distDir = Join-Path $desktopDir 'dist'

if ($Clean) {
    foreach ($dir in @($buildDir, $distDir)) {
        if (Test-Path -LiteralPath $dir) {
            $resolved = (Resolve-Path -LiteralPath $dir).Path
            if (-not $resolved.StartsWith($desktopDir, [StringComparison]::OrdinalIgnoreCase)) {
                throw "Unexpected clean target: $resolved"
            }
            Remove-Item -LiteralPath $resolved -Recurse -Force
        }
    }
}

New-Item -ItemType Directory -Force -Path $buildDir, $distDir | Out-Null
Add-Type -AssemblyName System.IO.Compression.FileSystem

# Compile with the C# compiler that ships with .NET Framework 4.x on Windows.
$cscCandidates = @(
    (Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'),
    (Join-Path $env:WINDIR 'Microsoft.NET\Framework\v4.0.30319\csc.exe')
)
$csc = $cscCandidates | Where-Object { Test-Path -LiteralPath $_ } | Select-Object -First 1
if (-not $csc) {
    throw 'C# compiler not found. This build script needs Windows with .NET Framework 4.x.'
}
$frameworkDir = Split-Path $csc -Parent

# The SDK is a build-time input only. The finished exe carries the required
# managed and native WebView2 loader components inside itself.
$sdkVersion = '1.0.4402.50'
$sdkDir = Join-Path $buildDir "Microsoft.Web.WebView2.$sdkVersion"
$sdkPackage = Join-Path $sdkDir "Microsoft.Web.WebView2.$sdkVersion.nupkg"
$sdkExtract = Join-Path $sdkDir 'extracted'
$nugetUrl = "https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/$sdkVersion/microsoft.web.webview2.$sdkVersion.nupkg"

New-Item -ItemType Directory -Force -Path $sdkDir | Out-Null
if (-not (Test-Path -LiteralPath $sdkPackage)) {
    Write-Host "Downloading WebView2 SDK $sdkVersion ..."
    & curl.exe -fsSL --ssl-no-revoke --retry 3 --max-time 180 -o $sdkPackage $nugetUrl
    if ($LASTEXITCODE -ne 0) { throw 'Could not download the WebView2 SDK package.' }
}

if (-not (Test-Path -LiteralPath (Join-Path $sdkExtract 'lib\net462\Microsoft.Web.WebView2.Core.dll'))) {
    if (Test-Path -LiteralPath $sdkExtract) { Remove-Item -LiteralPath $sdkExtract -Recurse -Force }
    [IO.Compression.ZipFile]::ExtractToDirectory($sdkPackage, $sdkExtract)
    Get-ChildItem -LiteralPath $sdkExtract -Recurse -Filter '*.dll' | Unblock-File
}

$sdkCore = Join-Path $sdkExtract 'lib\net462\Microsoft.Web.WebView2.Core.dll'
$sdkWinForms = Join-Path $sdkExtract 'lib\net462\Microsoft.Web.WebView2.WinForms.dll'
$nativeLoader = Join-Path $sdkExtract 'runtimes\win-x64\native\WebView2Loader.dll'
foreach ($required in @($sdkCore, $sdkWinForms, $nativeLoader)) {
    if (-not (Test-Path -LiteralPath $required)) { throw "Missing WebView2 component: $required" }
}

$icon = Join-Path $desktopDir 'assets\NekoSeal.ico'
$manifest = Join-Path $desktopDir 'src\app.manifest'
$sources = @(
    (Join-Path $desktopDir 'src\Program.cs'),
    (Join-Path $desktopDir 'src\AssemblyInfo.cs')
)
$output = Join-Path $distDir 'NekoSeal.exe'

$compilerArgs = @(
    '/nologo',
    '/target:winexe',
    '/platform:x64',
    '/optimize+',
    '/debug-',
    '/codepage:65001',
    '/utf8output',
    "/out:$output",
    "/win32icon:$icon",
    "/win32manifest:$manifest",
    "/reference:$(Join-Path $frameworkDir 'System.dll')",
    "/reference:$(Join-Path $frameworkDir 'System.Core.dll')",
    "/reference:$(Join-Path $frameworkDir 'System.Drawing.dll')",
    "/reference:$(Join-Path $frameworkDir 'System.Windows.Forms.dll')",
    "/reference:$sdkCore",
    "/reference:$sdkWinForms",
    "/resource:$sdkCore,NekoSeal.Lib.Microsoft.Web.WebView2.Core.dll",
    "/resource:$sdkWinForms,NekoSeal.Lib.Microsoft.Web.WebView2.WinForms.dll",
    "/resource:$nativeLoader,NekoSeal.Native.WebView2Loader.dll"
)

# Embed the runtime website (without screenshots, tests, or documentation).
$webFiles = @(
    (Get-Item -LiteralPath (Join-Path $webRoot 'index.html'))
)
$webFiles += Get-ChildItem -LiteralPath (Join-Path $webRoot 'assets') -Recurse -File |
    Where-Object { $_.Extension -in @('.js', '.css', '.svg', '.woff2') }

foreach ($file in $webFiles) {
    $relative = $file.FullName.Substring($webRoot.Length + 1).Replace('\', '/')
    $resourceName = 'NekoSeal.Web.' + $relative.Replace('/', '~')
    $compilerArgs += "/resource:$($file.FullName),$resourceName"
}

$compilerArgs += $sources

Write-Host "Compiling $output ..."
& $csc @compilerArgs
if ($LASTEXITCODE -ne 0 -or -not (Test-Path -LiteralPath $output)) {
    throw 'C# compilation failed.'
}

$hash = (Get-FileHash -LiteralPath $output -Algorithm SHA256).Hash.ToLowerInvariant()
[IO.File]::WriteAllText(
    (Join-Path $distDir 'NekoSeal.exe.sha256'),
    "$hash  NekoSeal.exe`n",
    [Text.Encoding]::ASCII)

$fileInfo = Get-Item -LiteralPath $output
$versionInfo = $fileInfo.VersionInfo
Write-Host ("Built {0} ({1:N0} bytes)" -f $fileInfo.Name, $fileInfo.Length)
Write-Host ("ProductVersion={0} FileVersion={1}" -f $versionInfo.ProductVersion, $versionInfo.FileVersion)
Write-Host ("SHA-256={0}" -f $hash)
