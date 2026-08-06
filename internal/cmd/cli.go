// @file internal/cmd/cli.go
// @description 跨平台统一参数解析与命令分派入口。
//   所有平台的参数名称、语义、帮助信息和退出码完全一致。
//   Windows/Linux 额外支持服务注册/卸载，macOS 不支持并给出明确提示。

package cmd

import (
	"context"
	"errors"
	"fmt"
	"os"
	"strings"
)

// errPlatformUnsupported 表示在当前平台上不支持该服务管理操作（如 macOS）。
var errPlatformUnsupported = errors.New("当前平台不支持服务注册/卸载操作")

// 统一退出码语义：0=成功，1=参数错误，2=平台不支持，3=操作失败。
const (
	ExitCodeOK             = 0
	ExitCodeArgError       = 1
	ExitCodePlatformNotSup = 2
	ExitCodeOperationFail  = 3
)

// CLI 是跨平台统一的命令行入口，从 main.go 调用，返回进程退出码。
// 负责解析 os.Args，根据参数分流到对应处理函数。
func CLI(ctx context.Context) int {
	args := os.Args[1:]

	// 无参数：保持现有行为，默认启动 HTTP 服务（前台阻塞运行）
	if len(args) == 0 {
		if err := runForeground(ctx, false); err != nil {
			printErr(err)
			return ExitCodeOperationFail
		}
		return ExitCodeOK
	}

	// 提取第一个参数（命令）
	cmdArg := strings.TrimSpace(args[0])

	switch cmdArg {
	case "--help", "-h":
		printHelp()
		return ExitCodeOK

	case "--silent":
		if err := runForeground(ctx, true); err != nil {
			printErr(err)
			return ExitCodeOperationFail
		}
		return ExitCodeOK

	case "--stop":
		if err := stopRunningInstance(); err != nil {
			printErr(err)
			return ExitCodeOperationFail
		}
		fmt.Println("实例已成功停止。")
		return ExitCodeOK

	case "--install-service":
		if err := installService(); err != nil {
			printErr(err)
			if errors.Is(err, errPlatformUnsupported) {
				return ExitCodePlatformNotSup
			}
			return ExitCodeOperationFail
		}
		fmt.Println("服务注册成功。")
		return ExitCodeOK

	case "--uninstall-service":
		if err := uninstallService(); err != nil {
			printErr(err)
			if errors.Is(err, errPlatformUnsupported) {
				return ExitCodePlatformNotSup
			}
			return ExitCodeOperationFail
		}
		fmt.Println("服务卸载成功。")
		return ExitCodeOK

	// 内部参数：由系统服务管理器（systemd / SCM）传入，表示以服务模式运行。
	// 此参数不会出现在帮助信息中，用户无需手动传入。
	case "--service":
		if err := runService(); err != nil {
			printErr(err)
			return ExitCodeOperationFail
		}
		return ExitCodeOK

	default:
		fmt.Fprintf(os.Stderr, "未知参数: %s\n\n", cmdArg)
		printHelp()
		return ExitCodeArgError
	}
}

func printErr(err error) {
	fmt.Fprintf(os.Stderr, "错误: %v\n", err)
}

// printHelp 输出帮助信息。
func printHelp() {
	self := os.Args[0]
	fmt.Fprintf(os.Stdout, `OpsBoard - 运维信息管理平台

用法:
  %[1]s                     启动 HTTP 服务（默认前台运行）
  %[1]s --silent            静默运行（后台守护进程，控制台不输出日志，文件日志正常写入）
  %[1]s --stop              停止当前运行实例
  %[1]s --install-service    [仅 Windows/Linux] 注册为系统服务
  %[1]s --uninstall-service  [仅 Windows/Linux] 卸载系统服务
  %[1]s --help              显示此帮助信息

退出码:
  0  成功
  1  参数错误
  2  当前平台不支持所请求的操作
  3  操作失败

`, self)
}

// stopRunningInstance 从 PID 文件读取并停止当前运行实例。
func stopRunningInstance() error {
	pid := ReadPID()
	if pid == 0 {
		return fmt.Errorf("未找到运行中的实例（PID 文件不存在或为空）")
	}

	if !IsProcessAlive(pid) {
		RemovePIDFile()
		return fmt.Errorf("PID 文件中的进程 (PID=%d) 已不存在，已清理孤儿 PID 文件", pid)
	}

	proc, err := os.FindProcess(pid)
	if err != nil {
		return fmt.Errorf("查找进程 (PID=%d) 失败: %v", pid, err)
	}

	if err := stopProcess(proc); err != nil {
		return fmt.Errorf("停止进程 (PID=%d) 失败: %v", pid, err)
	}

	RemovePIDFile()
	return nil
}
