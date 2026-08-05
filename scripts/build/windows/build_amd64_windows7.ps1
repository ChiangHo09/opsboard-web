# @file scripts/build/windows/build_x64_windows7.ps1
# @description 适用于 Windows 7 的构建脚本，使用专门的兼容版 Go 编译器。

$ErrorActionPreference = "Stop"

$ProjectRoot = Resolve-Path "$PSScriptRoot\..\..\.."
$ReleaseDir = Join-Path $ProjectRoot "release"
$BinDir = Join-Path $ReleaseDir "bin"
$ManifestDir = Join-Path $ReleaseDir "manifest"
$ConfigDir = Join-Path $ManifestDir "config"
$ResourceDir = Join-Path $ReleaseDir "resource"
$LogsDir = Join-Path $ReleaseDir "logs"
$WebDir = Join-Path $ProjectRoot "web"
$WebOutDir = Join-Path $WebDir "out"

Write-Host "🚀 开始构建 OpsBoard (目标: Windows 7 amd64)..."

if (Test-Path $ReleaseDir) {
    Write-Host "🧹 清理旧发布目录..."
    Remove-Item -Recurse -Force $ReleaseDir
}

Write-Host "📂 创建目录结构..."
New-Item -ItemType Directory -Force -Path $BinDir | Out-Null
New-Item -ItemType Directory -Force -Path $ConfigDir | Out-Null
New-Item -ItemType Directory -Force -Path $ResourceDir | Out-Null
New-Item -ItemType Directory -Force -Path $LogsDir | Out-Null

Write-Host "📦 正在构建前端 (Next.js)..."
Push-Location $WebDir
try {
    if (-not (Test-Path "node_modules")) {
        Write-Host "   正在安装前端依赖..."
        npm install
    }
    npm run build
} finally {
    Pop-Location
}

if (-not (Test-Path "$WebOutDir\index.html")) {
    Write-Error "❌ 前端构建失败：未找到 index.html"
    exit 1
}

Write-Host "🔨 正在使用 Windows 7 兼容版 Go 进行编译..."
Set-Location $ProjectRoot
$env:CGO_ENABLED="0"
$env:GOOS="windows"
$env:GOARCH="amd64"

$Win7GoRoot = "D:\go-for-win7-windows-amd64"
$WinGoBin = Join-Path $Win7GoRoot "bin"
$Win7Go = Join-Path $WinGoBin "go.exe"

if (Test-Path $Win7Go) {
    # [Fix]: 显式指定 GOROOT，防止系统环境变量导致版本不匹配 (1.25.1 vs 1.26.1)
    $oldGoroot = $env:GOROOT
    $oldPath = $env:PATH
    try {
        $env:GOROOT = $Win7GoRoot
        $env:PATH = "$WinGoBin;" + $env:PATH
        
        Write-Host "   正在执行编译 (GOROOT: $env:GOROOT)..."
        & $Win7Go build -trimpath -o "$BinDir\opsboard.exe" main.go
    } finally {
        $env:GOROOT = $oldGoroot
        $env:PATH = $oldPath
    }
} else {
    Write-Error "❌ 未找到 Windows 7 兼容版 Go: $Win7Go"
    exit 1
}

if (-not (Test-Path "$BinDir\opsboard.exe")) {
    Write-Error "❌ 编译失败！"
    exit 1
}

Write-Host "⚙️  正在复制配置文件..."
$SourceConfig = Join-Path $ProjectRoot "manifest\config\config.yaml"
$SourceExample = Join-Path $ProjectRoot "manifest\config\example.config.yaml"

if (Test-Path $SourceConfig) {
    Copy-Item $SourceConfig -Destination "$ConfigDir\config.yaml"
    Write-Host "   已使用本地配置: manifest\config\config.yaml"
} elseif (Test-Path $SourceExample) {
    Copy-Item $SourceExample -Destination "$ConfigDir\config.yaml"
    Write-Warning "⚠️  未找到 config.yaml，已使用示例配置 example.config.yaml"
}

Write-Host "📦 正在复制静态资源..."
Copy-Item -Recurse -Force "$WebOutDir\*" $ResourceDir

Write-Host "✅ [Win7] 构建完成！"
Write-Host "发布目录位于: $ReleaseDir"
