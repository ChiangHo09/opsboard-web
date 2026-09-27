// Package v1 服务器模块 API 协议定义。
//
// @package v1
// @file api/server/v1/server.go
// @description 定义服务器资源的列表搜索、详情获取及创建更新所需的协议结构。
package v1

import (
	"opsboard-backend/internal/model/entity"

	"github.com/gogf/gf/v2/frame/g"
)

type GetServerListReq struct {
	g.Meta       `path:"/servers/list" method:"get" tags:"Server" summary:"获取服务器列表"`
	Page         int    `json:"page" d:"1" v:"min:1#页码必须大于0"`
	PageSize     int    `json:"pageSize" d:"10" v:"min:1#每页数量必须大于0"`
	CustomerName string `json:"customerName"`
	ServerName   string `json:"serverName"`
	IP           string `json:"ip"`
	Role         string `json:"role"`
	Status       string `json:"status"`
	Keyword      string `json:"keyword"`
}

type GetServerListRes struct {
	Total int                        `json:"total"`
	Data  []entity.ServerWithDetails `json:"data"`
}

type GetServerByIDReq struct {
	g.Meta `path:"/servers/:id" method:"get" tags:"Server" summary:"获取服务器详情"`
	ID     string `json:"id" v:"required#服务器ID不能为空"`
}

type GetServerByIDRes struct {
	*entity.ServerWithDetails
}

type UnitValue struct {
	Value interface{} `json:"value"` // 使用 interface{} 兼容前端传来的 string 或 float64数值
	Unit  string      `json:"unit"`
}

type Partition struct {
	ID         int       `json:"id"`
	Path       string    `json:"path"`
	UsedSpace  UnitValue `json:"usedSpace"`
	TotalSpace UnitValue `json:"totalSpace"`
}

type DiskCapacity struct {
	Total      UnitValue   `json:"total"`
	Partitions []Partition `json:"partitions"`
}

type CreateServerReq struct {
	g.Meta         `path:"/servers" method:"post" tags:"Server" summary:"创建服务器"`
	ServerName     string       `json:"serverName" v:"required#服务器名称不能为空"`
	IpAddress      string       `json:"ipAddress" v:"required#IP地址不能为空"`
	CustomerIds    []uint       `json:"customerIds"`
	Role           string       `json:"role" v:"required#服务器角色不能为空"`
	Status         string       `json:"status" dc:"状态(0正常 1停用)"`
	UsageNote      string       `json:"usageNote"`
	ProcessorModel string       `json:"processorModel"`
	Memory         UnitValue    `json:"memory"`
	DiskCapacity   DiskCapacity `json:"diskCapacity"`
}

type CreateServerRes struct {
	*entity.Servers
}

type UpdateServerReq struct {
	g.Meta `path:"/servers/:id" method:"put" tags:"Server" summary:"更新服务器"`
	ID     string                 `json:"id" v:"required#服务器ID不能为空"`
	Data   map[string]interface{} `json:"data"` // 接收动态更新字段
}

type UpdateServerRes struct {
	Message string `json:"message"`
}

type DeleteServerReq struct {
	g.Meta `path:"/servers/:id" method:"delete" tags:"Server" summary:"删除服务器"`
	ID     string `json:"id" v:"required#服务器ID不能为空"`
}

type DeleteServerRes struct{}
