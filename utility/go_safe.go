// Package utility 为项目提供通用的加解密、校验等工具函数。
//
// @package utility
// @file utility/go_safe.go
// @description 后台任务 panic 防护：goroutine + recover 收敛 panic，
//
//	panic 信息经注入的回调落库，避免 utility 反向依赖 internal/service 造成 import cycle。
package utility

import (
	"context"
	"fmt"
	"runtime/debug"
	"sync"

	"github.com/gogf/gf/v2/frame/g"
)

// PanicRecorder 后台任务 panic 落库回调，由业务层通过 SetPanicRecorder 注入。
type PanicRecorder func(message, stack string)

var (
	panicRecorderMu sync.RWMutex
	panicRecorder   PanicRecorder
)

// SetPanicRecorder 注册 panic 落库实现，传 nil 可清空。
func SetPanicRecorder(recorder PanicRecorder) {
	panicRecorderMu.Lock()
	panicRecorder = recorder
	panicRecorderMu.Unlock()
}

// ReportPanic 记录 panic：写日志并交由已注册的 recorder 落库。
// recorder 未注册时仅写日志降级；recorder 自身 panic 不再向外传播。
func ReportPanic(rec any) {
	message := fmt.Sprintf("后台任务 panic: %v", rec)
	stack := string(debug.Stack())
	g.Log().Errorf(context.Background(), "%s\n%s", message, stack)

	panicRecorderMu.RLock()
	recorder := panicRecorder
	panicRecorderMu.RUnlock()
	if recorder == nil {
		return
	}

	func() {
		defer func() {
			if r := recover(); r != nil {
				g.Log().Errorf(context.Background(), "panic 落库回调异常: %v", r)
			}
		}()
		recorder(message, stack)
	}()
}

// GoSafe 启动受保护的后台 goroutine，panic 时经 ReportPanic 收敛落库，不导致进程崩溃。
func GoSafe(fn func()) {
	go func() {
		defer func() {
			if rec := recover(); rec != nil {
				ReportPanic(rec)
			}
		}()
		fn()
	}()
}

// SafeErrFunc 包装异步任务回调：panic 时经 ReportPanic 收敛并转为 error 返回，
// 保证 errgroup 等调用方不因 panic 崩溃，且保持"返回 error 中止任务组"的原有语义。
func SafeErrFunc(fn func() error) func() error {
	return func() (err error) {
		defer func() {
			if rec := recover(); rec != nil {
				ReportPanic(rec)
				err = fmt.Errorf("后台任务 panic: %v", rec)
			}
		}()
		return fn()
	}
}
