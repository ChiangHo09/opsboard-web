//go:build windows

// @file internal/cmd/proc_windows.go
// @description Windows 平台进程存活检测实现。
//   使用 golang.org/x/sys/windows 的 OpenProcess 判断进程是否存在。

package cmd

import (
	"golang.org/x/sys/windows"
)

func init() {
	IsProcessAlive = windowsProcessAlive
}

func windowsProcessAlive(pid int) bool {
	if pid <= 1 {
		return false
	}
	// PROCESS_QUERY_LIMITED_INFORMATION 是 Windows Vista+ 可用的最小权限。
	handle, err := windows.OpenProcess(windows.PROCESS_QUERY_LIMITED_INFORMATION, false, uint32(pid))
	if err != nil {
		return false
	}
	_ = windows.CloseHandle(handle)
	return true
}
