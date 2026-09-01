// Package maintenance 实现维护任务相关的业务逻辑处理。
//
// @package maintenance
// @file internal/logic/maintenance/maintenance.go
// @description 实现维护任务的生命周期管理，支持复杂的目标关联（服务器/项目）及状态异步流转。
package maintenance

import (
	"context"
	v1 "opsboard-backend/api/maintenance/v1"
	"opsboard-backend/internal/codes"
	"opsboard-backend/internal/dao"
	"opsboard-backend/internal/model"
	"opsboard-backend/internal/model/do"
	"opsboard-backend/internal/model/entity"
	"opsboard-backend/internal/service"
	"opsboard-backend/utility"

	"github.com/gogf/gf/v2/database/gdb"
	"github.com/gogf/gf/v2/frame/g"
	"github.com/gogf/gf/v2/os/gtime"
)

type sMaintenance struct{}

func init() {
	service.RegisterMaintenance(New())
}

func New() service.IMaintenance {
	return &sMaintenance{}
}

func (s *sMaintenance) GetPaginatedMaintenanceTasks(ctx context.Context, page, pageSize int, params model.MaintenanceSearchParams) (*model.PaginatedMaintenanceTasksResult, error) {
	var tasks []entity.MaintenanceWithDetails
	var total int

	m := dao.Maintenance.Ctx(ctx)

	if params.ID != "" {
		m = m.Where(dao.Maintenance.Table()+"."+dao.Maintenance.Columns().TaskId, params.ID)
	}
	if params.Type != "" {
		m = m.Where(dao.Maintenance.Table()+"."+dao.Maintenance.Columns().TaskType, params.Type)
	}
	if params.Status != "" {
		m = m.Where(dao.Maintenance.Table()+"."+dao.Maintenance.Columns().Status, params.Status)
	}
	if params.StartTime != "" {
		m = m.Where("DATE("+dao.Maintenance.Table()+"."+dao.Maintenance.Columns().CreatedAt+") >= ?", params.StartTime)
	}
	if params.EndTime != "" {
		m = m.Where("DATE("+dao.Maintenance.Table()+"."+dao.Maintenance.Columns().CreatedAt+") <= ?", params.EndTime)
	}

	if params.Target != "" {
		m = m.Where(dao.Maintenance.Columns().TaskId+" IN (SELECT "+dao.MaintenanceTargets.Columns().TaskId+" FROM "+dao.MaintenanceTargets.Table()+" mt WHERE mt."+dao.MaintenanceTargets.Columns().TargetName+" LIKE ?)", "%"+params.Target+"%")
	}

	count, err := m.Count()
	if err != nil {
		return nil, err
	}
	total = count

	/**
	 * @file maintenance.go
	 * @description 实现维护任务的生命周期管理，支持复杂的目标关联（服务器/项目）及状态异步流转。
	 * @modification
	 * - [Refactor]: 在查询维护任务关联地区时，将关联键由 RegionId 迁移至 RegionCode。
	 */

	err = m.
		Fields(dao.Maintenance.Table()+".*,"+
			"(SELECT GROUP_CONCAT(DISTINCT r."+dao.Regions.Columns().RegionName+" SEPARATOR ', ') "+
			" FROM "+dao.MaintenanceTargets.Table()+" mt "+
			" LEFT JOIN "+dao.Servers.Table()+" s ON mt."+dao.MaintenanceTargets.Columns().TargetType+" = 'SERVER' AND TRIM(mt."+dao.MaintenanceTargets.Columns().TargetId+") = CAST(s."+dao.Servers.Columns().ServerId+" AS CHAR(50)) "+
			" LEFT JOIN "+dao.Projects.Table()+" p ON mt."+dao.MaintenanceTargets.Columns().TargetType+" = 'PROJECT' AND TRIM(mt."+dao.MaintenanceTargets.Columns().TargetId+") = CAST(p."+dao.Projects.Columns().ProjectId+" AS CHAR(50)) "+
			" LEFT JOIN "+dao.Customers.Table()+" c ON (mt."+dao.MaintenanceTargets.Columns().TargetType+" = 'CUSTOMER' AND TRIM(mt."+dao.MaintenanceTargets.Columns().TargetId+") = CAST(c."+dao.Customers.Columns().CustomerId+" AS CHAR(50))) "+
			" OR (mt."+dao.MaintenanceTargets.Columns().TargetType+" = 'SERVER' AND s."+dao.Servers.Columns().CustomerId+" = c."+dao.Customers.Columns().CustomerId+") "+
			" OR (mt."+dao.MaintenanceTargets.Columns().TargetType+" = 'PROJECT' AND p."+dao.Projects.Columns().CustomerId+" = c."+dao.Customers.Columns().CustomerId+") "+
			" LEFT JOIN "+dao.Regions.Table()+" r ON c."+dao.Customers.Columns().RegionCode+" = r."+dao.Regions.Columns().RegionCode+
			" WHERE mt."+dao.MaintenanceTargets.Columns().TaskId+" = "+dao.Maintenance.Table()+"."+dao.Maintenance.Columns().TaskId+") as region_name,"+
			"(SELECT GROUP_CONCAT(DISTINCT c."+dao.Customers.Columns().CustomerName+" SEPARATOR ', ') "+
			" FROM "+dao.MaintenanceTargets.Table()+" mt "+
			" LEFT JOIN "+dao.Servers.Table()+" s ON mt."+dao.MaintenanceTargets.Columns().TargetType+" = 'SERVER' AND TRIM(mt."+dao.MaintenanceTargets.Columns().TargetId+") = CAST(s."+dao.Servers.Columns().ServerId+" AS CHAR(50)) "+
			" LEFT JOIN "+dao.Projects.Table()+" p ON mt."+dao.MaintenanceTargets.Columns().TargetType+" = 'PROJECT' AND TRIM(mt."+dao.MaintenanceTargets.Columns().TargetId+") = CAST(p."+dao.Projects.Columns().ProjectId+" AS CHAR(50)) "+
			" LEFT JOIN "+dao.Customers.Table()+" c ON (mt."+dao.MaintenanceTargets.Columns().TargetType+" = 'CUSTOMER' AND TRIM(mt."+dao.MaintenanceTargets.Columns().TargetId+") = CAST(c."+dao.Customers.Columns().CustomerId+" AS CHAR(50))) "+
			" OR (mt."+dao.MaintenanceTargets.Columns().TargetType+" = 'SERVER' AND s."+dao.Servers.Columns().CustomerId+" = c."+dao.Customers.Columns().CustomerId+") "+
			" OR (mt."+dao.MaintenanceTargets.Columns().TargetType+" = 'PROJECT' AND p."+dao.Projects.Columns().CustomerId+" = c."+dao.Customers.Columns().CustomerId+") "+
			" WHERE mt."+dao.MaintenanceTargets.Columns().TaskId+" = "+dao.Maintenance.Table()+"."+dao.Maintenance.Columns().TaskId+") as customer_name,"+
			"(SELECT GROUP_CONCAT(DISTINCT mt."+dao.MaintenanceTargets.Columns().TargetName+" SEPARATOR ', ') "+
			" FROM "+dao.MaintenanceTargets.Table()+" mt "+
			" WHERE mt."+dao.MaintenanceTargets.Columns().TaskId+" = "+dao.Maintenance.Table()+"."+dao.Maintenance.Columns().TaskId+") as target_names,"+
			"u_pub."+dao.Users.Columns().Nickname+" as publisher_name, u_op."+dao.Users.Columns().Nickname+" as operator_name,"+
			"sc_type.code_label as task_type_name, sc_status.code_label as status_name").
		LeftJoin(dao.Users.Table()+" u_pub", dao.Maintenance.Table()+"."+dao.Maintenance.Columns().PublisherId+" = u_pub."+dao.Users.Columns().UserId).
		LeftJoin(dao.Users.Table()+" u_op", dao.Maintenance.Table()+"."+dao.Maintenance.Columns().OperatorId+" = u_op."+dao.Users.Columns().UserId).
		LeftJoin(dao.SysCode.Table()+" sc_type", "sc_type.code_type = 'maintenance_type' AND sc_type.code_value = "+dao.Maintenance.Table()+"."+dao.Maintenance.Columns().TaskType).
		LeftJoin(dao.SysCode.Table()+" sc_status", "sc_status.code_type = 'task_status' AND sc_status.code_value = "+dao.Maintenance.Table()+"."+dao.Maintenance.Columns().Status).
		Page(page, pageSize).
		Order(dao.Maintenance.Table() + "." + dao.Maintenance.Columns().CreatedAt + " DESC").
		Scan(&tasks)

	if err != nil {
		return nil, err
	}

	if tasks == nil {
		tasks = make([]entity.MaintenanceWithDetails, 0)
	}

	return &model.PaginatedMaintenanceTasksResult{
		Total: total,
		Data:  tasks,
	}, nil
}

func (s *sMaintenance) GetMaintenanceTaskByID(ctx context.Context, id string) (*entity.MaintenanceWithDetails, error) {
	var task entity.MaintenanceWithDetails
	err := dao.Maintenance.Ctx(ctx).
		Fields(dao.Maintenance.Table()+".*,"+
			"(SELECT GROUP_CONCAT(DISTINCT r."+dao.Regions.Columns().RegionName+" SEPARATOR ', ') "+
			" FROM "+dao.MaintenanceTargets.Table()+" mt "+
			" LEFT JOIN "+dao.Servers.Table()+" s ON mt."+dao.MaintenanceTargets.Columns().TargetType+" = 'SERVER' AND TRIM(mt."+dao.MaintenanceTargets.Columns().TargetId+") = CAST(s."+dao.Servers.Columns().ServerId+" AS CHAR(50)) "+
			" LEFT JOIN "+dao.Projects.Table()+" p ON mt."+dao.MaintenanceTargets.Columns().TargetType+" = 'PROJECT' AND TRIM(mt."+dao.MaintenanceTargets.Columns().TargetId+") = CAST(p."+dao.Projects.Columns().ProjectId+" AS CHAR(50)) "+
			" LEFT JOIN "+dao.Customers.Table()+" c ON (mt."+dao.MaintenanceTargets.Columns().TargetType+" = 'CUSTOMER' AND TRIM(mt."+dao.MaintenanceTargets.Columns().TargetId+") = CAST(c."+dao.Customers.Columns().CustomerId+" AS CHAR(50))) "+
			" OR (mt."+dao.MaintenanceTargets.Columns().TargetType+" = 'SERVER' AND s."+dao.Servers.Columns().CustomerId+" = c."+dao.Customers.Columns().CustomerId+") "+
			" OR (mt."+dao.MaintenanceTargets.Columns().TargetType+" = 'PROJECT' AND p."+dao.Projects.Columns().CustomerId+" = c."+dao.Customers.Columns().CustomerId+") "+
			" LEFT JOIN "+dao.Regions.Table()+" r ON c."+dao.Customers.Columns().RegionCode+" = r."+dao.Regions.Columns().RegionCode+
			" WHERE mt."+dao.MaintenanceTargets.Columns().TaskId+" = "+dao.Maintenance.Table()+"."+dao.Maintenance.Columns().TaskId+") as region_name,"+
			"(SELECT GROUP_CONCAT(DISTINCT c."+dao.Customers.Columns().CustomerName+" SEPARATOR ', ') "+
			" FROM "+dao.MaintenanceTargets.Table()+" mt "+
			" LEFT JOIN "+dao.Servers.Table()+" s ON mt."+dao.MaintenanceTargets.Columns().TargetType+" = 'SERVER' AND TRIM(mt."+dao.MaintenanceTargets.Columns().TargetId+") = CAST(s."+dao.Servers.Columns().ServerId+" AS CHAR(50)) "+
			" LEFT JOIN "+dao.Projects.Table()+" p ON mt."+dao.MaintenanceTargets.Columns().TargetType+" = 'PROJECT' AND TRIM(mt."+dao.MaintenanceTargets.Columns().TargetId+") = CAST(p."+dao.Projects.Columns().ProjectId+" AS CHAR(50)) "+
			" LEFT JOIN "+dao.Customers.Table()+" c ON (mt."+dao.MaintenanceTargets.Columns().TargetType+" = 'CUSTOMER' AND TRIM(mt."+dao.MaintenanceTargets.Columns().TargetId+") = CAST(c."+dao.Customers.Columns().CustomerId+" AS CHAR(50))) "+
			" OR (mt."+dao.MaintenanceTargets.Columns().TargetType+" = 'SERVER' AND s."+dao.Servers.Columns().CustomerId+" = c."+dao.Customers.Columns().CustomerId+") "+
			" OR (mt."+dao.MaintenanceTargets.Columns().TargetType+" = 'PROJECT' AND p."+dao.Projects.Columns().CustomerId+" = c."+dao.Customers.Columns().CustomerId+") "+
			" WHERE mt."+dao.MaintenanceTargets.Columns().TaskId+" = "+dao.Maintenance.Table()+"."+dao.Maintenance.Columns().TaskId+") as customer_name,"+
			"(SELECT GROUP_CONCAT(DISTINCT mt."+dao.MaintenanceTargets.Columns().TargetName+" SEPARATOR ', ') "+
			" FROM "+dao.MaintenanceTargets.Table()+" mt "+
			" WHERE mt."+dao.MaintenanceTargets.Columns().TaskId+" = "+dao.Maintenance.Table()+"."+dao.Maintenance.Columns().TaskId+") as target_names,"+
			"u_pub."+dao.Users.Columns().Nickname+" as publisher_name, u_op."+dao.Users.Columns().Nickname+" as operator_name,"+
			"sc_type.code_label as task_type_name, sc_status.code_label as status_name").
		LeftJoin(dao.Users.Table()+" u_pub", dao.Maintenance.Table()+"."+dao.Maintenance.Columns().PublisherId+" = u_pub."+dao.Users.Columns().UserId).
		LeftJoin(dao.Users.Table()+" u_op", dao.Maintenance.Table()+"."+dao.Maintenance.Columns().OperatorId+" = u_op."+dao.Users.Columns().UserId).
		LeftJoin(dao.SysCode.Table()+" sc_type", "sc_type.code_type = 'maintenance_type' AND sc_type.code_value = "+dao.Maintenance.Table()+"."+dao.Maintenance.Columns().TaskType).
		LeftJoin(dao.SysCode.Table()+" sc_status", "sc_status.code_type = 'task_status' AND sc_status.code_value = "+dao.Maintenance.Table()+"."+dao.Maintenance.Columns().Status).
		Where(dao.Maintenance.Columns().TaskId, id).
		Scan(&task)

	if err != nil {
		return nil, err
	}

	if task.TaskId == 0 {
		return nil, codes.NotFound
	}

	// [New]: 查询并填充 Targets
	var targets []entity.MaintenanceTargetWithDetails
	err = dao.MaintenanceTargets.Ctx(ctx).
		Fields("mt.id, mt.task_id, mt.target_id, mt.target_type, COALESCE(NULLIF(TRIM(mt.target_name), ''), s.server_name, p.project_name, c.customer_name) as target_name, s.ip_address as target_ip").
		As("mt").
		LeftJoin(dao.Servers.Table()+" s", "TRIM(mt.target_id) = CAST(s.server_id AS CHAR(50)) AND mt.target_type = 'SERVER'").
		LeftJoin(dao.Projects.Table()+" p", "TRIM(mt.target_id) = CAST(p.project_id AS CHAR(50)) AND mt.target_type = 'PROJECT'").
		LeftJoin(dao.Customers.Table()+" c", "TRIM(mt.target_id) = CAST(c.customer_id AS CHAR(50)) AND mt.target_type = 'CUSTOMER'").
		Where("mt.task_id", id).
		Scan(&targets)
	if err != nil {
		return nil, err
	}

	task.Targets = targets

	// [Security]: 解密关联目标的 IP 地址 (支持密钥轮转)
	keys := []string{g.Cfg().MustGet(ctx, "security.customKey").String()}
	if oldKeys := g.Cfg().MustGet(ctx, "security.oldKeys").Strings(); len(oldKeys) > 0 {
		keys = append(keys, oldKeys...)
	}

	for i := range task.Targets {
		if task.Targets[i].TargetIP != "" {
			if decrypted, _, err := utility.AESDecryptWithKeys(task.Targets[i].TargetIP, keys); err == nil {
				task.Targets[i].TargetIP = decrypted
			}
		}
	}

	return &task, nil
}

func (s *sMaintenance) CreateMaintenanceTask(ctx context.Context, req *v1.CreateMaintenanceTaskReq) error {
	err := utility.CheckFields(
		func() error {
			if req.CreatedAt == nil {
				return codes.WithDetail(codes.InvalidParams, "发布时间不能为空")
			}
			return nil
		},
		func() error {
			hasProject := false
			hasServer := false
			for _, t := range req.Targets {
				switch t.TargetType {
				case "PROJECT":
					hasProject = true
				case "SERVER":
					hasServer = true
				}
			}

			switch req.TaskType {
			case "备份":
				if req.BackupStartDate == nil {
					return codes.WithDetail(codes.InvalidParams, "备份任务必须填写备份起始日期")
				}
				if req.BackupEndDate == nil {
					return codes.WithDetail(codes.InvalidParams, "备份任务必须填写备份截止日期")
				}
				if req.BackupPath == "" {
					return codes.WithDetail(codes.InvalidParams, "备份任务必须填写电子档案目录")
				}
				if !hasProject {
					return codes.WithDetail(codes.InvalidParams, "备份任务必须指定关联项目")
				}
			case "巡检":
				if !hasServer {
					return codes.WithDetail(codes.InvalidParams, "巡检任务必须指定关联服务器")
				}
			}
			return nil
		},
	)
	if err != nil {
		return err
	}

	return dao.Maintenance.Transaction(ctx, func(ctx context.Context, tx gdb.TX) error {
		var operatorId any
		if req.OperatorId != "" {
			operatorId = req.OperatorId
		}

		task := do.Maintenance{
			TaskName:        req.TaskName,
			TaskType:        req.TaskType,
			Status:          req.Status,
			BackupStartDate: req.BackupStartDate,
			BackupEndDate:   req.BackupEndDate,
			BackupPath:      req.BackupPath,
			TaskDetail:      utility.SanitizeHTML(req.TaskDetail),
			PublisherId:     req.PublisherId,
			OperatorId:      operatorId,
			CreatedAt:       req.CreatedAt,
		}
		lastInsertId, err := dao.Maintenance.Ctx(ctx).Data(task).InsertAndGetId()
		if err != nil {
			return err
		}

		if len(req.Targets) > 0 {
			for _, target := range req.Targets {
				_, err = dao.MaintenanceTargets.Ctx(ctx).Data(do.MaintenanceTargets{
					TaskId:     lastInsertId,
					TargetType: target.TargetType,
					TargetId:   target.TargetID,
					TargetName: target.TargetName,
				}).Insert()
				if err != nil {
					return err
				}
			}
		}
		return nil
	})
}

func (s *sMaintenance) UpdateMaintenanceTask(ctx context.Context, id string, req *v1.UpdateMaintenanceTaskReq) (int, error) {
	err := utility.CheckFields(
		func() error {
			if req.CreatedAt == nil {
				return codes.WithDetail(codes.InvalidParams, "发布时间不能为空")
			}
			return nil
		},
		func() error {
			hasProject := false
			hasServer := false
			for _, t := range req.Targets {
				switch t.TargetType {
				case "PROJECT":
					hasProject = true
				case "SERVER":
					hasServer = true
				}
			}

			switch req.TaskType {
			case "备份":
				if req.BackupStartDate == nil {
					return codes.WithDetail(codes.InvalidParams, "备份任务必须填写备份起始日期")
				}
				if req.BackupEndDate == nil {
					return codes.WithDetail(codes.InvalidParams, "备份任务必须填写备份截止日期")
				}
				if req.BackupPath == "" {
					return codes.WithDetail(codes.InvalidParams, "备份任务必须填写电子档案目录")
				}
				if !hasProject {
					return codes.WithDetail(codes.InvalidParams, "备份任务必须指定关联项目")
				}
			case "巡检":
				if !hasServer {
					return codes.WithDetail(codes.InvalidParams, "巡检任务必须指定关联服务器")
				}
			}
			return nil
		},
	)
	if err != nil {
		return 0, err
	}

	// 保存后的新版本号（version），前端需用它覆盖本地版本，否则下次保存会误报乐观锁冲突
	newVersion := utility.NextVersion(req.Version)

	txErr := dao.Maintenance.Transaction(ctx, func(ctx context.Context, tx gdb.TX) error {
		updates := do.Maintenance{
			TaskName:        req.TaskName,
			TaskType:        req.TaskType,
			Status:          req.Status,
			BackupStartDate: req.BackupStartDate,
			BackupEndDate:   req.BackupEndDate,
			BackupPath:      req.BackupPath,
			TaskDetail:      utility.SanitizeHTML(req.TaskDetail),
			UpdatedAt:       gtime.Now(),
		}
		if req.CreatedAt != nil {
			updates.CreatedAt = req.CreatedAt
		}
		if req.Version != nil {
			updates.Version = utility.NextVersion(req.Version)
		}

		query, locked := utility.ApplyVersionLock(
			dao.Maintenance.Ctx(ctx).Where(dao.Maintenance.Columns().TaskId, id),
			dao.Maintenance.Columns().Version, req.Version,
		)

		res, err := query.Data(updates).Update()
		if err != nil {
			return err
		}

		if err := utility.AssertVersionAffected(res, locked); err != nil {
			return err
		}

		_, err = dao.MaintenanceTargets.Ctx(ctx).Where(dao.MaintenanceTargets.Columns().TaskId, id).Delete()
		if err != nil {
			return err
		}

		if len(req.Targets) > 0 {
			for _, target := range req.Targets {
				_, err = dao.MaintenanceTargets.Ctx(ctx).Data(do.MaintenanceTargets{
					TaskId:     id,
					TargetType: target.TargetType,
					TargetId:   target.TargetID,
					TargetName: target.TargetName,
				}).Insert()
				if err != nil {
					return err
				}
			}
		}
		return nil
	})

	return newVersion, txErr
}

func (s *sMaintenance) DeleteMaintenanceTaskByID(ctx context.Context, id string) error {
	return dao.Maintenance.Transaction(ctx, func(ctx context.Context, tx gdb.TX) error {
		_, err := dao.Maintenance.Ctx(ctx).Where(dao.Maintenance.Columns().TaskId, id).Delete()
		return err
	})
}

func (s *sMaintenance) MarkTaskAsCompleted(ctx context.Context, id string) error {
	// 从 GoFrame 请求上下文中获取当前操作人的 ID。
	// 注意：必须使用 g.RequestFromCtx(ctx).GetCtxVar 而非标准 ctx.Value，
	// 因为 auth 中间件使用 r.SetCtxVar 注入，两者的 key 类型不同，直接 ctx.Value 读不到值。
	operatorId := g.RequestFromCtx(ctx).GetCtxVar("user_id").String()

	_, err := dao.Maintenance.Ctx(ctx).Where(dao.Maintenance.Columns().TaskId, id).Data(g.Map{
		"status":          "完成",
		"completion_time": gtime.Now(),
		"operator_id":     operatorId,
		// 状态翻转也递增版本号，保证并发编辑该记录的乐观锁能感知到变化
		utility.VersionColumn: gdb.Raw("version + 1"),
	}).Update()
	return err
}

func (s *sMaintenance) MarkTaskAsPending(ctx context.Context, id string) error {
	// 退回挂起时清除操作人和完成时间
	_, err := dao.Maintenance.Ctx(ctx).Where(dao.Maintenance.Columns().TaskId, id).Data(g.Map{
		"status":          "挂起",
		"completion_time": nil,
		"operator_id":     nil,
		// 状态翻转也递增版本号，保证并发编辑该记录的乐观锁能感知到变化
		utility.VersionColumn: gdb.Raw("version + 1"),
	}).Update()
	return err
}
