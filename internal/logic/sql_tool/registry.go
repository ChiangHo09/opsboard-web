// @file internal/logic/sql_tool/registry.go
// @description 查询取消注册表：按 requestId 登记取消函数，供 /cancel 接口与查询结束时释放。

package sql_tool

import (
	"context"
	"sync"
)

// cancelRegistry requestId -> CancelFunc 注册表。
type cancelRegistry struct {
	mu      sync.Mutex
	cancels map[string]context.CancelFunc
}

// queryRegistry 包级查询取消注册表单例。
var queryRegistry = &cancelRegistry{cancels: make(map[string]context.CancelFunc)}

// Register 登记取消函数（同名 requestId 覆盖旧的取消函数）。
func (r *cancelRegistry) Register(requestId string, cancel context.CancelFunc) {
	r.mu.Lock()
	defer r.mu.Unlock()
	if old, ok := r.cancels[requestId]; ok {
		old()
	}
	r.cancels[requestId] = cancel
}

// Cancel 取消对应查询，返回是否命中登记。
func (r *cancelRegistry) Cancel(requestId string) bool {
	r.mu.Lock()
	defer r.mu.Unlock()
	if cancel, ok := r.cancels[requestId]; ok {
		cancel()
		return true
	}
	return false
}

// Release 查询结束后释放登记项。
func (r *cancelRegistry) Release(requestId string) {
	r.mu.Lock()
	defer r.mu.Unlock()
	delete(r.cancels, requestId)
}
