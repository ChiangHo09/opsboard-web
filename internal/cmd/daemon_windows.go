// @file internal/cmd/daemon_windows.go
// @description Windows 平台静默模式后台化（daemonize）的具体实现。
//   Windows 没有 POSIX fork，这里通过 os.StartProcess 以“无窗口 + 脱离会话”的方式
//   启动自身副本：CREATE_NO_WINDOW 杜绝弹出新的控制台窗口，DETACHED_PROCESS 让子进程
//   完全脱离当前控制台会话，从而彻底释放调用方的终端输入权。
//   子进程的声明周期脱离父进程独立，父进程随即退出。

//go:build windows

package cmd

import (
	"fmt"
	"os"
	"path/filepath"

	"golang.org/x/sys/windows"
)

// spawnDetached 启动当前可执行文件的分离副本（静默后台进程）。
// 返回 nil 表示子进程已成功拉起的指示（父进程应立即退出）。
func spawnDetached() error {
	exe, err := os.Executable()
	if err != nil {
		return fmt.Errorf("无法获取当前可执行文件路径: %v", err)
	}

	// 空设备句柄：静默子进程不与父终端共享任何 stdio，确保终端输入完全释放。
	nul, err := os.OpenFile(os.DevNull, os.O_RDWR, 0)
	if err != nil {
		return fmt.Errorf("无法打开空设备: %v", err)
	}
	defer nul.Close()

	// 仅传递子进程标记，避免残留、避免循环派生。
	env := append(os.Environ(), daemonChildEnv+"=1")

	attr := &os.ProcAttr{
		Dir:   filepath.Dir(exe),
		Env:   env,
		Files: []*os.File{nul, nul, nul}, // stdin / stdout / stderr 全部指向空设备
		Sys: &windows.SysProcAttr{
			HideWindow:    true,
			CreationFlags: windows.CREATE_NO_WINDOW | windows.DETACHED_PROCESS | windows.CREATE_UNICODE_ENVIRONMENT,
		},
	}

	proc, err := os.StartProcess(exe, append([]string{exe}, "--silent"), attr)
	if err != nil {
		return fmt.Errorf("启动静默后台进程失败: %v", err)
	}
	// 父进程不等待子进程，立即释放自身句柄，以便退出。
	_ = proc.Release()
	return nil
}
