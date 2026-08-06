//go:build !darwin

// @file internal/cmd/service.go
// @description 服务注册/卸载与服务模式运行（Windows / Linux）。
//   基于 kardianos/service 统一封装系统服务能力，跨平台公共逻辑集中于此。

package cmd

import (
	"context"
	"fmt"

	"github.com/gogf/gf/v2/net/ghttp"
	"github.com/kardianos/service"
)

// 服务标识常量由平台特定文件提供：
//   - service_windows.go：Windows 定义为 OpsBoardService
//   - service_linux.go：Linux 定义为 opsboard-web
// macOS（service_darwin.go）不支持服务注册，无需引用。

// serverProgram 实现 service.Interface，承载 HTTP 服务的生命周期。
type serverProgram struct {
	ctx    context.Context
	server *ghttp.Server
}

// Start 由服务管理器调用（不阻塞）。在后台 goroutine 中启动 HTTP 服务。
func (p *serverProgram) Start(s service.Service) error {
	p.server = startHTTPServer(p.ctx)
	go p.server.Run()
	return nil
}

// Stop 由服务管理器在停止/卸载时时调用，负责优雅关闭 HTTP 服务并清理 PID 文件。
func (p *serverProgram) Stop(s service.Service) error {
	if p.server != nil {
		_ = p.server.Shutdown()
	}
	RemovePIDFile()
	return nil
}

// newServiceInstance 构造并解析当前平台的服务实例。
func newServiceInstance() (service.Service, error) {
	prg := &serverProgram{ctx: context.Background()}
	cfg := &service.Config{
		Name:        ServiceName,
		DisplayName: ServiceDisplay,
		Description: ServiceDesc,
		// 系统服务管理器将以此内部参数启动本程序，从而进入服务模式。
		Arguments: []string{"--service"},
		Option: service.KeyValue{
			"Restart": "always",
		},
	}
	return service.New(prg, cfg)
}

// installService 注册为系统服务。重复安装时给出明确提示（幂等失败）。
func installService() error {
	svc, err := newServiceInstance()
	if err != nil {
		return fmt.Errorf("创建服务实例失败: %v", err)
	}
	if err := svc.Install(); err != nil {
		return fmt.Errorf("服务注册失败（可能已注册）: %v", err)
	}
	// 注册成功后，尝试启动服务；若已启动则忽略错误（幂等）。
	if err := svc.Start(); err != nil {
		_ = err
	}
	return nil
}

// uninstallService 卸载系统服务。先尝试停止服务，再执行卸载（幂等操作）。
func uninstallService() error {
	svc, err := newServiceInstance()
	if err != nil {
		return fmt.Errorf("创建服务实例失败: %v", err)
	}
	// 先尝试停止服务（如果正在运行），忽略停止失败（可能已停止）。
	_ = svc.Stop()
	// 执行卸载
	if err := svc.Uninstall(); err != nil {
		return fmt.Errorf("服务卸载失败（可能未注册）: %v", err)
	}
	return nil
}

// runService 以服务模式运行（由系统服务管理器以 --service 参数调用）。
// 进入 kardianos 服务循环，阻塞直至服务被停止。
func runService() error {
	svc, err := newServiceInstance()
	if err != nil {
		return fmt.Errorf("创建服务实例失败: %v", err)
	}
	// 服务模式下仍要确保日志目录存在（startHTTPServer 会创建）。
	if err := svc.Run(); err != nil {
		return fmt.Errorf("服务运行失败: %v", err)
	}
	RemovePIDFile()
	return nil
}
