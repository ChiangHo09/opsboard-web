// @file internal/cmd/daemon.go
// @description 静默模式后台化（daemonize）的跨平台公共编排逻辑。
//   静默运行 --silent 的目标是“启动后立即释放终端”，使终端控制权交还用户自用。
//   实现方式为双进程分离：父进程 fork 出一个完全独立的子进程承载实际服务后
//   立即退出，终端因此不会被任何一方占用。
//   子进程的身份通过环境变量 OPSBOARD_DAEMON_CHILD 标记；真正创建分离子进程的
//   工作由平台文件 daemon_windows.go / daemon_unix.go 的 spawnDetached 承担。

package cmd

import (
	"os"
)

// daemonChildEnv 标记当前进程已经是静默模式的后台子进程。
// 子进程启动时复查该变量，避免再次 fork 造成循环派生。
const daemonChildEnv = "OPSBOARD_DAEMON_CHILD"

// daemonize 在静默模式下将当前进程后台化。
//   - 若当前进程本就是后台子进程（env 已标记），返回 isChild=true，调用方继续跑服务。
//   - 否则作为父进程 fork 出一个独立子进程并立即返回 isChild=false，调用方随之退出。
func daemonize() (isChild bool, err error) {
	if os.Getenv(daemonChildEnv) == "1" {
		return true, nil
	}
	if err := spawnDetached(); err != nil {
		return false, err
	}
	// 父进程完成任务，立即让调用方准备退出。
	return false, nil
}
