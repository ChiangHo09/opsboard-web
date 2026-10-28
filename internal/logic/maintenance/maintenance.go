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
	"strings"
)

func containsStr(slice []string, s string) bool {
	for _, v := range slice {
		if v == s {
			return true
		}
	}
	return false
}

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
		m = m.Where(dao.Maintenance.Table()+"."+dao.Maintenance.Columns().CreatedAt+" >= ?", params.StartTime+" 00:00:00")
	}
	if params.EndTime != "" {
		m = m.Where(dao.Maintenance.Table()+"."+dao.Maintenance.Columns().CreatedAt+" <= ?", params.EndTime+" 23:59:59")
	}

	if params.Target != "" {
		// 目标对象匹配目标名称或目标关联的客户名称。
		// 备份任务强制关联项目，而项目名通常是通用平台名（如「天津市机关事业单位工资管理云平台」，不含区名），
		// 仅匹配目标名称会导致按客户/区名检索时漏掉全部备份任务。
		kw := "%" + params.Target + "%"
		targetWithCustomer := "SELECT mt." + dao.MaintenanceTargets.Columns().TaskId +
			" FROM " + dao.MaintenanceTargets.Table() + " mt" +
			" LEFT JOIN " + dao.Servers.Table() + " s ON mt." + dao.MaintenanceTargets.Columns().TargetType + " = 'SERVER' AND TRIM(mt." + dao.MaintenanceTargets.Columns().TargetId + ") = CAST(s." + dao.Servers.Columns().ServerId + " AS CHAR(50))" +
			" LEFT JOIN " + dao.Projects.Table() + " p ON mt." + dao.MaintenanceTargets.Columns().TargetType + " = 'PROJECT' AND TRIM(mt." + dao.MaintenanceTargets.Columns().TargetId + ") = CAST(p." + dao.Projects.Columns().ProjectId + " AS CHAR(50))" +
			" LEFT JOIN " + dao.Customers.Table() + " c ON (mt." + dao.MaintenanceTargets.Columns().TargetType + " = 'CUSTOMER' AND TRIM(mt." + dao.MaintenanceTargets.Columns().TargetId + ") = CAST(c." + dao.Customers.Columns().CustomerId + " AS CHAR(50))) OR (mt." + dao.MaintenanceTargets.Columns().TargetType + " = 'SERVER' AND s." + dao.Servers.Columns().CustomerId + " = c." + dao.Customers.Columns().CustomerId + ") OR (mt." + dao.MaintenanceTargets.Columns().TargetType + " = 'PROJECT' AND p." + dao.Projects.Columns().CustomerId + " = c." + dao.Customers.Columns().CustomerId + ")" +
			" WHERE mt." + dao.MaintenanceTargets.Columns().TargetName + " LIKE ? OR c." + dao.Customers.Columns().CustomerName + " LIKE ?"
		m = m.Where(dao.Maintenance.Columns().TaskId+" IN ("+targetWithCustomer+")", kw, kw)
	}
	if params.Keyword != "" {
		// 关键字同时匹配任务名称与关联目标名称，整体用括号包裹，避免破坏其他 AND 条件的语义
		keyword := "%" + params.Keyword + "%"
		taskNameHit := dao.Maintenance.Table() + "." + dao.Maintenance.Columns().TaskName + " LIKE ?"
		targetNameHit := dao.Maintenance.Columns().TaskId + " IN (SELECT " + dao.MaintenanceTargets.Columns().TaskId + " FROM " + dao.MaintenanceTargets.Table() + " mt WHERE mt." + dao.MaintenanceTargets.Columns().TargetName + " LIKE ?)"
		m = m.Where("("+taskNameHit+" OR "+targetNameHit+")", keyword, keyword)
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
			"sc_type.code_label as task_type_name, sc_status.code_label as status_name").
		LeftJoin(dao.SysCode.Table()+" sc_type", "sc_type.code_type = 'maintenance_type' AND sc_type.code_value = "+dao.Maintenance.Table()+"."+dao.Maintenance.Columns().TaskType).
		LeftJoin(dao.SysCode.Table()+" sc_status", "sc_status.code_type = 'task_status' AND sc_status.code_value = "+dao.Maintenance.Table()+"."+dao.Maintenance.Columns().Status).
		Page(page, pageSize).
		Order("sc_status.sort ASC, " + dao.Maintenance.Table() + "." + dao.Maintenance.Columns().CreatedAt + " DESC").
		Scan(&tasks)

	if err != nil {
		return nil, err
	}

	if tasks == nil {
		tasks = make([]entity.MaintenanceWithDetails, 0)
	}

	// [Perf Optimization]: 批量查询关联目标、客户与地区，避免在 Fields 中执行多层相关子查询与 GROUP_CONCAT
	if len(tasks) > 0 {
		taskIds := make([]interface{}, len(tasks))
		for i, t := range tasks {
			taskIds[i] = t.TaskId
		}

		type targetInfo struct {
			TaskId       uint   `orm:"task_id"`
			TargetName   string `orm:"target_name"`
			CustomerName string `orm:"customer_name"`
			RegionName   string `orm:"region_name"`
		}

		var infos []targetInfo
		err = dao.MaintenanceTargets.Ctx(ctx).
			As("mt").
			Fields("mt.task_id, mt.target_name, c.customer_name, r.region_name").
			LeftJoin(dao.Servers.Table()+" s", "mt.target_type = 'SERVER' AND TRIM(mt.target_id) = CAST(s.server_id AS CHAR(50))").
			LeftJoin(dao.Projects.Table()+" p", "mt.target_type = 'PROJECT' AND TRIM(mt.target_id) = CAST(p.project_id AS CHAR(50))").
			LeftJoin(dao.Customers.Table()+" c", "(mt.target_type = 'CUSTOMER' AND TRIM(mt.target_id) = CAST(c.customer_id AS CHAR(50))) OR (mt.target_type = 'SERVER' AND s.customer_id = c.customer_id) OR (mt.target_type = 'PROJECT' AND p.customer_id = c.customer_id)").
			LeftJoin(dao.Regions.Table()+" r", "c.region_code = r.region_code").
			WhereIn("mt.task_id", taskIds).
			Scan(&infos)

		if err == nil && len(infos) > 0 {
			type agg struct {
				targets   []string
				customers []string
				regions   []string
			}
			aggMap := make(map[uint]*agg)
			for _, info := range infos {
				a, ok := aggMap[info.TaskId]
				if !ok {
					a = &agg{}
					aggMap[info.TaskId] = a
				}
				if info.TargetName != "" && !containsStr(a.targets, info.TargetName) {
					a.targets = append(a.targets, info.TargetName)
				}
				if info.CustomerName != "" && !containsStr(a.customers, info.CustomerName) {
					a.customers = append(a.customers, info.CustomerName)
				}
				if info.RegionName != "" && !containsStr(a.regions, info.RegionName) {
					a.regions = append(a.regions, info.RegionName)
				}
			}

			for i := range tasks {
				if a, ok := aggMap[tasks[i].TaskId]; ok {
					tasks[i].TargetNames = strings.Join(a.targets, ", ")
					tasks[i].CustomerName = strings.Join(a.customers, ", ")
					tasks[i].RegionName = strings.Join(a.regions, ", ")
				}
			}
		}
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
			"sc_type.code_label as task_type_name, sc_status.code_label as status_name").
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

func (s *sMaintenance) CreateMaintenanceTask(ctx context.Context, req *v1.CreateMaintenanceTaskReq) (int64, error) {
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

	var lastInsertId int64
	err = dao.Maintenance.Transaction(ctx, func(ctx context.Context, tx gdb.TX) error {
		task := do.Maintenance{
			TaskName:        req.TaskName,
			TaskType:        req.TaskType,
			Status:          req.Status,
			BackupStartDate: req.BackupStartDate,
			BackupEndDate:   req.BackupEndDate,
			BackupPath:      req.BackupPath,
			TaskDetail:      utility.SanitizeHTML(req.TaskDetail),
			CreatedAt:       req.CreatedAt,
		}
		var txErr error
		lastInsertId, txErr = dao.Maintenance.Ctx(ctx).Data(task).InsertAndGetId()
		if txErr != nil {
			return txErr
		}

		if len(req.Targets) > 0 {
			for _, target := range req.Targets {
				_, txErr = dao.MaintenanceTargets.Ctx(ctx).Data(do.MaintenanceTargets{
					TaskId:     lastInsertId,
					TargetType: target.TargetType,
					TargetId:   target.TargetID,
					TargetName: target.TargetName,
				}).Insert()
				if txErr != nil {
					return txErr
				}
			}
		}
		return nil
	})
	if err != nil {
		return 0, err
	}
	return lastInsertId, nil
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
	_, err := dao.Maintenance.Ctx(ctx).Where(dao.Maintenance.Columns().TaskId, id).Data(do.Maintenance{
		Status: "完成",
		// 状态翻转也递增版本号，保证并发编辑该记录的乐观锁能感知到变化
		Version: gdb.Raw("version + 1"),
	}).Update()
	return err
}

func (s *sMaintenance) MarkTaskAsPending(ctx context.Context, id string) error {
	_, err := dao.Maintenance.Ctx(ctx).Where(dao.Maintenance.Columns().TaskId, id).Data(do.Maintenance{
		Status: "挂起",
		// 状态翻转也递增版本号，保证并发编辑该记录的乐观锁能感知到变化
		Version: gdb.Raw("version + 1"),
	}).Update()
	return err
}

// GetMaintenanceStatsByDay 按自然日（created_at 的 DATE）聚合维护任务数量。
func (s *sMaintenance) GetMaintenanceStatsByDay(ctx context.Context, startTime string, endTime string) ([]model.DayCount, error) {
	m := dao.Maintenance.Ctx(ctx)
	if startTime != "" {
		m = m.WhereGTE(dao.Maintenance.Table()+"."+dao.Maintenance.Columns().CreatedAt, startTime+" 00:00:00")
	}
	if endTime != "" {
		m = m.WhereLTE(dao.Maintenance.Table()+"."+dao.Maintenance.Columns().CreatedAt, endTime+" 23:59:59")
	}

	// 按日分组统计：SELECT DATE(created_at) AS date, COUNT(*) AS count GROUP BY DATE(created_at)
	rows, err := m.Fields("DATE(" + dao.Maintenance.Columns().CreatedAt + ") AS date, COUNT(*) AS count").
		Group("DATE(" + dao.Maintenance.Columns().CreatedAt + ")").
		Order("date ASC").
		All()
	if err != nil {
		return nil, err
	}

	stats := make([]model.DayCount, 0, len(rows))
	for _, row := range rows {
		stats = append(stats, model.DayCount{
			Date:  row["date"].String(),
			Count: row["count"].Int(),
		})
	}
	return stats, nil
}
