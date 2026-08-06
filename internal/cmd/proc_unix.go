//go:build !windows

// @file internal/cmd/proc_unix.go
// @description Unix 系列平台（Linux / macOS）进程存活检测实现。
//   使用 syscall.Kill(pid, 0) 探测进程是否存在，signal 0 不实际发送信号。

package cmd

import (
	"syscall"
)

func init() {
	IsProcessAlive = unixProcessAlive
}

func unixProcessAlive(pid int) bool {
	if pid <= 1 {
		return false
	}
	return syscall.Kill(pid, syscall.Signal(0)) == nil
}
