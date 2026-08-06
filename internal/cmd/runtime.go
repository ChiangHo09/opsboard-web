// @file internal/cmd/runtime.go
// @description 前台运行控制与实例 PID 管理（跨平台公共部分）。
//   - runForeground: 普通/静默模式的前台启动，供默认启动与服务模式调用。
//   - PID 文件在启动时写入、退出时清理，供 --stop 精确定位运行实例。

package cmd

import (
	"context"
	"fmt"
	"os"
	"os/signal"
	"strconv"
	"strings"
	"syscall"

	"github.com/gogf/gf/v2/frame/g"
	"github.com/gogf/gf/v2/os/gfile"
)

// pidFileName 用于保存运行实例进程 ID 的文件名（位于日志目录或程序目录）。
const pidFileName = "opsboard.pid"

// pidFilePath 计算当前运行实例的 PID 文件路径。
// 优先与日志目录同级，便于 release 部署包内定位；否则回退到程序所在目录。
func pidFilePath() string {
	selfDir := gfile.SelfDir()
	var base string
	// 尽量与日志目录保持一致（../logs），使发布目录干净。
	if gfile.Exists(gfile.Join(selfDir, "..", "logs")) {
		base = gfile.Join(selfDir, "..", "logs")
	} else if gfile.Exists(gfile.Join(selfDir, "logs")) {
		base = gfile.Join(selfDir, "logs")
	} else if gfile.Exists("logs") {
		base = "logs"
	} else {
		base = selfDir
	}
	return gfile.Join(base, pidFileName)
}

// writePIDFile 将当前进程 PID 写入 PID 文件。
func writePIDFile() error {
	path := pidFilePath()
	if err := gfile.Mkdir(gfile.Dir(path)); err != nil {
		return err
	}
	return gfile.PutContents(path, strconv.Itoa(os.Getpid()))
}

// RemovePIDFile 清理当前实例的 PID 文件。
func RemovePIDFile() {
	path := pidFilePath()
	_ = gfile.Remove(path)
}

// ReadPID 读取 PID 文件中的进程号；不存在或为空时返回 0。
func ReadPID() int {
	path := pidFilePath()
	if !gfile.Exists(path) {
		return 0
	}
	content := strings.TrimSpace(gfile.GetContents(path))
	pid, err := strconv.Atoi(content)
	if err != nil {
		return 0
	}
	return pid
}

// IsProcessAlive 判断一个 PID 对应的进程是否存活。
// 平台差异实现位于 proc_windows.go / proc_unix.go。
var IsProcessAlive func(pid int) bool

// runForeground 启动 HTTP 服务并运行（普通模式或静默模式）。
//   - 普通模式（silent=false）：前台阻塞运行，保持原有终端占用行为不变。
//   - 静默模式（silent=true）：先检测/派生后台进程，父进程随即释放终端退出，
//     由独立子进程承载服务，真正实现“启动后不抓终端”。
//
// 无论哪种模式，文件日志都按现有业务代码正常生成。
func runForeground(ctx context.Context, silent bool) error {
	// 启动前先检查是否已有实例在运行（防止重复启动）。
	// 该检查放在静默派生之前，确保已有实例时不产生多余的后台子进程。
	if pid := ReadPID(); pid != 0 && IsProcessAlive(pid) {
		return fmt.Errorf("已有运行实例 (PID=%d)，如需要停止请使用命令: --stop", pid)
	}

	if silent {
		SilentMode = true

		// 静默模式：先尝试后台化。若当前进程是父进程（isChild=false），
		// 说明子进程已成功拉起并持有 PID/服务，父进程应立即释放终端返回。
		isChild, err := daemonize()
		if err != nil {
			return err
		}
		if !isChild {
			return nil
		}
	}

	// 依赖注册与配置加载发生在 server.go 的 startHTTPServer 中，
	// 因此这里在构建 Server 后再写入 PID 文件（确保配置/日志路径已就绪）。
	s := startHTTPServer(ctx)

	if err := writePIDFile(); err != nil {
		g.Log().Warningf(ctx, "写入 PID 文件失败: %v", err)
	}

	defer RemovePIDFile()

	// 捕获终止信号，确保 PID 文件被清理。
	sig := make(chan os.Signal, 1)
	signal.Notify(sig, syscall.SIGINT, syscall.SIGTERM)
	go func() {
		<-sig
		RemovePIDFile()
	}()

	s.Run()
	return nil
}
