// Package security 实现安全相关的业务逻辑处理。
//
// @package security
// @file internal/logic/security/security.go
// @description 实现主动式密钥轮转，全量扫描加密字段并迁移到当前主密钥。
package security

import (
	"context"
	"opsboard-backend/internal/dao"
	"opsboard-backend/internal/model"
	"opsboard-backend/internal/service"
	"opsboard-backend/utility"

	"github.com/gogf/gf/v2/frame/g"
)

type sSecurity struct{}

func init() {
	service.RegisterSecurity(New())
}

func New() service.ISecurity {
	return &sSecurity{}
}

// RotateKeys 主动式全量密钥轮转。
// 扫描 servers 表中所有 ip_address 字段，将旧密钥加密的数据迁移到当前主密钥。
func (s *sSecurity) RotateKeys(ctx context.Context) (*model.RotateResult, error) {
	// 获取所有密钥：[主密钥, ...历史密钥]
	mainKey := g.Cfg().MustGet(ctx, "security.customKey").String()
	oldKeys := g.Cfg().MustGet(ctx, "security.oldKeys").Strings()

	allKeys := []string{mainKey}
	if len(oldKeys) > 0 {
		allKeys = append(allKeys, oldKeys...)
	}

	// 检查前置条件：必须至少配置了一个旧密钥才有轮转意义
	if len(oldKeys) == 0 {
		return &model.RotateResult{
			Total:          0,
			Migrated:       0,
			AlreadyCurrent: 0,
			Failed:         0,
			Message:        "oldKeys 为空，无需轮转。如果你刚更换了 customKey，请将旧密钥放入 oldKeys 列表后再操作。",
		}, nil
	}

	// 全量查询 servers 表中的 server_id 和 ip_address
	type serverRow struct {
		ServerId  uint   `json:"serverId"`
		IpAddress string `json:"ipAddress"`
	}

	var servers []serverRow
	err := dao.Servers.Ctx(ctx).
		Fields(dao.Servers.Columns().ServerId, dao.Servers.Columns().IpAddress).
		Scan(&servers)
	if err != nil {
		return nil, err
	}

	result := &model.RotateResult{
		Total: len(servers),
	}

	for _, srv := range servers {
		if srv.IpAddress == "" {
			result.AlreadyCurrent++
			continue
		}

		// 尝试用所有密钥解密
		decrypted, idx, err := utility.AESDecryptWithKeys(srv.IpAddress, allKeys)
		if err != nil {
			// 所有密钥都解不开
			result.Failed++
			g.Log().Warningf(ctx, "[KeyRotation] 无法解密 server_id=%d 的 IP 地址，所有密钥均失败", srv.ServerId)
			continue
		}

		if idx == 0 {
			// 已经是主密钥加密的，无需迁移
			result.AlreadyCurrent++
			continue
		}

		// 用旧密钥解出来的，需要迁移到主密钥
		encrypted, err := utility.AESEncrypt(decrypted, mainKey)
		if err != nil {
			result.Failed++
			g.Log().Warningf(ctx, "[KeyRotation] 重新加密 server_id=%d 失败: %v", srv.ServerId, err)
			continue
		}

		_, err = dao.Servers.Ctx(ctx).
			Where(dao.Servers.Columns().ServerId, srv.ServerId).
			Data(dao.Servers.Columns().IpAddress, encrypted).
			Update()
		if err != nil {
			result.Failed++
			g.Log().Warningf(ctx, "[KeyRotation] 更新 server_id=%d 的加密数据失败: %v", srv.ServerId, err)
			continue
		}

		result.Migrated++
		g.Log().Infof(ctx, "[KeyRotation] 已迁移 server_id=%d (使用旧密钥索引=%d)", srv.ServerId, idx)
	}

	// 生成汇总消息
	if result.Failed == 0 {
		result.Message = "轮转完成！所有加密数据已迁移到当前主密钥。可以安全清理 oldKeys 配置。"
	} else {
		result.Message = "轮转完成，但有部分数据迁移失败，请检查日志。请勿移除 oldKeys 中的旧密钥。"
	}

	g.Log().Infof(ctx, "[KeyRotation] 轮转完成: 总计=%d, 已迁移=%d, 无需迁移=%d, 失败=%d",
		result.Total, result.Migrated, result.AlreadyCurrent, result.Failed)

	return result, nil
}
