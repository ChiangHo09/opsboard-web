// @file main.go
// @description 应用入口文件。
// @modification
//   - [Refactor]: 移除 internal/packed 引用，因为我们改为物理文件部署，不再将资源打包进二进制。

package main

import (
	_ "opsboard-backend/internal/logic"

	"github.com/gogf/gf/v2/os/gctx"

	"opsboard-backend/internal/cmd"

	_ "github.com/gogf/gf/contrib/drivers/mysql/v2"
)

func main() {
	cmd.Main.Run(gctx.New())
}
