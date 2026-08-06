//go:build darwin

// @file internal/cmd/service_darwin.go
// @description macOS 平台服务管理占位实现。
//   按产品需求，macOS 不提供服务注册/卸载能力，传入相关参数时给出明确提示，
//   而不是静默成功或产生误导性输出。

package cmd

import (
	"context"
	"fmt"
)

// installService macOS 不支持，返回明确提示。
func installService() error {
	return fmt.Errorf("%w：macOS 不支持服务注册，请以普通前台模式或 --silent 方式运行", errPlatformUnsupported)
}

// uninstallService macOS 不支持，返回明确提示。
func uninstallService() error {
	return fmt.Errorf("%w：macOS 不支持服务卸载，平台未注册任何 OpsBoard 服务", errPlatformUnsupported)
}

// runService macOS 不提供服务模式。
// 若出现（仅可能在手动误传 --service 时），等价于前台运行以避免误导并保证业务可用。
func runService() error {
	_ = context.Background()
	// macOS 无系统服务可运行；直接以前台方式启动 HTTP 服务（保持日志文件正常生成）。
	return runForeground(context.Background(), false)
}
