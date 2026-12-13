[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'
$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
if (-not $ScriptDir) { $ScriptDir = $PSScriptRoot }
Set-Location -Path $ScriptDir

$ProjectRoot = Split-Path -Parent $ScriptDir
$AndroidSdk = if ($env:ANDROID_HOME) { $env:ANDROID_HOME } else { Join-Path $env:LOCALAPPDATA "Android\Sdk" }
$BuildTools = Join-Path $AndroidSdk "build-tools\35.0.0"
$PlatformJar = Join-Path $AndroidSdk "platforms\android-35\android.jar"

$Aapt2 = Join-Path $BuildTools "aapt2.exe"
$D8 = Join-Path $BuildTools "d8.bat"
$ZipAlign = Join-Path $BuildTools "zipalign.exe"
$ApkSigner = Join-Path $BuildTools "apksigner.bat"

$BuildDir = Join-Path $ScriptDir "build"
$AssetsWww = Join-Path $BuildDir "assets\www"
$CompiledRes = Join-Path $BuildDir "compiled_res"
$GenSrc = Join-Path $BuildDir "gen"
$ClassesDir = Join-Path $BuildDir "classes"
$DexDir = Join-Path $BuildDir "dex"
$KeystorePath = Join-Path $ScriptDir "amina-debug.keystore"
$OutputApk = Join-Path $ProjectRoot "Amina-AAC-Studio.apk"

Write-Host "1. Cleaning and staging web assets..."
if (Test-Path $BuildDir) { Remove-Item -Recurse -Force $BuildDir }
New-Item -ItemType Directory -Path $AssetsWww, $CompiledRes, $GenSrc, $ClassesDir, $DexDir -Force | Out-Null

# Copy HTML, manifest, SW, and root baseline files
$RootFiles = @(
    "index.html",
    "chance-invaders.html",
    "dallas-cowboys-studio.html",
    "read-for-me.html",
    "manifest.json",
    "sw.js",
    "high-gloss-lacquer.css",
    "high-gloss-lacquer.js",
    "aws-enterprise-baseline.css",
    "aws-enterprise-baseline.js",
    "cosmic-background.js",
    "mcp-baseline.js"
)
foreach ($f in $RootFiles) {
    $srcPath = Join-Path $ProjectRoot $f
    if (Test-Path $srcPath) {
        Copy-Item -Path $srcPath -Destination $AssetsWww -Force
    }
}
foreach ($dir in @("css", "js", "assets")) {
    $srcDir = Join-Path $ProjectRoot $dir
    if (Test-Path $srcDir) {
        Copy-Item -Path $srcDir -Destination $AssetsWww -Recurse -Force
    }
}

Write-Host "2. Generating launcher icon PNG..."
$MipmapDir = Join-Path $ScriptDir "res\mipmap-xhdpi"
New-Item -ItemType Directory -Path $MipmapDir -Force | Out-Null
$IconPath = Join-Path $MipmapDir "ic_launcher.png"

python -c @"
import struct, zlib
w, h = 96, 96
rows = []
for y in range(h):
    row = bytearray([0])
    for x in range(w):
        dx, dy = x - 48, y - 48
        dist = (dx*dx + dy*dy) ** 0.5
        if dist < 44:
            # Deep navy background with amber/gold inner ring and white speech bubble core
            if 36 < dist < 41:
                r, g, b, a = 240, 136, 62, 255
            elif (dx*dx + (dy+2)*(dy+2)) < 20*20 or (abs(dx+8) < 8 and dy >= 10 and dy < 24):
                r, g, b, a = 248, 250, 252, 255
            else:
                r, g, b, a = 9, 13, 22, 255
        else:
            r, g, b, a = 0, 0, 0, 0
        row.extend([r, g, b, a])
    rows.append(bytes(row))
raw = b''.join(rows)
def chunk(tag, data):
    return struct.pack('>I', len(data)) + tag + data + struct.pack('>I', zlib.crc32(tag + data) & 0xffffffff)
png = b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 6, 0, 0, 0)) + chunk(b'IDAT', zlib.compress(raw, 9)) + chunk(b'IEND', b'')
with open(r'$IconPath', 'wb') as f:
    f.write(png)
print('Icon generated:', len(png), 'bytes')
"@

Write-Host "3. Compiling Android resources with aapt2..."
& $Aapt2 compile --dir (Join-Path $ScriptDir "res") -o (Join-Path $CompiledRes "res.zip")
if ($LASTEXITCODE -ne 0) { throw "aapt2 compile failed" }

$UnalignedApk = Join-Path $BuildDir "unaligned.apk"
& $Aapt2 link `
    -I $PlatformJar `
    --manifest (Join-Path $ScriptDir "AndroidManifest.xml") `
    -A (Join-Path $BuildDir "assets") `
    --java $GenSrc `
    -o $UnalignedApk `
    (Join-Path $CompiledRes "res.zip")
if ($LASTEXITCODE -ne 0) { throw "aapt2 link failed" }

Write-Host "4. Compiling Java sources with javac..."
$JavaFiles = @(
    (Join-Path $ScriptDir "src\com\amina\aacstudio\MainActivity.java"),
    (Join-Path $GenSrc "com\amina\aacstudio\R.java")
)
& javac --release 11 -classpath $PlatformJar -d $ClassesDir $JavaFiles
if ($LASTEXITCODE -ne 0) { throw "javac failed" }

Write-Host "5. Converting bytecode to classes.dex with d8..."
$ClassFiles = Get-ChildItem -Path $ClassesDir -Filter "*.class" -Recurse | ForEach-Object { $_.FullName }
& $D8 --min-api 24 --lib $PlatformJar --output $DexDir $ClassFiles
if ($LASTEXITCODE -ne 0) { throw "d8 failed" }

Write-Host "6. Packaging classes.dex into APK..."
$DexFile = Join-Path $DexDir "classes.dex"
python -c @"
import zipfile
with zipfile.ZipFile(r'$UnalignedApk', 'a', compression=zipfile.ZIP_DEFLATED) as zf:
    zf.write(r'$DexFile', 'classes.dex')
print('Added classes.dex to APK')
"@

Write-Host "7. Aligning APK with zipalign..."
$AlignedApk = Join-Path $BuildDir "aligned.apk"
& $ZipAlign -f -p 4 $UnalignedApk $AlignedApk
if ($LASTEXITCODE -ne 0) { throw "zipalign failed" }

Write-Host "8. Signing APK with apksigner..."
if (-not (Test-Path $KeystorePath)) {
    & keytool -genkeypair -v -keystore $KeystorePath -storepass aminaaac123 -alias aminakey -keypass aminaaac123 -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Amina AAC Studio, OU=Accessibility, O=Amina AAC, L=Dallas, ST=TX, C=US"
    if ($LASTEXITCODE -ne 0) { throw "keytool failed" }
}

& $ApkSigner sign --ks $KeystorePath --ks-pass pass:aminaaac123 --ks-key-alias aminakey --key-pass pass:aminaaac123 --out $OutputApk $AlignedApk
if ($LASTEXITCODE -ne 0) { throw "apksigner sign failed" }

& $ApkSigner verify --verbose $OutputApk
if ($LASTEXITCODE -ne 0) { throw "apksigner verify failed" }

$Info = Get-Item $OutputApk
Write-Host ("SUCCESS! Built signed Android APK: {0} ({1:N2} MB)" -f $Info.FullName, ($Info.Length / 1MB))
