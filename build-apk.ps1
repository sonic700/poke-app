param(
    [string]$Changelog = "v1.0.0: 宝可梦远征首发版——关都至卡洛斯6大地区、721只宝可梦(普通+闪光)+30种Mega离线像素图集、自动巡逻抓宠融合升星、道馆等级锁、动态天气与树果狙击、传说神兽&天气Mega石团体战、8小时离线收益。",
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

$manifestTxt = Get-Content $Manifest -Raw -Encoding UTF8
$vcMatch = [regex]::Match($manifestTxt, 'android:versionCode="(\d+)"')
$vnMatch = [regex]::Match($manifestTxt, 'android:versionName="([^"]+)"')
$VersionCode = [int]$vcMatch.Groups[1].Value
$VersionName = $vnMatch.Groups[1].Value.Trim()
$OutApkName = "PokeCatchIdle-v$VersionName.apk"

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
if (Test-Path $WebAssetsDir) { Remove-Item -Path $WebAssetsDir -Recurse -Force }
New-Item -ItemType Directory -Force -Path $WebAssetsDir | Out-Null
Copy-Item -Path (Join-Path $WebDistDir "*") -Destination $WebAssetsDir -Recurse -Force
Write-Host "[assets] Synced dist/ -> $WebAssetsDir" -ForegroundColor Cyan

if (Test-Path $BuildDir) { Remove-Item -Path $BuildDir -Recurse -Force }
$GenDir = Join-Path $BuildDir "gen"
$ClassesDir = Join-Path $BuildDir "classes"
$DexDir = Join-Path $BuildDir "dex"
New-Item -ItemType Directory -Force -Path $GenDir, $ClassesDir, $DexDir, $DistApkDir, $OtaAppDir | Out-Null

Write-Host "[1/6] aapt2 compile..." -ForegroundColor Green
$CompiledZip = Join-Path $BuildDir "compiled_res.zip"
& $tc.aapt2 compile --dir $ResDir -o $CompiledZip
if ($LASTEXITCODE -ne 0) { throw "aapt2 compile failed ($LASTEXITCODE)" }

Write-Host "[2/6] aapt2 link..." -ForegroundColor Green
$UnsignedApk = Join-Path $BuildDir "unsigned.apk"
& $tc.aapt2 link -o $UnsignedApk -I $tc.androidJar --manifest $Manifest --java $GenDir --min-sdk-version 26 --target-sdk-version 34 --auto-add-overlay $CompiledZip
if ($LASTEXITCODE -ne 0) { throw "aapt2 link failed ($LASTEXITCODE)" }

Write-Host "[3/6] javac..." -ForegroundColor Green
$JavaFiles = @()
$JavaFiles += Get-ChildItem -Path $JavaDir -Recurse -Filter "*.java" | ForEach-Object { $_.FullName }
$JavaFiles += Get-ChildItem -Path $GenDir -Recurse -Filter "*.java" | ForEach-Object { $_.FullName }
$SourcesList = Join-Path $BuildDir "sources.txt"
[System.IO.File]::WriteAllLines($SourcesList, $JavaFiles, (New-Object System.Text.UTF8Encoding($false)))
$BootClasspath = "$($tc.androidJar);$($tc.coreLambdaStubs)"
& $tc.javac -encoding UTF-8 -source 8 -target 8 -Xlint:-options -bootclasspath $BootClasspath -d $ClassesDir "@$SourcesList"
if ($LASTEXITCODE -ne 0) { throw "javac failed ($LASTEXITCODE)" }

Write-Host "[4/6] d8..." -ForegroundColor Green
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem
$ClassesJar = Join-Path $BuildDir "classes.jar"
[System.IO.Compression.ZipFile]::CreateFromDirectory($ClassesDir, $ClassesJar)
& $tc.java -cp $tc.d8Jar com.android.tools.r8.D8 --min-api 26 --lib $tc.androidJar --output $DexDir $ClassesJar
if ($LASTEXITCODE -ne 0) { throw "d8 failed ($LASTEXITCODE)" }
$DexFile = Join-Path $DexDir "classes.dex"

Write-Host "[5/6] Pack classes.dex, assets/web/ & zipalign..." -ForegroundColor Green
$zip = [System.IO.Compression.ZipFile]::Open($UnsignedApk, [System.IO.Compression.ZipArchiveMode]::Update)
try {
    [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, $DexFile, "classes.dex", [System.IO.Compression.CompressionLevel]::Optimal) | Out-Null
    $assetFiles = Get-ChildItem -Path $AssetsDir -Recurse -File
    foreach ($af in $assetFiles) {
        $rel = $af.FullName.Substring($AssetsDir.Length).TrimStart('\', '/') -replace '\\', '/'
        $entryName = "assets/$rel"
        [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, $af.FullName, $entryName, [System.IO.Compression.CompressionLevel]::Optimal) | Out-Null
    }
} finally {
    $zip.Dispose()
}

$AlignedApk = Join-Path $BuildDir "aligned.apk"
& $tc.zipalign -f -p 4 $UnsignedApk $AlignedApk
if ($LASTEXITCODE -ne 0) { throw "zipalign failed ($LASTEXITCODE)" }

Write-Host "[6/6] apksigner sign & verify..." -ForegroundColor Green
$FinalApk = Join-Path $DistApkDir $OutApkName
& $tc.apksigner sign --ks $tc.debugKeystore --ks-key-alias $tc.debugKeyAlias --ks-pass "pass:$($tc.debugKeyStorePass)" --key-pass "pass:$($tc.debugKeyPass)" --out $FinalApk $AlignedApk
if ($LASTEXITCODE -ne 0) { throw "apksigner sign failed ($LASTEXITCODE)" }
& $tc.apksigner verify --verbose $FinalApk
if ($LASTEXITCODE -ne 0) { throw "apksigner verify failed ($LASTEXITCODE)" }

$OtaApk = Join-Path $OtaAppDir $OutApkName
Copy-Item -Path $FinalApk -Destination $OtaApk -Force
$SizeBytes = (Get-Item $FinalApk).Length
$Sha256 = (Get-FileHash -Path $FinalApk -Algorithm SHA256).Hash.ToLowerInvariant()
$manifestObj = [ordered]@{
    versionCode = $VersionCode
    versionName = $VersionName
    apkFile = "app/$OutApkName"
    sizeBytes = $SizeBytes
    sha256 = $Sha256
    updatedAt = (Get-Date -Format "yyyy-MM-ddTHH:mm:ssK")
    changelog = $Changelog
}
$manifestObj | ConvertTo-Json -Depth 4 | Set-Content -Path (Join-Path $OtaAppDir "version.json") -Encoding UTF8

Write-Host ""
Write-Host "BUILD SUCCESS!" -ForegroundColor Green
Write-Host "Version : v$VersionName (code=$VersionCode)"
Write-Host "APK     : $FinalApk"
Write-Host "Size    : $SizeBytes bytes ($([math]::Round($SizeBytes / 1MB, 2)) MB)"
Write-Host "SHA256  : $Sha256"

if ($InstallAdb) {
    adb install -r $FinalApk
}
