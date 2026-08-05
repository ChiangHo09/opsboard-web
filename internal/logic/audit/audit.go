// @file internal/logic/audit/audit.go
// @description 审计日志服务逻辑实现。
// @modification
//   - [Refactor]: 修改 New 函数返回类型为 service.IAudit 接口，消除导出函数返回未导出类型的警告。

package audit

import (
	"context"
	"encoding/json"
	"opsboard-backend/internal/dao"
	"opsboard-backend/internal/model"
	"opsboard-backend/internal/model/do"
	"opsboard-backend/internal/model/entity"
	"opsboard-backend/internal/service"

	"github.com/gogf/gf/v2/errors/gerror"
	"github.com/gogf/gf/v2/frame/g"
	"github.com/gogf/gf/v2/os/gtime"
)

type sAudit struct{}

func init() {
	service.RegisterAudit(New())
}

func New() service.IAudit {
	return &sAudit{}
}

// CreateLog 创建一条新的审计日志记录。
// 它在一个新的 goroutine 中运行，以避免阻塞调用者。
// ctx 用于链路追踪，但内部使用独立 context 避免请求 ctx 取消后写入失败。
func (s *sAudit) CreateLog(ctx context.Context, userID, action string, details model.LogDetails) {
	go func() {
		defer func() {
			if r := recover(); r != nil {
				g.Log().Errorf(context.Background(), "审计日志写入 panic: %v", r)
			}
		}()

		detailsJSON, err := json.Marshal(details)
		if err != nil {
			g.Log().Errorf(context.Background(), "错误: 无法将日志详情序列化为 JSON: %v", err)
			return
		}

		logEntry := do.AuditLogs{
			UserId:    userID,
			Action:    action,
			Details:   string(detailsJSON),
			CreatedAt: gtime.Now(),
		}

		// 使用独立 context，避免原请求 ctx 被取消后导致日志写入失败
		_, err = dao.AuditLogs.Ctx(context.Background()).Data(logEntry).Insert()
		if err != nil {
			g.Log().Errorf(context.Background(), "错误: 无法插入审计日志: %v", err)
		}
	}()
}

// GetPaginatedAuditLogs 分页获取操作日志，包含用户信息
func (s *sAudit) GetPaginatedAuditLogs(ctx context.Context, page, pageSize int, userId string, action string) (*model.PaginatedAuditLogsResult, error) {
	var logs []model.AuditLogWithUser
	var total int

	m := dao.AuditLogs.Ctx(ctx)

	if userId != "" {
		m = m.Where(dao.AuditLogs.Columns().UserId, userId)
	}
	if action != "" {
		m = m.WhereLike(dao.AuditLogs.Columns().Action, "%"+action+"%")
	}

	// 计算总数
	count, err := m.Count()
	if err != nil {
		return nil, err
	}
	total = count

	// 分页查询日志
	var auditLogs []entity.AuditLogs
	err = m.Page(page, pageSize).Order(dao.AuditLogs.Columns().CreatedAt + " DESC").Scan(&auditLogs)
	if err != nil {
		return nil, err
	}

	if len(auditLogs) > 0 {
		// [Perf Fix]: 批量查询用户，避免 N+1 查询
		userIds := make([]interface{}, 0, len(auditLogs))
		for _, log := range auditLogs {
			userIds = append(userIds, log.UserId)
		}

		var users []entity.Users
		if err := dao.Users.Ctx(ctx).WhereIn(dao.Users.Columns().UserId, userIds).Scan(&users); err != nil {
			g.Log().Warningf(ctx, "批量获取审计日志相关用户信息失败: %v", err)
		}
		userMap := make(map[string]*entity.Users, len(users))
		for i := range users {
			userMap[users[i].UserId] = &users[i]
		}

		for _, log := range auditLogs {
			user := userMap[log.UserId] // 若不存在则为 nil，保持原有语义
			logs = append(logs, model.AuditLogWithUser{
				AuditLogs: log,
				User:      user,
			})
		}
	}

	if logs == nil {
		logs = make([]model.AuditLogWithUser, 0)
	}

	return &model.PaginatedAuditLogsResult{
		Total: total,
		Data:  logs,
	}, nil
}

// GetAuditLog 获取单条审计日志详情，包含用户信息
func (s *sAudit) GetAuditLog(ctx context.Context, id int) (*model.AuditLogWithUser, error) {
	var log entity.AuditLogs
	err := dao.AuditLogs.Ctx(ctx).Where(dao.AuditLogs.Columns().LogId, id).Scan(&log)
	if err != nil {
		return nil, err
	}
	if log.LogId == 0 {
		return nil, gerror.New("未找到相关审计日志")
	}

	var user *entity.Users
	err = dao.Users.Ctx(ctx).Where(dao.Users.Columns().UserId, log.UserId).Scan(&user)
	if err != nil {
		g.Log().Warningf(ctx, "无法获取用户信息: %s, err: %v", log.UserId, err)
	}

	return &model.AuditLogWithUser{
		AuditLogs: log,
		User:      user,
	}, nil
}
