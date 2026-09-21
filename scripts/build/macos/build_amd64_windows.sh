#!/bin/bash

# @file scripts/build/macos/build_x64_windows.sh
# @description 适用于 macOS 运行环境的自动化构建脚本，用于编译目标平台为 x64_Windows 的发布包。

set -e

SCRIPT_DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" && pwd )"
PROJECT_ROOT="$(dirname "$(dirname "$(dirname "$SCRIPT_DIR")")")"

echo "开始跨平台构建 OpsBoard (当前环境: macOS, 目标: Windows amd64)..."
echo "项目根目录: $PROJECT_ROOT"

cd "$PROJECT_ROOT"

RELEASE_DIR="release"
BIN_DIR="$RELEASE_DIR/bin"
MANIFEST_DIR="$RELEASE_DIR/manifest"
CONFIG_DIR="$MANIFEST_DIR/config"
RESOURCE_DIR="$RELEASE_DIR/resource"
LOGS_DIR="$RELEASE_DIR/logs"
WEB_DIR="web"
WEB_OUT_DIR="$WEB_DIR/dist/web/browser"

echo "清理旧文件..."
rm -rf "$RELEASE_DIR"

echo "创建目录结构..."
mkdir -p "$BIN_DIR"
mkdir -p "$CONFIG_DIR"
mkdir -p "$RESOURCE_DIR"
mkdir -p "$LOGS_DIR"

echo "编译前端 (Angular)..."
cd "$WEB_DIR"
if [ ! -d "node_modules" ]; then
    echo "   正在安装前端依赖..."
    npm install
fi
npm run build
cd ..

if [ ! -f "$WEB_OUT_DIR/index.html" ]; then
    echo "前端构建失败：未找到 index.html"
    exit 1
fi

echo "编译后端 (Go, CGO_ENABLED=0 GOOS=windows GOARCH=amd64)..."
CGO_ENABLED=0 GOOS=windows GOARCH=amd64 go build -trimpath -o "$BIN_DIR/opsboard.exe" main.go

echo "组装发布文件..."
echo "   config 目录已创建，配置文件需在发布后手动放入: $CONFIG_DIR"

cp -r "$WEB_OUT_DIR/"* "$RESOURCE_DIR/"

echo "构建完成！"
echo "发布目录位于: $RELEASE_DIR"
