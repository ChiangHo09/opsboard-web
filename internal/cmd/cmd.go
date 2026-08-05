// @file internal/cmd/cmd.go
// @description 命令行管理，定义应用启动命令和引导逻辑。
// @modification
//   - [Refactor]: 注册全局错误处理中间件 ErrorHandler。

package cmd

import (
	"context"
	_ "opsboard-backend/internal/logic"            // 触发 logic 层注册
	_ "opsboard-backend/internal/logic/excel"      // 触发 Excel logic 层注册
	_ "opsboard-backend/internal/logic/permission" // [New] 触发 Permission logic 层注册
	baseMiddleware "opsboard-backend/internal/middleware"
	"opsboard-backend/internal/router"
	"opsboard-backend/internal/service/middleware"
	"os"
	"time"

	"github.com/gogf/gf/v2/frame/g"
	"github.com/gogf/gf/v2/net/ghttp"
	"github.com/gogf/gf/v2/os/gcfg"
	"github.com/gogf/gf/v2/os/gcmd"
	"github.com/gogf/gf/v2/os/gfile"
	"github.com/gogf/gf/v2/os/glog"
)

var (
	Main = gcmd.Command{
		Name:  "main",
		Usage: "main",
		Brief: "start http server",
		Func: func(ctx context.Context, parser *gcmd.Parser) (err error) {
			// --- 1. 全平台智能环境适配与日志路径锁定 ---
			selfDir := gfile.SelfDir()
			configPath := ""
			logPath := ""

			// 1.1 探测核心目录 (基于程序位置，不依赖 CWD)
			if gfile.Exists(gfile.Join(selfDir, "..", "manifest/config")) {
				// 场景：在 release/bin 下运行，配置在 ../manifest/config
				configPath = gfile.Join(selfDir, "..", "manifest/config")
				logPath = gfile.Join(selfDir, "..", "logs")
			} else if gfile.Exists(gfile.Join(selfDir, "manifest/config")) {
				// 场景：在项目根目录或 release 根目录运行
				configPath = gfile.Join(selfDir, "manifest/config")
				logPath = gfile.Join(selfDir, "logs")
			} else if gfile.Exists("manifest/config") {
				// 场景：开发调试，依赖 CWD
				configPath = "manifest/config"
				logPath = "logs"
			}

			// 1.2 强制锁定日志路径 (必须在任何 g.Cfg() 或 g.Server() 调用之前)
			if logPath != "" {
				absLogPath := gfile.Abs(logPath)
				if !gfile.Exists(absLogPath) {
					_ = gfile.Mkdir(absLogPath)
					_ = os.Setenv("GF_GLOG_PATH", absLogPath)
					_ = g.Log().SetPath(absLogPath)
				}
			}

			// 1.3 引导配置适配器
			if adapter, ok := g.Cfg().GetAdapter().(*gcfg.AdapterFile); ok {
				if configPath != "" {
					_ = adapter.SetPath(configPath)
				}
			}

			// --- 1.4 智能日志分流逻辑 (独立控制台/文件级别) ---
			// 获取控制台独立级别配置
			stdoutLevelStr := g.Cfg().MustGet(ctx, "logger.stdoutLevel", "info").String()
			stdoutLevel := g.Log().GetLevel()
			if stdoutLevelStr != "" {
				// 临时创建一个 logger 来解析级别字符串
				tempLogger := glog.New()
				if err := tempLogger.SetLevelStr(stdoutLevelStr); err == nil {
					stdoutLevel = tempLogger.GetLevel()
				}
			}

			// 注册全局日志 Handler
			g.Log().SetHandlers(func(ctx context.Context, in *glog.HandlerInput) {
				// 利用 HandlerInput.Logger 是当前调用克隆实例的特性，
				// 如果当前日志级别低于控制台设定级别，则禁用当前调用的控制台输出。
				if in.Level < stdoutLevel {
					in.Logger.SetStdoutPrint(false)
				}
				in.Next(ctx)
			})

			s := g.Server()
			// [Fix]: 显式设置 Server 的 Logger 路径，确保其行为与全局一致。
			_ = s.Logger().SetPath(g.Log().GetPath())

			// [Security]: 注册全局范围的安全响应头，覆盖未匹配到具体路由的前端静态文件、SPA 兜底页及接口
			s.Use(baseMiddleware.SecurityHeaders)

			// 2. 确定静态资源目录 (serverRoot)
			var serverRoot string
			if gfile.Exists(gfile.Join(selfDir, "..", "resource")) {
				serverRoot = gfile.Join(selfDir, "..", "resource")
			} else if gfile.Exists(gfile.Join(selfDir, "resource")) {
				serverRoot = gfile.Join(selfDir, "resource")
			} else if gfile.Exists("resource") {
				serverRoot = "resource"
			}

			if serverRoot != "" {
				g.Log().Infof(ctx, "检测到静态资源目录 (Self-Based): %s", serverRoot)
				s.SetServerRoot(serverRoot)
				s.SetIndexFiles([]string{"index.html"})
			} else {
				g.Log().Info(ctx, "未检测到静态资源目录，进入开发模式 (仅 API 服务)")
			}

			// 注册全局中间件：CORS 和 ErrorHandler
			group := s.Group("/")

			// [Security]: 自定义严格的 CORS 策略
			group.Middleware(func(r *ghttp.Request) {
				corsOptions := r.Response.DefaultCORSOptions()
				// 因为系统采用 JWT Header 认证，完全不依赖 Cookie，所以禁用 AllowCredentials
				// 这能有效切断传统的基于 Cookie 的 CSRF 路径。
				corsOptions.AllowCredentials = "false"

				// 在此处可以根据配置文件动态设置 AllowOrigin
				// corsOptions.AllowOrigin = "https://your-domain.com"

				r.Response.CORS(corsOptions)
				r.Middleware.Next()
			})

			// 全局静态资源及非 API 限流常量
			const GlobalStaticRateLimit = 300

			group.Middleware(middleware.ErrorHandler)                                      // 注册错误处理中间件
			group.Middleware(baseMiddleware.RateLimit(GlobalStaticRateLimit, time.Minute)) // [Security]: 注册全局防刷限流器 (300次/分钟)

			// 注册业务路由
			router.RegisterRoutes(group)

			// 404 兜底路由：支持 SPA 前端路由
			s.BindStatusHandler(404, func(r *ghttp.Request) {
				// [Security]: StatusHandler 独立于路由周期，手动补全所有安全头，防止前端路由逃逸保护
				baseMiddleware.InjectSecurityHeaders(r)

				// 如果是 API 请求，保持 404
				uri := r.RequestURI
				if len(uri) >= 4 && uri[:4] == "/api" {
					r.Response.WriteJson(g.Map{
						"code":    404,
						"message": "接口路径不存在 (404 Not Found)",
					})
					return
				}

				// 仅在静态资源目录存在时尝试返回 index.html
				if serverRoot != "" && gfile.Exists(gfile.Join(serverRoot, "index.html")) {
					r.Response.ServeFile(gfile.Join(serverRoot, "index.html"))
				} else {
					r.Response.WriteStatus(404)
				}
			})

			s.Run()
			return nil
		},
	}
)
