//go:build windows

// @file internal/cmd/service_windows.go
// @description Windows 平台服务标识常量。

package cmd

// Windows 平台服务标识保持默认值（与历史版本一致）。
const (
	ServiceName    = "OpsBoardService"
	ServiceDisplay = "OpsBoard 服务"
	ServiceDesc    = "OpsBoard 运维信息管理平台 HTTP 服务"
)
