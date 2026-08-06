//go:build linux

// @file internal/cmd/service_linux.go
// @description Linux 平台服务标识常量。

package cmd

// Linux 平台服务名采用与项目名一致的标识。
const (
	ServiceName    = "opsboard-web"
	ServiceDisplay = "OpsBoard 服务"
	ServiceDesc    = "OpsBoard 运维信息管理平台 HTTP 服务"
)
