// @file internal/cmd/server.go
// @description HTTP 服务启动逻辑（跨平台公共部分）。
//   从 cmd.go 的业务与启动逻辑中抽取，供普通模式、静默模式与服务模式复用，
//   保证三种运行方式下日志文件始终按现有业务代码生成。

package cmd

import (
	"context"
	"os"
	"strings"
	"time"

	baseMiddleware "opsboard-backend/internal/middleware"
	"opsboard-backend/internal/router"
	"opsboard-backend/internal/service"
	"opsboard-backend/internal/service/middleware"
	"opsboard-backend/utility"

	"github.com/gogf/gf/v2/frame/g"
	"github.com/gogf/gf/v2/net/ghttp"
	"github.com/gogf/gf/v2/os/gcfg"
	"github.com/gogf/gf/v2/os/gfile"
	"github.com/gogf/gf/v2/os/glog"
)

// 全局静默运行标志。true 时抑制所有控制台(标准输出)日志，但文件日志保持不变。
var SilentMode bool

// startHTTPServer 完成环境适配、日志路径锁定、路由注册等既有工作，
// 返回已构建完成的 Server 实例（不阻塞）。调用方负责决定如何运行/停止它。
func startHTTPServer(ctx context.Context) *ghttp.Server {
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
	// [Fix]: 无论目录是否已存在，都必须调用 SetPath 覆盖配置文件中的 "../logs"，
	//   否则 GoFrame 会回退到 config.yaml 的 logger.path/server.logPath，
	//   解析为项目外路径（D:\Projects\logs\），在沙箱/受限环境下被拦截导致进程崩溃。
	if logPath != "" {
		absLogPath := gfile.Abs(logPath)
		if !gfile.Exists(absLogPath) {
			_ = gfile.Mkdir(absLogPath)
		}
		_ = os.Setenv("GF_GLOG_PATH", absLogPath)
		_ = g.Log().SetPath(absLogPath)
	}

	// 1.3 引导配置适配器
	if adapter, ok := g.Cfg().GetAdapter().(*gcfg.AdapterFile); ok {
		if configPath != "" {
			_ = adapter.SetPath(configPath)
		}
	}

	// 1.4 启动前安全校验（生产环境安全密钥强校验）
	// [Security 修复]: 生产环境 (GF_MODE=product) 若 JWT 密钥缺失/仍为开发占位值，
	// 启动时即报错并退出，而不是等到运行时在每个登录请求上 panic 导致登录崩溃。
	if err := utility.ValidateJWTSecrets(ctx); err != nil {
		g.Log().Fatalf(ctx, "%v", err)
		os.Exit(1)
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
		// [Silent]: 静默模式下强制关闭当前调用的控制台输出，文件日志不受影响。
		if SilentMode {
			in.Logger.SetStdoutPrint(false)
			in.Next(ctx)
			return
		}
		// 利用 HandlerInput.Logger 是当前调用克隆实例的特性，
		// 如果当前日志级别低于控制台设定级别，则禁用当前调用的控制台输出。
		if in.Level < stdoutLevel {
			in.Logger.SetStdoutPrint(false)
		}
		in.Next(ctx)
	})

	s := g.Server()
	// [Fix]: 显式设置 Server 的 Logger 路径和访问日志路径，
	//   确保覆盖配置文件中可能残留的 "../logs"（项目外路径）。
	_ = s.Logger().SetPath(g.Log().GetPath())
	s.SetLogPath(g.Log().GetPath())

	// [Silent]: 静默模式下禁止 Server 向控制台输出访问日志与路由表。
	if SilentMode {
		s.SetLogStdout(false)
		s.Logger().SetStdoutPrint(false)
	}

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

		// [Security C2]: 不再使用默认的通配 `*`，按实际域名白名单收紧允许跨域来源。
		// 配置键：server.corsAllowOrigins（逗号分隔）。示例:
		//   corsAllowOrigins: "https://ops.example.com,https://admin.example.com"
		allowOriginsStr := strings.TrimSpace(g.Cfg().MustGet(ctx, "server.corsAllowOrigins").String())
		reqOrigin := r.Header.Get("Origin")

		if allowOriginsStr != "" {
			matched := false
			for _, o := range strings.Split(allowOriginsStr, ",") {
				trimmed := strings.TrimSpace(o)
				if trimmed != "" && trimmed == reqOrigin {
					matched = true
					corsOptions.AllowOrigin = trimmed
					break
				}
			}
			if !matched {
				if os.Getenv("GF_MODE") != "product" {
					if reqOrigin != "" {
						corsOptions.AllowOrigin = reqOrigin
					} else {
						corsOptions.AllowOrigin = "*"
					}
				} else {
					corsOptions.AllowOrigin = ""
				}
			}
		} else {
			// 未显式配置白名单。
			// 开发模式 (非 product) 保留 `*` 便于本地调试；生产环境强制禁止任意跨域来源。
			if os.Getenv("GF_MODE") != "product" {
				corsOptions.AllowOrigin = "*"
			} else {
				corsOptions.AllowOrigin = ""
			}
		}

		r.Response.CORS(corsOptions)
		r.Middleware.Next()
	})

	// 全局静态资源及非 API 限流常量
	const GlobalStaticRateLimit = 300

	group.Middleware(middleware.ErrorHandler)                                            // 注册错误处理中间件
	group.Middleware(baseMiddleware.RateLimitStatic(GlobalStaticRateLimit, time.Minute)) // [Security]: 注册全局防刷限流器 (300次/分钟)，跳过 /api 避免与 API 限流双层计数

	// 注册业务路由
	router.RegisterRoutes(group)

	// [New]: SQL 查询工具元数据异步预热（失败仅记录日志，不阻塞启动）
	utility.GoSafe(func() {
		service.SqlTool().WarmupMetadata(ctx)
	})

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

		// [Fix Bug A]: Next.js 静态导出 + trailingSlash:false 下，导出文件结构为扁平 .html/.txt
		// (app/servers.html, app/servers.txt)，而非目录形式 (app/servers/index.html)。
		// GoFrame 的 SetIndexFiles 只识别 index.html，不识别 servers.html，
		// 所以 /app/servers 会走 404 兜底。这里对非 API、非 .txt 请求尝试 <path>.html。

		// 1. RSC payload: /app/servers.txt → app/servers/index.txt 或 app/servers.txt
		if serverRoot != "" {
			rscPath := uri
			if idx := strings.Index(rscPath, "?"); idx >= 0 {
				rscPath = rscPath[:idx]
			}
			if strings.HasSuffix(rscPath, ".txt") {
				dirPath := strings.TrimSuffix(rscPath, ".txt")
				// 扁平文件: app/servers.txt
				txtFlat := gfile.Join(serverRoot, rscPath)
				if gfile.Exists(txtFlat) {
					r.Response.Header().Set("Content-Type", "text/plain; charset=utf-8")
					r.Response.ServeFile(txtFlat)
					return
				}
				// 目录形式: app/servers/index.txt
				txtDir := gfile.Join(serverRoot, dirPath, "index.txt")
				if gfile.Exists(txtDir) {
					r.Response.Header().Set("Content-Type", "text/plain; charset=utf-8")
					r.Response.ServeFile(txtDir)
					return
				}
			}
		}

		// 2. 页面 HTML: /app/servers → app/servers.html 或 app/servers/index.html
		if serverRoot != "" {
			pagePath := uri
			if idx := strings.Index(pagePath, "?"); idx >= 0 {
				pagePath = pagePath[:idx]
			}
			// 跳过已带后缀的静态资源请求
			if !strings.Contains(pagePath, ".") {
				// 扁平文件: app/servers.html
				htmlFlat := gfile.Join(serverRoot, pagePath+".html")
				if gfile.Exists(htmlFlat) {
					r.Response.Header().Set("Content-Type", "text/html; charset=utf-8")
					r.Response.ServeFile(htmlFlat)
					return
				}
				// 目录形式: app/servers/index.html
				htmlDir := gfile.Join(serverRoot, pagePath, "index.html")
				if gfile.Exists(htmlDir) {
					r.Response.Header().Set("Content-Type", "text/html; charset=utf-8")
					r.Response.ServeFile(htmlDir)
					return
				}
			}
		}

		// 3. 最终兜底：返回 index.html
		if serverRoot != "" && gfile.Exists(gfile.Join(serverRoot, "index.html")) {
			r.Response.ServeFile(gfile.Join(serverRoot, "index.html"))
		} else {
			r.Response.WriteStatus(404)
		}
	})

	return s
}
