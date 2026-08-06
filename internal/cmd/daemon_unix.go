// @file internal/cmd/daemon_unix.go
// @description Unix 系列平台（Linux / macOS）静默模式后台化（daemonize）的具体实现。
//   Unix 下通过 os.StartProcess + 新的进程组/会话 启动自身副本：
//   Setpgid+Setsid 使子进程脱离当前会话，不再持有父进程的终端（不再持有 stdin），
//   stdio 全部重定向到 /dev/null，从而彻底释放调用方终端的输入权。
//   子进程获得独立进程组，父进程退出后其生命周期完全独立。

//go:build !windows

package cmd

import (
	"fmt"
	"os"
	"path/filepath"
	"syscall"
)

// spawnDetached 启动当前可执行文件的分离副本（静默后台进程）。
// 返回 nil 表示子进程已成功拉起的指示（父进程应立即退出）。
func spawnDetached() error {
	exe, err := os.Executable()
	if err != nil {
		return fmt.Errorf("无法获取当前可执行文件路径: %v", err)
	}

	devNull, err := os.OpenFile(os.DevNull, os.O_RDWR, 0)
	if err != nil {
		return fmt.Errorf("无法打开空设备: %v", err)
	}
	defer devNull.Close()

	env := append(os.Environ(), daemonChildEnv+"=1")

	attr := &os.ProcAttr{
		Dir:   filepath.Dir(exe),
		Env:   env,
		Files: []*os.File{devNull, devNull, devNull}, // 全部脱离终端
		Sys: &syscall.SysProcAttr{
			Setpgid: true, // 独立进程组
			Setsid:  true, // 独立会话，脱离控制终端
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
