//go:build !windows

// @file internal/cmd/stop_unix.go
// @description Unix 系列平台（Linux / macOS）实例停止实现。
//   通过发送 SIGINT 触发运行实例优雅退出（前台模式中 s.Run() 会响应并清理 PID）。

package cmd

import "os"

// stopProcess 停止目标进程。
func stopProcess(proc *os.Process) error {
	return proc.Signal(os.Interrupt)
}
