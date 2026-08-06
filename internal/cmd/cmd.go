// @file internal/cmd/cmd.go
// @description 命令行管理，定义应用启动命令和引导逻辑。
// @modification
//   - [Refactor]: 注册全局错误处理中间件 ErrorHandler。
//   - [Refactor]: 将 HTTP 服务启动逻辑抽取至 server.go，此处仅保留默认启动入口，
//     保证不传参时行为与原实现完全一致。

package cmd

import (
	"context"
	_ "opsboard-backend/internal/logic"            // 触发 logic 层注册
	_ "opsboard-backend/internal/logic/excel"      // 触发 Excel logic 层注册
	_ "opsboard-backend/internal/logic/permission" // [New] 触发 Permission logic 层注册

	"github.com/gogf/gf/v2/os/gcmd"
)

var (
	Main = gcmd.Command{
		Name:  "main",
		Usage: "main",
		Brief: "start http server",
		Func: func(ctx context.Context, parser *gcmd.Parser) (err error) {
			// 默认启动（无参）：复用跨平台启动逻辑，行为与原实现一致（阻塞运行 HTTP 服务）。
			return runForeground(ctx, false)
		},
	}
)
