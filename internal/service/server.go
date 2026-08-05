// ================================================================================
// Code generated and maintained by GoFrame CLI tool. DO NOT EDIT.
// You can delete these comments if you wish manually maintain this interface file.
// ================================================================================

package service

import (
	"context"
	"opsboard-backend/internal/model"
	"opsboard-backend/internal/model/entity"

	"github.com/gogf/gf/v2/os/gtime"
)

type (
	IServer interface {
		GetPaginatedServers(ctx context.Context, page int, pageSize int, params model.ServerSearchParams) (*model.PaginatedServersResult, error)
		GetServerByID(ctx context.Context, id string) (*entity.ServerWithDetails, error)
		CreateServer(ctx context.Context, server *entity.Servers) error
		// [New]: 增加支持多客户关联及硬件结构的创建方法（供 Controller 调用）
		CreateServerWithUsers(ctx context.Context, server *entity.Servers, customerIds []uint, hardware *entity.ServerHardware, disks []entity.ServerDisks) error
		UpdateServer(ctx context.Context, id string, updates map[string]interface{}, hardware *entity.ServerHardware, disks []entity.ServerDisks) (*gtime.Time, error)
		DeleteServerByID(ctx context.Context, id string) error
	}
)

var (
	localServer IServer
)

func Server() IServer {
	if localServer == nil {
		panic("implement not found for interface IServer, forgot register?")
	}
	return localServer
}

func RegisterServer(i IServer) {
	localServer = i
}
