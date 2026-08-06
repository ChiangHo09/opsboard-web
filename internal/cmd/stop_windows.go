//go:build windows

// @file internal/cmd/stop_windows.go
// @description Windows 平台实例停止实现。
//   Windows 不支持发送 POSIX 信号，通过强制终止进程实现停止，
//   PID 文件由调用方清理，满足幂等性要求。

package cmd

import "os"

// stopProcess 停止目标进程。
func stopProcess(proc *os.Process) error {
	return proc.Kill()
}
