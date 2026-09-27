// @file api/error_log/v1/error_log.go
// @description 错误日志相关的 API 请求和响应结构定义。

package v1

import (
	"opsboard-backend/internal/model"

	"github.com/gogf/gf/v2/frame/g"
)

type ReportErrorReq struct {
	g.Meta  `path:"/error-logs/report" method:"post" tags:"ErrorLog" summary:"上报前端错误"`
	Source  string `json:"source"  d:"frontend"`
	Level   string `json:"level"   d:"error"`
	Message string `json:"message" v:"required#错误消息不能为空"`
	Stack   string `json:"stack"`
	Url     string `json:"url"`
	ApiPath string `json:"apiPath"`
	Context string `json:"context"`
}

type ReportErrorRes struct{}

type GetErrorLogsReq struct {
	g.Meta    `path:"/error-logs/list" method:"get" tags:"ErrorLog" summary:"获取错误日志列表"`
	Page      int    `json:"page"      d:"1"`
	PageSize  int    `json:"pageSize"  d:"15"`
	Source    string `json:"source"`
	Level     string `json:"level"`
	Keyword   string `json:"keyword"`
	StartTime string `json:"startTime"`
	EndTime   string `json:"endTime"`
}

type GetErrorLogsRes struct {
	Total int                      `json:"total"`
	Data  []model.ErrorLogWithUser `json:"data"`
}

type GetErrorLogDetailReq struct {
	g.Meta `path:"/error-logs/detail" method:"get" tags:"ErrorLog" summary:"获取错误日志详情"`
	Id     int `json:"id" v:"required#日志ID不能为空"`
}

type GetErrorLogDetailRes struct {
	*model.ErrorLogWithUser
}
