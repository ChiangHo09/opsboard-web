// Package controller 处理与服务器相关的 HTTP 请求。
//
// @package controller
// @file internal/controller/server_controller.go
// @description 提供服务器（Server）的增删改查、批量导入导出、状态管理等接口。
package controller

import (
	v1 "opsboard-backend/api/server/v1"
	"opsboard-backend/internal/codes"
	"opsboard-backend/internal/model"
	"opsboard-backend/internal/model/entity"
	"opsboard-backend/internal/response"
	"opsboard-backend/internal/service"
	"strings"

	"github.com/gogf/gf/v2/net/ghttp"
	"github.com/gogf/gf/v2/util/gconv"
)

// GetServerList 处理获取服务器列表的请求
func GetServerList(r *ghttp.Request) {
	var req *v1.GetServerListReq
	if err := r.Parse(&req); err != nil {
		r.SetError(codes.WithDetail(codes.InvalidParams, err.Error()))
		return
	}

	params := model.ServerSearchParams{
		CustomerName: req.CustomerName,
		ServerName:   req.ServerName,
		IP:           req.IP,
		Role:         req.Role,
		Status:       req.Status,
		Keyword:      req.Keyword,
	}

	result, err := service.Server().GetPaginatedServers(r.Context(), req.Page, req.PageSize, params)
	if err != nil {
		r.SetError(err)
		return
	}

	response.SuccessWithPage(r, result.Data, result.Total, req.Page, req.PageSize)
}

// GetServerByID 处理根据 ID 获取单个服务器详情的请求。
func GetServerByID(r *ghttp.Request) {
	var req *v1.GetServerByIDReq
	if err := r.Parse(&req); err != nil {
		r.SetError(codes.WithDetail(codes.InvalidParams, err.Error()))
		return
	}

	server, err := service.Server().GetServerByID(r.Context(), req.ID)
	if err != nil {
		r.SetError(err)
		return
	}

	response.Success(r, server)
}

// CreateServer 处理创建新服务器的请求。
func CreateServer(r *ghttp.Request) {
	var req *v1.CreateServerReq
	if err := r.Parse(&req); err != nil {
		r.SetError(codes.WithDetail(codes.InvalidParams, "无效的请求体: "+err.Error()))
		return
	}

	// 提取 customerIds
	customerIds := gconv.Uints(r.Get("customerIds"))

	// 组装基础信息
	server := &entity.Servers{
		ServerName: req.ServerName,
		IpAddress:  req.IpAddress,
		Role:       req.Role,
		Status:     req.Status,
		UsageNote:  req.UsageNote,
	}

	if len(customerIds) > 0 {
		server.CustomerId = customerIds[0]
	}

	// 组装硬件信息
	var hardware *entity.ServerHardware
	if req.ProcessorModel != "" || req.Memory.Value != nil || req.DiskCapacity.Total.Value != nil {
		hardware = &entity.ServerHardware{
			ProcessorModel: req.ProcessorModel,
			MemoryValue:    gconv.Float64(req.Memory.Value),
			MemoryUnit:     req.Memory.Unit,
			DiskTotalValue: gconv.Float64(req.DiskCapacity.Total.Value),
			DiskTotalUnit:  req.DiskCapacity.Total.Unit,
		}
	}

	// 组装磁盘分区信息
	var disks []entity.ServerDisks
	for _, p := range req.DiskCapacity.Partitions {
		disks = append(disks, entity.ServerDisks{
			DiskPath:   p.Path,
			UsedValue:  gconv.Float64(p.UsedSpace.Value),
			UsedUnit:   p.UsedSpace.Unit,
			TotalValue: gconv.Float64(p.TotalSpace.Value),
			TotalUnit:  p.TotalSpace.Unit,
		})
	}

	if err := service.Server().CreateServerWithUsers(r.Context(), server, customerIds, hardware, disks); err != nil {
		if strings.Contains(err.Error(), "已存在") {
			r.SetError(codes.WithDetail(codes.InvalidParams, err.Error()))
			return
		}
		r.SetError(err)
		return
	}

	response.Success(r, server)
}

// UpdateServer 处理更新服务器信息的请求。
func UpdateServer(r *ghttp.Request) {
	id := r.GetRouter("id").String()
	if id == "" {
		r.SetError(codes.InvalidParams)
		return
	}

	updates := r.GetMap()

	// 转换 customerIds 为 uint 数组
	if cIds, ok := updates["customerIds"]; ok {
		customerIds := gconv.Uints(cIds)
		updates["customerIds"] = customerIds
		if len(customerIds) > 0 {
			updates["customer_id"] = customerIds[0]
		}
	}

	var hardware *entity.ServerHardware
	var disks []entity.ServerDisks
	var updateHardwareAndDisks bool

	if _, ok := updates["processorModel"]; ok || updates["memory"] != nil || updates["diskCapacity"] != nil {
		updateHardwareAndDisks = true
		hardware = &entity.ServerHardware{
			ProcessorModel: gconv.String(updates["processorModel"]),
		}
		if memory, ok := updates["memory"].(map[string]interface{}); ok {
			hardware.MemoryValue = gconv.Float64(memory["value"])
			hardware.MemoryUnit = gconv.String(memory["unit"])
		}
		if diskCap, ok := updates["diskCapacity"].(map[string]interface{}); ok {
			if total, ok := diskCap["total"].(map[string]interface{}); ok {
				hardware.DiskTotalValue = gconv.Float64(total["value"])
				hardware.DiskTotalUnit = gconv.String(total["unit"])
			}
			if parts, ok := diskCap["partitions"].([]interface{}); ok {
				for _, p := range parts {
					if pm, ok := p.(map[string]interface{}); ok {
						if used, ok := pm["usedSpace"].(map[string]interface{}); ok {
							if total, ok := pm["totalSpace"].(map[string]interface{}); ok {
								disks = append(disks, entity.ServerDisks{
									DiskPath:   gconv.String(pm["path"]),
									UsedValue:  gconv.Float64(used["value"]),
									UsedUnit:   gconv.String(used["unit"]),
									TotalValue: gconv.Float64(total["value"]),
									TotalUnit:  gconv.String(total["unit"]),
								})
							}
						}
					}
				}
			}
		}
	}

	// 关键：不要在这里删除 customerIds，逻辑层还需要它来更新关联表
	delete(updates, "processorModel")
	delete(updates, "memory")
	delete(updates, "diskCapacity")
	delete(updates, "id")
	delete(updates, "server_id")
	delete(updates, "created_at")
	delete(updates, "updated_at")
	delete(updates, "customer_name")

	if !updateHardwareAndDisks {
		hardware = nil
		disks = nil
	}

	newVersion, err := service.Server().UpdateServer(r.Context(), id, updates, hardware, disks)
	if err != nil {
		if strings.Contains(err.Error(), "已存在") {
			r.SetError(codes.WithDetail(codes.InvalidParams, err.Error()))
			return
		}
		r.SetError(err)
		return
	}

	response.Success(r, map[string]interface{}{
		"version": newVersion,
	})
}

// DeleteServer 处理删除服务器的请求
func DeleteServer(r *ghttp.Request) {
	var req *v1.DeleteServerReq
	if err := r.Parse(&req); err != nil {
		r.SetError(codes.WithDetail(codes.InvalidParams, err.Error()))
		return
	}

	err := service.Server().DeleteServerByID(r.Context(), req.ID)
	if err != nil {
		r.SetError(err)
		return
	}

	response.Success(r, nil)
}

// ExportServers 导出服务器列表
func ExportServers(r *ghttp.Request) {
	var req *v1.GetServerListReq
	if err := r.Parse(&req); err != nil {
		r.SetError(codes.WithDetail(codes.InvalidParams, err.Error()))
		return
	}

	params := model.ServerSearchParams{
		CustomerName: req.CustomerName,
		ServerName:   req.ServerName,
		IP:           req.IP,
		Role:         req.Role,
		Status:       req.Status,
		Keyword:      req.Keyword,
	}

	data, err := service.Excel().ExportServers(r.Context(), params)
	if err != nil {
		r.SetError(err)
		return
	}

	r.Response.Header().Set("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
	r.Response.Header().Set("Content-Disposition", "attachment; filename=servers.xlsx")
	r.Response.Write(data)
}
