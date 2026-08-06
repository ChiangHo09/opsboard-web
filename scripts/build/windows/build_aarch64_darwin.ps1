# @file scripts/build/windows/build_aarch64_darwin.ps1
# @description 适用于 Windows 运行环境的自动化构建脚本，用于编译目标平台为 macOS (ARM64/Apple Silicon) 的发布包。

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

Write-Host "🚀 开始跨平台构建 OpsBoard (当前环境: Windows, 目标: macOS arm64)..."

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

Write-Host "🔨 正在编译 Go 后端 (CGO_ENABLED=0 GOOS=darwin GOARCH=arm64)..."
Set-Location $ProjectRoot
$env:CGO_ENABLED="0"
$env:GOOS="darwin"
$env:GOARCH="arm64"
go build -trimpath -o "$BinDir\opsboard" main.go

if (-not (Test-Path "$BinDir\opsboard")) {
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
} else {
    Write-Warning "⚠️  未找到任何配置文件，请在发布后手动配置！"
}

Write-Host "📦 正在复制静态资源..."
Copy-Item -Recurse -Force "$WebOutDir\*" $ResourceDir

Write-Host "✅ 构建完成！"
Write-Host "发布目录位于: $ReleaseDir"
Get-ChildItem -Recurse $ReleaseDir | Select-Object FullName
