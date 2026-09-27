// @file internal/logic/ticket/ticket.go
// @description 工单服务逻辑实现。
// @modification
//   - [Refactor]: 修改 New 函数返回类型为 service.ITicket 接口，消除导出函数返回未导出类型的警告。

package ticket

import (
	"context"
	"opsboard-backend/internal/codes"
	"opsboard-backend/internal/dao"
	"opsboard-backend/internal/model"
	"opsboard-backend/internal/model/entity"
	"opsboard-backend/internal/service"
	"opsboard-backend/utility"

	"github.com/gogf/gf/v2/frame/g"
)

type sTicket struct{}

func init() {
	service.RegisterTicket(New())
}

func New() service.ITicket {
	return &sTicket{}
}

// GetPaginatedTickets 使用 GoFrame ORM 从 v_tickets 视图中分页查询工单列表。
func (s *sTicket) GetPaginatedTickets(ctx context.Context, page, pageSize int, params model.TicketSearchParams) (*model.PaginatedTicketsResult, error) {
	var tickets []entity.VTicketsWithDetails
	var total int

	modelDao := dao.VTickets.Ctx(ctx)
	modelDao = modelDao.LeftJoin(
		dao.SysCode.Table()+" sc",
		"sc.code_type = 'changelog_type' AND "+dao.VTickets.Table()+"."+dao.VTickets.Columns().TicketType+" = '更新' AND sc.code_value = "+dao.VTickets.Table()+"."+dao.VTickets.Columns().OperationType,
	)

	if params.CustomerName != "" {
		modelDao = modelDao.WhereLike(dao.VTickets.Columns().CustomerName, "%"+params.CustomerName+"%")
	}
	if params.Keyword != "" {
		modelDao = modelDao.WhereLike(dao.VTickets.Columns().CustomerName, "%"+params.Keyword+"%")
	}
	if params.TicketType != "" {
		modelDao = modelDao.Where(dao.VTickets.Columns().TicketType, params.TicketType)
	}
	if params.Status != "" {
		modelDao = modelDao.Where(dao.VTickets.Columns().Status, params.Status)
	}
	if params.StartTime != "" {
		// 优化：避免在列上使用 DATE() 函数，确保能利用索引
		modelDao = modelDao.Where(dao.VTickets.Columns().PublicationTime+" >= ?", params.StartTime+" 00:00:00")
	}
	if params.EndTime != "" {
		modelDao = modelDao.Where(dao.VTickets.Columns().PublicationTime+" <= ?", params.EndTime+" 23:59:59")
	}

	count, err := modelDao.Count()
	if err != nil {
		return nil, err
	}
	total = count

	err = modelDao.
		Fields(dao.VTickets.Table()+".*", "sc.code_label as operation_type_name").
		Page(page, pageSize).
		Order(dao.VTickets.Columns().PublicationTime + " DESC").
		Scan(&tickets)

	if err != nil {
		return nil, err
	}

	if tickets == nil {
		tickets = make([]entity.VTicketsWithDetails, 0)
	}

	result := &model.PaginatedTicketsResult{
		Total: total,
		Data:  tickets,
	}

	return result, nil
}

// GetTicketByID 根据 ID 获取工单详情
func (s *sTicket) GetTicketByID(ctx context.Context, id string) (*entity.VTicketsWithDetails, error) {
	var ticket entity.VTicketsWithDetails
	err := dao.VTickets.Ctx(ctx).Where(dao.VTickets.Columns().Id, id).Scan(&ticket)
	if err != nil {
		return nil, err
	}
	// 检查是否查询到了数据
	if ticket.Id == "" {
		return nil, codes.TicketNotFound
	}

	// M 开头代表维护任务。如果 ID 以 'M' 开头，则查询关联服务器的详情 (包含 IP) 及第一个目标的地区。
	if len(ticket.Id) > 1 && ticket.Id[0] == 'M' {
		maintenanceId := ticket.Id[1:]

		// [Security]: 获取解密用的密钥列表 (主密钥 + 历史密钥)
		keys := []string{g.Cfg().MustGet(ctx, "security.customKey").String()}
		if oldKeys := g.Cfg().MustGet(ctx, "security.oldKeys").Strings(); len(oldKeys) > 0 {
			keys = append(keys, oldKeys...)
		}

		// 1. 查询第一个关联目标的地区信息
		regionNameVal, err := dao.MaintenanceTargets.Ctx(ctx).
			As("mt").
			Fields("r.region_name").
			LeftJoin("servers s", "mt.target_type = 'SERVER' AND TRIM(mt.target_id) = CAST(s.server_id AS CHAR(50))").
			LeftJoin("projects p", "mt.target_type = 'PROJECT' AND TRIM(mt.target_id) = CAST(p.project_id AS CHAR(50))").
			LeftJoin("customers c", "(mt.target_type = 'CUSTOMER' AND TRIM(mt.target_id) = CAST(c.customer_id AS CHAR(50))) OR (mt.target_type = 'SERVER' AND s.customer_id = c.customer_id) OR (mt.target_type = 'PROJECT' AND p.customer_id = c.customer_id)").
			LeftJoin("regions r", "c.region_code = r.region_code").
			Where("mt.task_id", maintenanceId).
			Where("r.region_name IS NOT NULL").
			Order("mt.id ASC").
			Value()

		if err == nil && !regionNameVal.IsEmpty() {
			ticket.RegionName = regionNameVal.String()
		}

		// 2. 查询关联服务器的详情 (包含 IP)
		var targets []entity.MaintenanceTargetWithDetails
		err = dao.MaintenanceTargets.Ctx(ctx).
			Fields("mt.id, mt.task_id, mt.target_id, mt.target_type, COALESCE(NULLIF(TRIM(mt.target_name), ''), s.server_name) as target_name, s.ip_address as target_ip").
			As("mt").
			LeftJoin(dao.Servers.Table()+" s", "TRIM(mt.target_id) = CAST(s.server_id AS CHAR(50)) AND mt.target_type = 'SERVER'").
			Where("mt.task_id", maintenanceId).
			Where("mt.target_type", "SERVER").
			Scan(&targets)
		if err != nil {
			return nil, err
		}

		// [Security]: 此时 targets 中的 target_ip 还是加密串，需要解密
		for i := range targets {
			if targets[i].TargetIP != "" {
				if decrypted, _, err := utility.AESDecryptWithKeys(targets[i].TargetIP, keys); err == nil {
					targets[i].TargetIP = decrypted
				}
			}
		}

		ticket.Targets = targets
	}

	return &ticket, nil
}
