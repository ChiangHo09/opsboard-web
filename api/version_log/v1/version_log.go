// Package v1 版本日志模块 API 协议定义。
//
// @package v1
// @file api/version_log/v1/version_log.go
// @description 定义系统版本迭代记录的查询请求与响应结构。
package v1

import (
	"opsboard-backend/internal/model/entity"

	"github.com/gogf/gf/v2/frame/g"
	"github.com/gogf/gf/v2/os/gtime"
)

type GetAllVersionLogsReq struct {
	g.Meta     `path:"/version-logs/list" method:"get" tags:"VersionLog" summary:"获取所有版本日志"`
	Page       int    `json:"page"     d:"1"`
	PageSize   int    `json:"pageSize" d:"15"`
	Version    string `json:"version"`
	StartTime  string `json:"startTime"`
	EndTime    string `json:"endTime"`
	LogContent string `json:"logContent"`
}

type GetAllVersionLogsRes struct {
	Total int                  `json:"total"`
	Data  []entity.VersionLogs `json:"data"`
}

type GetVersionLogReq struct {
	g.Meta `path:"/version-logs/:id" method:"get" tags:"VersionLog" summary:"获取特定版本日志"`
	Id     int `json:"id" v:"required#ID不能为空"`
}

type GetVersionLogRes struct {
	*entity.VersionLogs
}

type CreateVersionLogReq struct {
	g.Meta     `path:"/version-logs" method:"post" tags:"VersionLog" summary:"创建版本日志"`
	Version    string      `json:"version" v:"required#版本号不能为空"`
	BuildDate  *gtime.Time `json:"buildDate" v:"required#构建日期不能为空"`
	LogContent string      `json:"logContent" v:"required#日志内容不能为空"`
}

type CreateVersionLogRes struct {
	Id int `json:"id"`
}

type UpdateVersionLogReq struct {
	g.Meta     `path:"/version-logs/:id" method:"put" tags:"VersionLog" summary:"更新版本日志"`
	Id         int         `json:"id" v:"required#ID不能为空"`
	Version    string      `json:"version" v:"required#版本号不能为空"`
	BuildDate  *gtime.Time `json:"buildDate" v:"required#构建日期不能为空"`
	LogContent string      `json:"logContent" v:"required#日志内容不能为空"`
}

type UpdateVersionLogRes struct{}

type DeleteVersionLogReq struct {
	g.Meta `path:"/version-logs/:id" method:"delete" tags:"VersionLog" summary:"删除版本日志"`
	Id     int `json:"id" v:"required#ID不能为空"`
}

type DeleteVersionLogRes struct{}
