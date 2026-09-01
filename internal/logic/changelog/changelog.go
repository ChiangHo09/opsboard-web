// @file internal/logic/changelog/changelog.go
// @description 变更日志服务逻辑实现。
// @modification
//   - [Refactor]: 修改 New 函数返回类型为 service.IChangelog 接口，消除导出函数返回未导出类型的警告。

package changelog

import (
	"context"
	"opsboard-backend/internal/codes"
	"opsboard-backend/internal/dao"
	"opsboard-backend/internal/model"
	"opsboard-backend/internal/model/entity"
	"opsboard-backend/internal/service"
	"opsboard-backend/utility"

	"github.com/gogf/gf/v2/database/gdb"
	"github.com/gogf/gf/v2/frame/g"
	"github.com/gogf/gf/v2/os/gtime"
)

type sChangelog struct{}

func init() {
	service.RegisterChangelog(New())
}

func New() service.IChangelog {
	return &sChangelog{}
}

func (s *sChangelog) GetPaginatedChangelogs(ctx context.Context, page, pageSize int, searchParams *model.ChangelogSearchParams) (*model.PaginatedChangelogsResult, error) {
	var changelogs []entity.ChangelogWithDetails
	var total int

	modelDao := dao.Changelogs.Ctx(ctx)

	if searchParams != nil {
		if searchParams.ID != "" {
			modelDao = modelDao.Where(dao.Changelogs.Table()+"."+dao.Changelogs.Columns().LogId, searchParams.ID)
		}
		if searchParams.CustomerName != "" {
			modelDao = modelDao.LeftJoin(dao.Customers.Table()+" c", dao.Changelogs.Table()+"."+dao.Changelogs.Columns().CustomerId+" = c."+dao.Customers.Columns().CustomerId).
				WhereLike("c."+dao.Customers.Columns().CustomerName, "%"+searchParams.CustomerName+"%")
		}
		if searchParams.UpdateType != "" {
			modelDao = modelDao.WhereLike(dao.Changelogs.Table()+"."+dao.Changelogs.Columns().UpdateType, "%"+searchParams.UpdateType+"%")
		}
		if searchParams.Status != "" {
			modelDao = modelDao.Where(dao.Changelogs.Table()+"."+dao.Changelogs.Columns().Status, searchParams.Status)
		}
		if searchParams.StartTime != "" {
			modelDao = modelDao.WhereGTE(dao.Changelogs.Table()+"."+dao.Changelogs.Columns().UpdateTime, searchParams.StartTime)
		}
		if searchParams.EndTime != "" {
			modelDao = modelDao.WhereLTE(dao.Changelogs.Table()+"."+dao.Changelogs.Columns().UpdateTime, searchParams.EndTime+" 23:59:59")
		}
		if searchParams.UpdateContent != "" {
			modelDao = modelDao.WhereLike(dao.Changelogs.Table()+"."+dao.Changelogs.Columns().UpdateContent, "%"+searchParams.UpdateContent+"%")
		}
	}

	count, err := modelDao.Count()
	if err != nil {
		return nil, err
	}
	total = count

	// Ensure customer join is present if not already added by searchParams
	if searchParams == nil || searchParams.CustomerName == "" {
		modelDao = modelDao.LeftJoin(dao.Customers.Table()+" c", dao.Changelogs.Table()+"."+dao.Changelogs.Columns().CustomerId+" = c."+dao.Customers.Columns().CustomerId)
	}
	// Always join projects table to get project name
	modelDao = modelDao.LeftJoin(dao.Projects.Table()+" p", dao.Changelogs.Table()+"."+dao.Changelogs.Columns().ProjectId+" = p."+dao.Projects.Columns().ProjectId)

	// 关联 users 表获取发布人和操作人名称，关联 sys_code 表获取更新类型的中文标签
	modelDao = modelDao.LeftJoin(dao.Users.Table()+" u_pub", dao.Changelogs.Table()+"."+dao.Changelogs.Columns().PublisherId+" = u_pub."+dao.Users.Columns().UserId).
		LeftJoin(dao.Users.Table()+" u_op", dao.Changelogs.Table()+"."+dao.Changelogs.Columns().OperatorId+" = u_op."+dao.Users.Columns().UserId).
		LeftJoin(dao.SysCode.Table()+" sc_type", "sc_type.code_type = 'changelog_type' AND sc_type.code_value = "+dao.Changelogs.Table()+"."+dao.Changelogs.Columns().UpdateType).
		LeftJoin(dao.SysCode.Table()+" sc_status", "sc_status.code_type = 'task_status' AND sc_status.code_value = "+dao.Changelogs.Table()+"."+dao.Changelogs.Columns().Status)

	err = modelDao.Fields(
		dao.Changelogs.Table()+".*",
		"c."+dao.Customers.Columns().CustomerName,
		"p."+dao.Projects.Columns().ProjectName,
		"u_pub."+dao.Users.Columns().Nickname+" as publisher_name",
		"u_op."+dao.Users.Columns().Nickname+" as operator_name",
		"sc_type.code_label as update_type_name",
		"sc_status.code_label as status_name",
	).Page(page, pageSize).
		Order(dao.Changelogs.Table() + "." + dao.Changelogs.Columns().UpdateTime + " DESC").
		Scan(&changelogs)

	if err != nil {
		return nil, err
	}

	if changelogs == nil {
		changelogs = make([]entity.ChangelogWithDetails, 0)
	}

	return &model.PaginatedChangelogsResult{
		Total: total,
		Data:  changelogs,
	}, nil
}

func (s *sChangelog) GetChangelogByID(ctx context.Context, id string) (*entity.ChangelogWithDetails, error) {
	var changelog entity.ChangelogWithDetails
	err := dao.Changelogs.Ctx(ctx).
		LeftJoin(dao.Customers.Table()+" c", dao.Changelogs.Table()+"."+dao.Changelogs.Columns().CustomerId+" = c."+dao.Customers.Columns().CustomerId).
		LeftJoin(dao.Projects.Table()+" p", dao.Changelogs.Table()+"."+dao.Changelogs.Columns().ProjectId+" = p."+dao.Projects.Columns().ProjectId).
		LeftJoin(dao.Users.Table()+" u_pub", dao.Changelogs.Table()+"."+dao.Changelogs.Columns().PublisherId+" = u_pub."+dao.Users.Columns().UserId).
		LeftJoin(dao.Users.Table()+" u_op", dao.Changelogs.Table()+"."+dao.Changelogs.Columns().OperatorId+" = u_op."+dao.Users.Columns().UserId).
		LeftJoin(dao.SysCode.Table()+" sc_type", "sc_type.code_type = 'changelog_type' AND sc_type.code_value = "+dao.Changelogs.Table()+"."+dao.Changelogs.Columns().UpdateType).
		LeftJoin(dao.SysCode.Table()+" sc_status", "sc_status.code_type = 'task_status' AND sc_status.code_value = "+dao.Changelogs.Table()+"."+dao.Changelogs.Columns().Status).
		Fields(
			dao.Changelogs.Table()+".*",
			"c."+dao.Customers.Columns().CustomerName,
			"p."+dao.Projects.Columns().ProjectName,
			"u_pub."+dao.Users.Columns().Nickname+" as publisher_name",
			"u_op."+dao.Users.Columns().Nickname+" as operator_name",
			"sc_type.code_label as update_type_name",
			"sc_status.code_label as status_name",
		).
		Where(dao.Changelogs.Table()+"."+dao.Changelogs.Columns().LogId, id).
		Scan(&changelog)
	if err != nil {
		return nil, err
	}
	if changelog.LogId == 0 {
		return nil, codes.ChangelogNotFound
	}
	return &changelog, nil
}

func (s *sChangelog) CreateChangelog(ctx context.Context, changelog *entity.Changelogs) error {
	changelog.UpdateContent = utility.SanitizeHTML(changelog.UpdateContent)
	// OmitEmpty: 跳过零值字段（如 projectId=0），避免违反外键约束
	return dao.Changelogs.Transaction(ctx, func(ctx context.Context, tx gdb.TX) error {
		_, err := dao.Changelogs.Ctx(ctx).OmitEmpty().Data(changelog).Insert()
		return err
	})
}

func (s *sChangelog) UpdateChangelog(ctx context.Context, id string, updates map[string]interface{}, clientVersion *int) (int, error) {
	newVersion := utility.NextVersion(clientVersion)
	if newVersion > 0 {
		updates[utility.VersionColumn] = newVersion
	}
	if content, ok := updates["update_content"].(string); ok {
		updates["update_content"] = utility.SanitizeHTML(content)
	}

	var result int
	err := dao.Changelogs.Transaction(ctx, func(ctx context.Context, tx gdb.TX) error {
		query, locked := utility.ApplyVersionLock(
			dao.Changelogs.Ctx(ctx).Where(dao.Changelogs.Columns().LogId, id),
			dao.Changelogs.Columns().Version, clientVersion,
		)

		res, err := query.Data(updates).Update()
		if err != nil {
			return err
		}

		if err := utility.AssertVersionAffected(res, locked); err != nil {
			return err
		}
		result = newVersion
		return nil
	})
	return result, err
}

func (s *sChangelog) DeleteChangelogByID(ctx context.Context, id string) error {
	return dao.Changelogs.Transaction(ctx, func(ctx context.Context, tx gdb.TX) error {
		_, err := dao.Changelogs.Ctx(ctx).Where(dao.Changelogs.Columns().LogId, id).Delete()
		return err
	})
}

func (s *sChangelog) MarkChangelogAsCompleted(ctx context.Context, id string) error {
	// 从 GoFrame 请求上下文中获取当前操作人的 ID。
	// 注意：必须使用 g.RequestFromCtx(ctx).GetCtxVar 而非标准 ctx.Value，
	// 因为 auth 中间件使用 r.SetCtxVar 注入，两者的 key 类型不同，直接 ctx.Value 读不到值。
	operatorId := g.RequestFromCtx(ctx).GetCtxVar("user_id").String()

	_, err := dao.Changelogs.Ctx(ctx).Where(dao.Changelogs.Columns().LogId, id).Data(g.Map{
		"status":          "完成",
		"completion_time": gtime.Now(),
		"operator_id":     operatorId,
		// 状态翻转也递增版本号，保证并发编辑该记录的乐观锁能感知到变化
		utility.VersionColumn: gdb.Raw("version + 1"),
	}).Update()
	return err
}

func (s *sChangelog) MarkChangelogAsPending(ctx context.Context, id string) error {
	// 挂起时重置操作人
	_, err := dao.Changelogs.Ctx(ctx).Where(dao.Changelogs.Columns().LogId, id).Data(g.Map{
		"status":          "挂起",
		"completion_time": nil,
		"operator_id":     nil,
		// 状态翻转也递增版本号，保证并发编辑该记录的乐观锁能感知到变化
		utility.VersionColumn: gdb.Raw("version + 1"),
	}).Update()
	return err
}
