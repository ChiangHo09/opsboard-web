#!/bin/bash

# @file scripts/build/macos/build_x64_windows.sh
# @description 适用于 macOS 运行环境的自动化构建脚本，用于编译目标平台为 x64_Windows 的发布包。

set -e

SCRIPT_DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" && pwd )"
PROJECT_ROOT="$(dirname "$(dirname "$(dirname "$SCRIPT_DIR")")")"

echo "🚀 开始跨平台构建 OpsBoard (当前环境: macOS, 目标: Windows amd64)..."
echo "📂 项目根目录: $PROJECT_ROOT"

cd "$PROJECT_ROOT"

RELEASE_DIR="release"
BIN_DIR="$RELEASE_DIR/bin"
MANIFEST_DIR="$RELEASE_DIR/manifest"
CONFIG_DIR="$MANIFEST_DIR/config"
RESOURCE_DIR="$RELEASE_DIR/resource"
LOGS_DIR="$RELEASE_DIR/logs"
WEB_DIR="web"
WEB_OUT_DIR="$WEB_DIR/out"

echo "🧹 清理旧文件..."
rm -rf "$RELEASE_DIR"

echo "📂 创建目录结构..."
mkdir -p "$BIN_DIR"
mkdir -p "$CONFIG_DIR"
mkdir -p "$RESOURCE_DIR"
mkdir -p "$LOGS_DIR"

echo "📦 编译前端 (Next.js)..."
cd "$WEB_DIR"
if [ ! -d "node_modules" ]; then
    echo "   正在安装前端依赖..."
    npm install
fi
npm run build
cd ..

if [ ! -f "$WEB_OUT_DIR/index.html" ]; then
    echo "❌ 前端构建失败：未找到 index.html"
    exit 1
fi

echo "🔨 编译后端 (Go, CGO_ENABLED=0 GOOS=windows GOARCH=amd64)..."
CGO_ENABLED=0 GOOS=windows GOARCH=amd64 go build -trimpath -o "$BIN_DIR/opsboard.exe" main.go

echo "📦 组装发布文件..."

if [ -f "manifest/config/config.yaml" ]; then
    cp "manifest/config/config.yaml" "$CONFIG_DIR/config.yaml"
    echo "   已复制本地配置 manifest/config/config.yaml"
elif [ -f "manifest/config/example.config.yaml" ]; then
    cp "manifest/config/example.config.yaml" "$CONFIG_DIR/config.yaml"
    echo "⚠️  警告：未找到 config.yaml，已使用默认模板配置。"
else
    echo "⚠️  警告：未找到任何配置文件！"
fi

cp -r "$WEB_OUT_DIR/"* "$RESOURCE_DIR/"

echo "✅ 构建完成！"
echo "发布目录位于: $RELEASE_DIR"
ls -R "$RELEASE_DIR"
