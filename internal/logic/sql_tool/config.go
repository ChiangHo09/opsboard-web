// @file internal/logic/sql_tool/config.go
// @description SQL 工具模块配置读取：g.Cfg() 按需读取，配置缺失时使用内置默认值兜底。

package sql_tool

import (
	"context"
	"strings"
	"time"

	"github.com/gogf/gf/v2/frame/g"
)

// SQL 工具配置默认值。
const (
	defaultTimeout      = 10 * time.Second
	defaultMaxRows      = 500
	cellValueLimitRunes = 10000 // 单元格值截断阈值（字符数）
)

// sqlToolConfig SQL 工具运行参数。
type sqlToolConfig struct {
	Timeout time.Duration
	MaxRows int
}

// loadSqlToolConfig 读取 sqlTool 配置节，缺失或非法值回退默认。
func loadSqlToolConfig(ctx context.Context) sqlToolConfig {
	timeoutStr := g.Cfg().MustGet(ctx, "sqlTool.timeout", "10s").String()
	timeout, err := time.ParseDuration(strings.TrimSpace(timeoutStr))
	if err != nil || timeout <= 0 {
		timeout = defaultTimeout
	}

	maxRows := g.Cfg().MustGet(ctx, "sqlTool.maxRows", defaultMaxRows).Int()
	if maxRows <= 0 {
		maxRows = defaultMaxRows
	}

	return sqlToolConfig{Timeout: timeout, MaxRows: maxRows}
}
