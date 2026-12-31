param(
    [string]$Changelog = "v1.1.0: 新增内置多源GitHub OTA在线自动更新与复古宝可梦Web Audio音效系统。",
    [switch]$SkipWebBuild,
    [switch]$InstallAdb
)

$ErrorActionPreference = "Stop"

$RootDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$ToolchainJson = "h:\git\pmex-public-axes\pmex-clicker\tools\toolchain.json"
if (-not (Test-Path $ToolchainJson)) {
    throw "Missing portable Android toolchain config: $ToolchainJson"
}
$tc = Get-Content $ToolchainJson -Raw -Encoding UTF8 | ConvertFrom-Json

$env:JAVA_HOME = $tc.javaHome
$env:PATH = (Join-Path $tc.javaHome "bin") + ";" + $env:PATH

$ShellRoot = Join-Path $RootDir "android-shell"
$AppDir = Join-Path $ShellRoot "app"
$MainDir = Join-Path $AppDir "src\main"
$JavaDir = Join-Path $MainDir "java"
$ResDir = Join-Path $MainDir "res"
$AssetsDir = Join-Path $MainDir "assets"
$WebAssetsDir = Join-Path $AssetsDir "web"
$Manifest = Join-Path $MainDir "AndroidManifest.xml"
$BuildDir = Join-Path $AppDir "build"
$DistApkDir = Join-Path $RootDir "dist-apk"
$OtaAppDir = Join-Path $RootDir "app"

# Parse versionCode & versionName from AndroidManifest.xml
$manifestTxt = Get-Content $Manifest -Raw -Encoding UTF8
$vcMatch = [regex]::Match($manifestTxt, 'android:versionCode="(\d+)"')
$vnMatch = [regex]::Match($manifestTxt, 'android:versionName="([^"]+)"')
if (-not $vcMatch.Success -or -not $vnMatch.Success) {
    throw "Cannot parse versionCode/versionName from $Manifest"
}
$VersionCode = [int]$vcMatch.Groups[1].Value
$VersionName = $vnMatch.Groups[1].Value.Trim()
$OutApkName = "PokeCatchIdle-v$VersionName.apk"

# 0. Build Vite Web Bundle -> copy to android-shell assets/web
if (-not $SkipWebBuild) {
    Write-Host "[0/6] Building Vite production bundle..." -ForegroundColor Cyan
    Push-Location $RootDir
    try {
        npm run build
        if ($LASTEXITCODE -ne 0) { throw "npm run build failed ($LASTEXITCODE)" }
    } finally {
        Pop-Location
    }
}

$WebDistDir = Join-Path $RootDir "dist"
if (-not (Test-Path (Join-Path $WebDistDir "index.html"))) {
    throw "Missing dist/index.html. Run npm run build first."
}

if (Test-Path $WebAssetsDir) { Remove-Item -Path $WebAssetsDir -Recurse -Force }
New-Item -ItemType Directory -Force -Path $WebAssetsDir | Out-Null
Copy-Item -Path (Join-Path $WebDistDir "*") -Destination $WebAssetsDir -Recurse -Force
Write-Host "[assets] Synced dist/ -> $WebAssetsDir" -ForegroundColor Cyan

if (Test-Path $BuildDir) { Remove-Item -Path $BuildDir -Recurse -Force }
$GenDir = Join-Path $BuildDir "gen"
$ClassesDir = Join-Path $BuildDir "classes"
$DexDir = Join-Path $BuildDir "dex"
New-Item -ItemType Directory -Force -Path $GenDir, $ClassesDir, $DexDir, $DistApkDir, $OtaAppDir | Out-Null

# 1. aapt2 compile
Write-Host "[1/6] aapt2 compile..." -ForegroundColor Green
$CompiledZip = Join-Path $BuildDir "compiled_res.zip"
& $tc.aapt2 compile --dir $ResDir -o $CompiledZip
if ($LASTEXITCODE -ne 0) { throw "aapt2 compile failed ($LASTEXITCODE)" }

# 2. aapt2 link
Write-Host "[2/6] aapt2 link..." -ForegroundColor Green
$UnsignedApk = Join-Path $BuildDir "unsigned.apk"
& $tc.aapt2 link `
    -o $UnsignedApk `
    -I $tc.androidJar `
    --manifest $Manifest `
    --java $GenDir `
    --min-sdk-version 26 `
    --target-sdk-version 34 `
    --auto-add-overlay `
    $CompiledZip
if ($LASTEXITCODE -ne 0) { throw "aapt2 link failed ($LASTEXITCODE)" }

# 3. javac
Write-Host "[3/6] javac..." -ForegroundColor Green
$JavaFiles = @()
$JavaFiles += Get-ChildItem -Path $JavaDir -Recurse -Filter "*.java" | ForEach-Object { $_.FullName }
$JavaFiles += Get-ChildItem -Path $GenDir -Recurse -Filter "*.java" | ForEach-Object { $_.FullName }
$SourcesList = Join-Path $BuildDir "sources.txt"
[System.IO.File]::WriteAllLines($SourcesList, $JavaFiles, (New-Object System.Text.UTF8Encoding($false)))

$BootClasspath = "$($tc.androidJar);$($tc.coreLambdaStubs)"
& $tc.javac `
    -encoding UTF-8 `
    -source 8 `
    -target 8 `
    -Xlint:-options `
    -bootclasspath $BootClasspath `
    -d $ClassesDir `
    "@$SourcesList"
if ($LASTEXITCODE -ne 0) { throw "javac failed ($LASTEXITCODE)" }

# 4. d8
Write-Host "[4/6] d8..." -ForegroundColor Green
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem
$ClassesJar = Join-Path $BuildDir "classes.jar"
if (Test-Path $ClassesJar) { Remove-Item -Path $ClassesJar -Force }
[System.IO.Compression.ZipFile]::CreateFromDirectory($ClassesDir, $ClassesJar)
& $tc.java -cp $tc.d8Jar com.android.tools.r8.D8 --min-api 26 --lib $tc.androidJar --output $DexDir $ClassesJar
if ($LASTEXITCODE -ne 0) { throw "d8 failed ($LASTEXITCODE)" }

$DexFile = Join-Path $DexDir "classes.dex"
if (-not (Test-Path $DexFile)) { throw "classes.dex missing after d8." }

# 5. Pack classes.dex + assets/web/** (with POSIX forward slashes!) & zipalign
Write-Host "[5/6] Pack classes.dex, assets/web/ & zipalign..." -ForegroundColor Green
$zip = [System.IO.Compression.ZipFile]::Open($UnsignedApk, [System.IO.Compression.ZipArchiveMode]::Update)
try {
    $existing = $zip.GetEntry("classes.dex")
    if ($null -ne $existing) { $existing.Delete() }
    [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile(
        $zip, $DexFile, "classes.dex", [System.IO.Compression.CompressionLevel]::Optimal
    ) | Out-Null

    $assetFiles = Get-ChildItem -Path $AssetsDir -Recurse -File
    foreach ($af in $assetFiles) {
        $rel = $af.FullName.Substring($AssetsDir.Length).TrimStart('\', '/') -replace '\\', '/'
        $entryName = "assets/$rel"
        $oldEntry = $zip.GetEntry($entryName)
        if ($null -ne $oldEntry) { $oldEntry.Delete() }
        [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile(
            $zip, $af.FullName, $entryName, [System.IO.Compression.CompressionLevel]::Optimal
        ) | Out-Null
    }
} finally {
    $zip.Dispose()
}

$AlignedApk = Join-Path $BuildDir "aligned.apk"
& $tc.zipalign -f -p 4 $UnsignedApk $AlignedApk
if ($LASTEXITCODE -ne 0) { throw "zipalign failed ($LASTEXITCODE)" }
& $tc.zipalign -c 4 $AlignedApk
if ($LASTEXITCODE -ne 0) { throw "zipalign verify failed ($LASTEXITCODE)" }

# 6. apksigner sign & verify
Write-Host "[6/6] apksigner sign & verify..." -ForegroundColor Green
$FinalApk = Join-Path $DistApkDir $OutApkName
& $tc.apksigner sign `
    --ks $tc.debugKeystore `
    --ks-key-alias $tc.debugKeyAlias `
    --ks-pass "pass:$($tc.debugKeyStorePass)" `
    --key-pass "pass:$($tc.debugKeyPass)" `
    --out $FinalApk `
    $AlignedApk
if ($LASTEXITCODE -ne 0) { throw "apksigner sign failed ($LASTEXITCODE)" }

& $tc.apksigner verify --verbose $FinalApk
if ($LASTEXITCODE -ne 0) { throw "apksigner verify failed ($LASTEXITCODE)" }

# Verify POSIX slashes & core web asset present inside signed APK
$verifyZip = [System.IO.Compression.ZipFile]::OpenRead($FinalApk)
try {
    $badEntries = $verifyZip.Entries | Where-Object { $_.FullName.Contains('\') }
    if ($badEntries) { throw "Found backslash ZIP entries in APK!" }
    if ($null -eq $verifyZip.GetEntry("assets/web/index.html")) {
        throw "Missing assets/web/index.html in signed APK!"
    }
} finally {
    $verifyZip.Dispose()
}

# 7. Publish OTA artifacts (app/PokeCatchIdle-vX.Y.Z.apk + app/PokeCatchIdle-latest.apk + app/version.json)
# Using versioned apkFile avoids stale jsDelivr @main cache / SHA-256 mismatch across releases!
Get-ChildItem -Path $OtaAppDir -Filter "PokeCatchIdle-v*.apk" -ErrorAction SilentlyContinue | Remove-Item -Force
$VersionedOtaApk = Join-Path $OtaAppDir $OutApkName
Copy-Item -Path $FinalApk -Destination $VersionedOtaApk -Force
$LatestApk = Join-Path $OtaAppDir "PokeCatchIdle-latest.apk"
Copy-Item -Path $FinalApk -Destination $LatestApk -Force

$info = Get-Item $FinalApk
$sha = (Get-FileHash -Path $FinalApk -Algorithm SHA256).Hash.ToLowerInvariant()
$nowIso = [DateTimeOffset]::Now.ToOffset([TimeSpan]::FromHours(8)).ToString("yyyy-MM-ddTHH:mm:sszzz")

$verObj = [ordered]@{
    versionCode = $VersionCode
    versionName = $VersionName
    apkFile     = "app/$OutApkName"
    sizeBytes   = $info.Length
    sha256      = $sha
    updatedAt   = $nowIso
    changelog   = $Changelog.Trim()
}
$verJson = ($verObj | ConvertTo-Json -Depth 4) + "`n"
$verPath = Join-Path $OtaAppDir "version.json"
[System.IO.File]::WriteAllText($verPath, $verJson, (New-Object System.Text.UTF8Encoding($false)))

Write-Host ""
Write-Host "BUILD & OTA PUBLISH SUCCESS!" -ForegroundColor Green
Write-Host "Version : v$VersionName (code=$VersionCode)"
Write-Host "APK     : $FinalApk"
Write-Host "OTA APK : $LatestApk"
Write-Host "Manifest: $verPath"
Write-Host "Size    : $($info.Length) bytes ($([Math]::Round($info.Length / 1048576.0, 2)) MB)"
Write-Host "SHA256  : $sha"
if ($info.Length -gt 19922944) {
    Write-Warning "APK exceeds 19 MB! jsDelivr CDN blocks files > 20 MB with HTTP 403. Optimize public/assets before pushing OTA!"
}

if ($InstallAdb) {
    Write-Host "[adb] Installing APK to connected Xiaomi 14..." -ForegroundColor Yellow
    & $tc.adb install -r $FinalApk
}
