// @file internal/logic/version_log/version_log.go
// @description 版本日志服务逻辑实现。
// @modification
//   - [Refactor]: 修改 New 函数返回类型为 service.IVersionLog 接口，消除导出函数返回未导出类型的警告。
//   - [Feature]: 实现 GetPaginatedVersionLogs，支持按版本号（模糊）和构建日期范围过滤。

package version_log

import (
	"context"
	"opsboard-backend/internal/dao"
	"opsboard-backend/internal/model"
	"opsboard-backend/internal/model/entity"
	"opsboard-backend/internal/service"
)

type sVersionLog struct{}

func init() {
	service.RegisterVersionLog(New())
}

func New() service.IVersionLog {
	return &sVersionLog{}
}

// GetPaginatedVersionLogs 分页获取版本变更日志，支持按版本号（模糊匹配）和构建日期范围过滤
func (s *sVersionLog) GetPaginatedVersionLogs(ctx context.Context, page, pageSize int, searchParams *model.VersionLogSearchParams) (*model.PaginatedVersionLogsResult, error) {
	db := dao.VersionLogs.Ctx(ctx)

	if searchParams != nil {
		// 按版本号模糊过滤
		if searchParams.Version != "" {
			db = db.WhereLike(dao.VersionLogs.Columns().Version, "%"+searchParams.Version+"%")
		}
		// 按构建日期起始过滤
		if searchParams.StartTime != "" {
			db = db.WhereGTE(dao.VersionLogs.Columns().BuildDate, searchParams.StartTime)
		}
		// 按构建日期截止过滤
		if searchParams.EndTime != "" {
			db = db.WhereLTE(dao.VersionLogs.Columns().BuildDate, searchParams.EndTime)
		}
		// 按日志内容模糊过滤
		if searchParams.LogContent != "" {
			db = db.WhereLike(dao.VersionLogs.Columns().LogContent, "%"+searchParams.LogContent+"%")
		}
	}

	total, err := db.Count()
	if err != nil {
		return nil, err
	}

	logs := make([]entity.VersionLogs, 0)
	offset := (page - 1) * pageSize
	err = db.Order(dao.VersionLogs.Columns().Id + " DESC").Limit(pageSize).Offset(offset).Scan(&logs)
	if err != nil {
		return nil, err
	}

	return &model.PaginatedVersionLogsResult{
		Total: total,
		Data:  logs,
	}, nil
}

// GetVersionLog 获取特定版本变更日志
func (s *sVersionLog) GetVersionLog(ctx context.Context, id int) (*entity.VersionLogs, error) {
	var log *entity.VersionLogs
	err := dao.VersionLogs.Ctx(ctx).Where(dao.VersionLogs.Columns().Id, id).Scan(&log)
	return log, err
}

// CreateVersionLog 创建版本变更日志
func (s *sVersionLog) CreateVersionLog(ctx context.Context, log *entity.VersionLogs) (int, error) {
	id, err := dao.VersionLogs.Ctx(ctx).Data(log).InsertAndGetId()
	return int(id), err
}

// UpdateVersionLog 更新版本变更日志
func (s *sVersionLog) UpdateVersionLog(ctx context.Context, log *entity.VersionLogs) error {
	_, err := dao.VersionLogs.Ctx(ctx).Data(log).Where(dao.VersionLogs.Columns().Id, log.Id).Update()
	return err
}

// DeleteVersionLog 删除版本变更日志
func (s *sVersionLog) DeleteVersionLog(ctx context.Context, id int) error {
	_, err := dao.VersionLogs.Ctx(ctx).Where(dao.VersionLogs.Columns().Id, id).Delete()
	return err
}
