// Package utility 为项目提供通用的加解密、校验等工具函数。
//
// @package utility
// @file utility/optimistic_lock.go
// @description 提供基于 version 列的乐观锁公共逻辑，替代各模块手写的 updated_at 版本比对。
package utility

import (
	"database/sql"

	"opsboard-backend/internal/codes"

	"github.com/gogf/gf/v2/database/gdb"
)

// VersionColumn 统一的乐观锁版本列名。
const VersionColumn = "version"

// NextVersion 根据客户端提交的当前版本号计算写入的下一版本号。
// clientVersion 为 nil 时（旧客户端未携带版本号）返回 0，表示本次更新不修改版本列。
func NextVersion(clientVersion *int) int {
	if clientVersion == nil {
		return 0
	}
	return *clientVersion + 1
}

// ApplyVersionLock 当客户端携带版本号时，为查询追加 version = ? 条件，实现乐观锁比对。
// 返回值 locked 表示是否启用了乐观锁（启用时更新后需校验影响行数）。
func ApplyVersionLock(query *gdb.Model, column string, clientVersion *int) (*gdb.Model, bool) {
	if clientVersion == nil {
		return query, false
	}
	return query.Where(column, *clientVersion), true
}

// AssertVersionAffected 若启用了乐观锁而影响行数为 0，说明版本号不匹配，判定为并发冲突。
func AssertVersionAffected(res sql.Result, locked bool) error {
	if !locked {
		return nil
	}
	affected, _ := res.RowsAffected()
	if affected == 0 {
		return codes.OptimisticLockConflict
	}
	return nil
}
