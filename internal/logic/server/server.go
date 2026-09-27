// Package server 实现服务器相关的业务逻辑处理。
//
// @package server
// @file internal/logic/server/server.go
// @description 实现服务器的全生命周期管理，包括复杂的关联关系处理、硬件配置同步及状态监测。
package server

import (
	"context"
	"opsboard-backend/internal/codes"
	"opsboard-backend/internal/dao"
	"opsboard-backend/internal/model"
	"opsboard-backend/internal/model/do"
	"opsboard-backend/internal/model/entity"
	"opsboard-backend/internal/service"
	"opsboard-backend/utility"
	"strings"

	"github.com/gogf/gf/v2/database/gdb"
	"github.com/gogf/gf/v2/frame/g"
	"github.com/gogf/gf/v2/util/gconv"
	"golang.org/x/sync/errgroup"
)

// sServer 服务实现
type sServer struct{}

func init() {
	service.RegisterServer(New())
}

// New 创建并返回一个新的服务实例
func New() service.IServer {
	return &sServer{}
}

// getRotationKeys 获取所有可用密钥：[主密钥, ...历史密钥]
func (s *sServer) getRotationKeys(ctx context.Context) []string {
	mainKey := g.Cfg().MustGet(ctx, "security.customKey").String()
	oldKeys := g.Cfg().MustGet(ctx, "security.oldKeys").Strings()

	allKeys := []string{mainKey}
	if len(oldKeys) > 0 {
		allKeys = append(allKeys, oldKeys...)
	}
	return allKeys
}

// GetPaginatedServers 获取分页的服务器列表
func (s *sServer) GetPaginatedServers(ctx context.Context, page, pageSize int, params model.ServerSearchParams) (*model.PaginatedServersResult, error) {
	var servers []entity.ServerWithDetails
	var total int

	m := dao.Servers.Ctx(ctx)

	if params.ServerName != "" {
		m = m.WhereLike(dao.Servers.Columns().ServerName, "%"+params.ServerName+"%")
	}
	if params.IP != "" {
		m = m.WhereLike(dao.Servers.Columns().IpAddress, "%"+params.IP+"%")
	}
	if params.Role != "" {
		m = m.WhereLike(dao.Servers.Columns().Role, "%"+params.Role+"%")
	}
	if params.Status != "" {
		m = m.Where(dao.Servers.Columns().Status, params.Status)
	}

	if params.CustomerName != "" {
		m = m.WhereIn(
			dao.Servers.Columns().ServerId,
			dao.ServerUsers.Ctx(ctx).
				As("su").
				InnerJoin(dao.Customers.Table()+" c", "c."+dao.Customers.Columns().CustomerId+" = su."+dao.ServerUsers.Columns().CustomerId).
				WhereLike("c."+dao.Customers.Columns().CustomerName, "%"+params.CustomerName+"%").
				Fields("su."+dao.ServerUsers.Columns().ServerId),
		)
	}

	if params.Keyword != "" {
		m = m.Where("("+dao.Servers.Columns().ServerName+" LIKE ? OR "+dao.Servers.Columns().Role+" LIKE ? OR "+dao.Servers.Columns().ServerId+" IN (SELECT su."+dao.ServerUsers.Columns().ServerId+" FROM "+dao.ServerUsers.Table()+" su JOIN "+dao.Customers.Table()+" c ON su."+dao.ServerUsers.Columns().CustomerId+" = c."+dao.Customers.Columns().CustomerId+" WHERE c."+dao.Customers.Columns().CustomerName+" LIKE ?))",
			"%"+params.Keyword+"%", "%"+params.Keyword+"%", "%"+params.Keyword+"%")
	}

	count, err := m.Count()
	if err != nil {
		return nil, err
	}
	total = count

	err = m.
		Fields(dao.Servers.Table()+".*,"+
			"(SELECT GROUP_CONCAT(DISTINCT c."+dao.Customers.Columns().CustomerName+" SEPARATOR ', ') "+
			" FROM "+dao.ServerUsers.Table()+" su "+
			" JOIN "+dao.Customers.Table()+" c ON su."+dao.ServerUsers.Columns().CustomerId+" = c."+dao.Customers.Columns().CustomerId+
			" WHERE su."+dao.ServerUsers.Columns().ServerId+" = "+dao.Servers.Table()+"."+dao.Servers.Columns().ServerId+") as customer_name,"+
			"sc_role.code_label as role_name, sc_status.code_label as status_name").
		LeftJoin(dao.SysCode.Table()+" sc_role", "sc_role.code_type = 'server_role' AND sc_role.code_value = "+dao.Servers.Table()+"."+dao.Servers.Columns().Role).
		LeftJoin(dao.SysCode.Table()+" sc_status", "sc_status.code_type = 'sys_status' AND sc_status.code_value = "+dao.Servers.Table()+"."+dao.Servers.Columns().Status).
		Page(page, pageSize).
		Order(dao.Servers.Columns().ServerId + " DESC").
		Scan(&servers)

	if err != nil {
		return nil, err
	}

	if servers == nil {
		servers = make([]entity.ServerWithDetails, 0)
	}

	// [Security]: 密钥轮转 — 解密读取（全量迁移由 security.RotateKeys 统一负责）
	keys := s.getRotationKeys(ctx)

	for i := range servers {
		if servers[i].IpAddress == "" {
			continue
		}

		if decrypted, _, err := utility.AESDecryptWithKeys(servers[i].IpAddress, keys); err == nil {
			servers[i].IpAddress = decrypted
		}
	}

	return &model.PaginatedServersResult{
		Total: total,
		Data:  servers,
	}, nil
}

// GetServerByID 根据ID获取服务器详情
func (s *sServer) GetServerByID(ctx context.Context, id string) (*entity.ServerWithDetails, error) {
	var server entity.ServerWithDetails

	err := dao.Servers.Ctx(ctx).
		Fields(dao.Servers.Table()+".*,"+
			"(SELECT GROUP_CONCAT(DISTINCT c."+dao.Customers.Columns().CustomerName+" SEPARATOR ', ') "+
			" FROM "+dao.ServerUsers.Table()+" su "+
			" JOIN "+dao.Customers.Table()+" c ON su."+dao.ServerUsers.Columns().CustomerId+" = c."+dao.Customers.Columns().CustomerId+
			" WHERE su."+dao.ServerUsers.Columns().ServerId+" = "+dao.Servers.Table()+"."+dao.Servers.Columns().ServerId+") as customer_name,"+
			"sc_role.code_label as role_name, sc_status.code_label as status_name").
		LeftJoin(dao.SysCode.Table()+" sc_role", "sc_role.code_type = 'server_role' AND sc_role.code_value = "+dao.Servers.Table()+"."+dao.Servers.Columns().Role).
		LeftJoin(dao.SysCode.Table()+" sc_status", "sc_status.code_type = 'sys_status' AND sc_status.code_value = "+dao.Servers.Table()+"."+dao.Servers.Columns().Status).
		Where(dao.Servers.Columns().ServerId, id).
		Scan(&server)

	if err != nil {
		return nil, err
	}

	if server.ServerId == 0 {
		return nil, codes.ServerNotFound
	}

	// [Security]: 密钥轮转 — 解密读取（全量迁移由 security.RotateKeys 统一负责）
	keys := s.getRotationKeys(ctx)

	if server.IpAddress != "" {
		if decrypted, _, err := utility.AESDecryptWithKeys(server.IpAddress, keys); err == nil {
			server.IpAddress = decrypted
		}
	}

	// 查询关联客户 ID 列表
	customerIds, err := dao.ServerUsers.Ctx(ctx).
		Where(dao.ServerUsers.Columns().ServerId, id).
		Fields(dao.ServerUsers.Columns().CustomerId).
		Array()
	if err != nil {
		return nil, err
	}

	server.CustomerIds = make([]uint, len(customerIds))
	for i, v := range customerIds {
		server.CustomerIds[i] = v.Uint()
	}

	eg, egCtx := errgroup.WithContext(ctx)
	eg.Go(utility.SafeErrFunc(func() error {
		var hardware entity.ServerHardware
		if err := dao.ServerHardware.Ctx(egCtx).Where(dao.ServerHardware.Columns().ServerId, id).Scan(&hardware); err == nil && hardware.ServerId != 0 {
			server.Hardware = &hardware
		}
		return nil
	}))
	eg.Go(utility.SafeErrFunc(func() error {
		var disks []entity.ServerDisks
		if err := dao.ServerDisks.Ctx(egCtx).Where(dao.ServerDisks.Columns().ServerId, id).Scan(&disks); err == nil {
			server.Disks = disks
		}
		return nil
	}))
	if err := eg.Wait(); err != nil {
		return nil, err
	}

	return &server, nil
}

func (s *sServer) CreateServer(ctx context.Context, server *entity.Servers) error {
	customKey := g.Cfg().MustGet(ctx, "security.customKey").String()
	if encrypted, err := utility.AESEncrypt(server.IpAddress, customKey); err == nil {
		server.IpAddress = encrypted
	}

	_, err := dao.Servers.Ctx(ctx).Data(server).OmitEmpty().Insert()
	if err != nil {
		if strings.Contains(err.Error(), "1062") || strings.Contains(err.Error(), "Duplicate entry") {
			return codes.ServerAlreadyExists
		}
		return err
	}
	return nil
}

func (s *sServer) CreateServerWithUsers(ctx context.Context, server *entity.Servers, customerIds []uint, hardware *entity.ServerHardware, disks []entity.ServerDisks) error {
	if len(customerIds) == 0 {
		return codes.WithDetail(codes.InvalidParams, "请至少选择一个所属客户")
	}

	return dao.Servers.Transaction(ctx, func(ctx context.Context, tx gdb.TX) error {
		if server.ProjectId > 0 {
			count, _ := dao.Projects.Ctx(ctx).Where(dao.Projects.Columns().ProjectId, server.ProjectId).Where(dao.Projects.Columns().CustomerId, server.CustomerId).Count()
			if count == 0 {
				return codes.WithDetail(codes.InvalidParams, "非法操作：选定的项目不属于该客户")
			}
		}

		customKey := g.Cfg().MustGet(ctx, "security.customKey").String()
		if encrypted, err := utility.AESEncrypt(server.IpAddress, customKey); err == nil {
			server.IpAddress = encrypted
		}

		lastInsertId, err := dao.Servers.Ctx(ctx).Data(server).OmitEmpty().InsertAndGetId()
		if err != nil {
			if strings.Contains(err.Error(), "1062") || strings.Contains(err.Error(), "Duplicate entry") {
				return codes.ServerAlreadyExists
			}
			return err
		}

		if len(customerIds) > 0 {
			serverUsers := make([]do.ServerUsers, len(customerIds))
			for i, cId := range customerIds {
				serverUsers[i] = do.ServerUsers{
					ServerId:   lastInsertId,
					CustomerId: cId,
				}
			}
			_, err = dao.ServerUsers.Ctx(ctx).Data(serverUsers).Insert()
			if err != nil {
				return err
			}
		}

		if hardware != nil {
			hardware.ServerId = uint(lastInsertId)
			_, err = dao.ServerHardware.Ctx(ctx).Data(hardware).Insert()
			if err != nil {
				return err
			}
		}

		if len(disks) > 0 {
			for i := range disks {
				disks[i].ServerId = uint(lastInsertId)
			}
			_, err = dao.ServerDisks.Ctx(ctx).Data(disks).Insert()
			if err != nil {
				return err
			}
		}

		return nil
	})
}

func (s *sServer) UpdateServer(ctx context.Context, id string, updates map[string]interface{}, hardware *entity.ServerHardware, disks []entity.ServerDisks) (int, error) {
	if err := utility.CheckFields(
		utility.RequireMapField(updates, "serverName", "服务器名称不能为空"),
		utility.RequireMapField(updates, "ipAddress", "IP 地址不能为空"),
		utility.RequireMapField(updates, "role", "服务器角色不能为空"),
	); err != nil {
		return 0, err
	}

	if cIds, exists := updates["customerIds"]; exists {
		ids := gconv.Uints(cIds)
		if len(ids) == 0 {
			return 0, codes.WithDetail(codes.InvalidParams, "请至少选择一个所属客户")
		}
	}

	var clientVersion *int
	if val, ok := updates["version"]; ok && val != nil {
		v := gconv.Int(val)
		clientVersion = &v
		delete(updates, "version")
	}
	newVersion := utility.NextVersion(clientVersion)
	if newVersion > 0 {
		updates[utility.VersionColumn] = newVersion
	}

	var result int
	err := dao.Servers.Transaction(ctx, func(ctx context.Context, tx gdb.TX) error {
		var err error

		if targetProjectId := gconv.Uint(updates["projectId"]); targetProjectId > 0 {
			targetCustomerId := gconv.Uint(updates["customerId"])
			count, _ := dao.Projects.Ctx(ctx).Where(dao.Projects.Columns().ProjectId, targetProjectId).Where(dao.Projects.Columns().CustomerId, targetCustomerId).Count()
			if count == 0 {
				return codes.WithDetail(codes.InvalidParams, "非法操作：项目与客户关系不匹配")
			}
		}

		customKey := g.Cfg().MustGet(ctx, "security.customKey").String()
		if ip, ok := updates["ipAddress"]; ok {
			if encrypted, err := utility.AESEncrypt(gconv.String(ip), customKey); err == nil {
				updates["ipAddress"] = encrypted
			}
		}

		query, locked := utility.ApplyVersionLock(
			dao.Servers.Ctx(ctx).Where(dao.Servers.Columns().ServerId, id),
			dao.Servers.Columns().Version, clientVersion,
		)

		// 处理 customerIds 关联逻辑
		if cIds, ok := updates["customerIds"]; ok {
			customerIds := gconv.Uints(cIds)
			// 同步主表的 customer_id 为第一个 ID，确保兼容性
			if len(customerIds) > 0 {
				updates["customer_id"] = customerIds[0]
			}
			// 从更新 map 中移除 customerIds，因为它不是 servers 表的列
			delete(updates, "customerIds")

			_, err = dao.ServerUsers.Ctx(ctx).Where(dao.ServerUsers.Columns().ServerId, id).Delete()
			if err != nil {
				return err
			}
			if len(customerIds) > 0 {
				serverUsers := make([]do.ServerUsers, len(customerIds))
				for i, cId := range customerIds {
					serverUsers[i] = do.ServerUsers{
						ServerId:   id,
						CustomerId: cId,
					}
				}
				_, err = dao.ServerUsers.Ctx(ctx).Data(serverUsers).Insert()
				if err != nil {
					return err
				}
			}
		}

		res, err := query.Data(updates).Update()
		if err != nil {
			if strings.Contains(err.Error(), "1062") || strings.Contains(err.Error(), "Duplicate entry") {
				return codes.ServerAlreadyExists
			}
			return err
		}

		if err := utility.AssertVersionAffected(res, locked); err != nil {
			return err
		}
		result = newVersion

		if hardware != nil {
			_, err = dao.ServerHardware.Ctx(ctx).Where(dao.ServerHardware.Columns().ServerId, id).Delete()
			if err != nil {
				return err
			}
			hardware.ServerId = gconv.Uint(id)
			_, err = dao.ServerHardware.Ctx(ctx).Data(hardware).Insert()
			if err != nil {
				return err
			}
		}

		if disks != nil {
			_, err = dao.ServerDisks.Ctx(ctx).Where(dao.ServerDisks.Columns().ServerId, id).Delete()
			if err != nil {
				return err
			}
			if len(disks) > 0 {
				for i := range disks {
					disks[i].ServerId = gconv.Uint(id)
				}
				_, err = dao.ServerDisks.Ctx(ctx).Data(disks).Insert()
				if err != nil {
					return err
				}
			}
		}

		return nil
	})

	return result, err
}

func (s *sServer) DeleteServerByID(ctx context.Context, id string) error {
	_, err := dao.Servers.Ctx(ctx).Where(dao.Servers.Columns().ServerId, id).Delete()
	return err
}
