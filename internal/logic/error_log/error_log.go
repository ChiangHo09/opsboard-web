// @file internal/logic/error_log/error_log.go
// @description 错误日志服务逻辑实现。

package error_log

import (
	"context"
	"encoding/json"
	"opsboard-backend/internal/codes"
	"opsboard-backend/internal/dao"
	"opsboard-backend/internal/model"
	"opsboard-backend/internal/model/entity"
	"opsboard-backend/internal/service"
	"opsboard-backend/utility"
	"sync"
	"time"

	"github.com/gogf/gf/v2/frame/g"
	"github.com/gogf/gf/v2/os/gtime"
)

const (
	maxMessageLength  = 2000
	maxStackLength    = 20000
	retentionDays     = 30
	cleanupInterval   = 24 * time.Hour
	errorLogUserAlias = "u"
)

var (
	cleanupMu       sync.Mutex
	lastCleanupTime time.Time
)

type sErrorLog struct{}

func init() {
	service.RegisterErrorLog(New())
	// 注册后台任务 panic 落库实现，供 utility.GoSafe / utility.ReportPanic 使用
	utility.SetPanicRecorder(recordPanicEntry)
}

// recordPanicEntry 后台任务 panic 落库实现：组装 error_logs 记录写入，
// 写入失败仅记录日志，不向调用方返回错误。
func recordPanicEntry(message, stack string) {
	service.ErrorLog().RecordBackendError(context.Background(), &entity.ErrorLogs{
		Source:    "backend",
		Level:     "error",
		Message:   message,
		Stack:     stack,
		CreatedAt: gtime.Now(),
	})
}

func New() service.IErrorLog {
	return &sErrorLog{}
}

// ReportError 写入一条错误日志，写入链路触发保留期清理
func (s *sErrorLog) ReportError(ctx context.Context, entry *entity.ErrorLogs) error {
	entry.Message = truncateRunes(entry.Message, maxMessageLength)
	entry.Stack = truncateRunes(entry.Stack, maxStackLength)
	entry.Context = normalizeContext(entry.Context)
	entry.CreatedAt = gtime.Now()

	if _, err := dao.ErrorLogs.Ctx(ctx).Data(entry).Insert(); err != nil {
		return err
	}

	s.triggerRetentionCleanup()
	return nil
}

// RecordBackendError 记录后端自捕获错误，写入失败仅记录日志，不向调用方返回错误
func (s *sErrorLog) RecordBackendError(ctx context.Context, entry *entity.ErrorLogs) {
	if err := s.ReportError(ctx, entry); err != nil {
		g.Log().Errorf(context.Background(), "后端错误日志写入失败: %v", err)
	}
}

// GetPaginatedErrorLogs 分页获取错误日志，支持来源、级别、关键字与时间范围过滤，附带用户显示名
func (s *sErrorLog) GetPaginatedErrorLogs(ctx context.Context, page, pageSize int, searchParams *model.ErrorLogSearchParams) (*model.PaginatedErrorLogsResult, error) {
	db := dao.ErrorLogs.Ctx(ctx).
		LeftJoin(dao.Users.Table()+" "+errorLogUserAlias, errorLogUserAlias+"."+dao.Users.Columns().UserId+" = "+dao.ErrorLogs.Table()+"."+dao.ErrorLogs.Columns().UserId)

	if searchParams != nil {
		if searchParams.Source != "" {
			db = db.Where(dao.ErrorLogs.Table()+"."+dao.ErrorLogs.Columns().Source, searchParams.Source)
		}
		if searchParams.Level != "" {
			db = db.Where(dao.ErrorLogs.Table()+"."+dao.ErrorLogs.Columns().Level, searchParams.Level)
		}
		if searchParams.Keyword != "" {
			db = db.WhereLike(dao.ErrorLogs.Table()+"."+dao.ErrorLogs.Columns().Message, "%"+searchParams.Keyword+"%")
		}
		if searchParams.StartTime != "" {
			db = db.WhereGTE(dao.ErrorLogs.Table()+"."+dao.ErrorLogs.Columns().CreatedAt, searchParams.StartTime)
		}
		if searchParams.EndTime != "" {
			db = db.WhereLTE(dao.ErrorLogs.Table()+"."+dao.ErrorLogs.Columns().CreatedAt, searchParams.EndTime)
		}
	}

	total, err := db.Count()
	if err != nil {
		return nil, err
	}

	logs := make([]model.ErrorLogWithUser, 0)
	offset := (page - 1) * pageSize
	err = db.Fields(
		dao.ErrorLogs.Table()+".*",
		errorLogUserAlias+"."+dao.Users.Columns().Nickname+" as user_name",
	).Order(dao.ErrorLogs.Table() + "." + dao.ErrorLogs.Columns().CreatedAt + " DESC").Limit(pageSize).Offset(offset).Scan(&logs)
	if err != nil {
		return nil, err
	}

	return &model.PaginatedErrorLogsResult{
		Total: total,
		Data:  logs,
	}, nil
}

// GetErrorLogById 获取单条错误日志详情，附带用户显示名
func (s *sErrorLog) GetErrorLogById(ctx context.Context, id int) (*model.ErrorLogWithUser, error) {
	var log model.ErrorLogWithUser
	err := dao.ErrorLogs.Ctx(ctx).
		LeftJoin(dao.Users.Table()+" "+errorLogUserAlias, errorLogUserAlias+"."+dao.Users.Columns().UserId+" = "+dao.ErrorLogs.Table()+"."+dao.ErrorLogs.Columns().UserId).
		Fields(
			dao.ErrorLogs.Table()+".*",
			errorLogUserAlias+"."+dao.Users.Columns().Nickname+" as user_name",
		).
		Where(dao.ErrorLogs.Table()+"."+dao.ErrorLogs.Columns().Id, id).
		Scan(&log)
	if err != nil {
		return nil, err
	}
	if log.Id == 0 {
		return nil, codes.ErrorLogNotFound
	}
	return &log, nil
}

// triggerRetentionCleanup 触发保留期清理，每日最多一次，异步执行
func (s *sErrorLog) triggerRetentionCleanup() {
	cleanupMu.Lock()
	if !lastCleanupTime.IsZero() && time.Since(lastCleanupTime) < cleanupInterval {
		cleanupMu.Unlock()
		return
	}
	lastCleanupTime = time.Now()
	cleanupMu.Unlock()

	utility.GoSafe(func() {
		cutoff := time.Now().AddDate(0, 0, -retentionDays)
		if _, err := dao.ErrorLogs.Ctx(context.Background()).
			WhereLT(dao.ErrorLogs.Columns().CreatedAt, cutoff).
			Delete(); err != nil {
			g.Log().Errorf(context.Background(), "error_logs 过期清理失败: %v", err)
		}
	})
}

func truncateRunes(s string, max int) string {
	r := []rune(s)
	if len(r) <= max {
		return s
	}
	return string(r[:max])
}

func normalizeContext(raw string) string {
	if raw == "" {
		return ""
	}
	if json.Valid([]byte(raw)) {
		return raw
	}
	return ""
}
