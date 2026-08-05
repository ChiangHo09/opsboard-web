// Package response 提供统一的 HTTP 响应封装工具。
//
// @package response
// @file internal/response/response.go
// @description 定义标准化的 JSON 响应格式（包含 Code, Message, Data），并提供成功、分页等常用的辅助方法。
package response

import (
	"opsboard-backend/internal/codes"

	"github.com/gogf/gf/v2/net/ghttp"
)

// Response 统一响应结构 (与 middleware/error_handler.go 中的定义保持一致)
type Response struct {
	Code    int         `json:"code"`
	Message string      `json:"message"`
	Data    interface{} `json:"data,omitempty"`
}

// Success 输出成功响应
func Success(r *ghttp.Request, data interface{}) {
	Json(r, codes.OK.Code(), codes.OK.Message(), data)
}

// Json 输出自定义响应
func Json(r *ghttp.Request, code int, message string, data interface{}) {
	// [Fix]: 不要调用 WriteStatus(http.StatusOK)，因为它会写入 "OK" 字符串到 Body
	r.Response.WriteJson(Response{
		Code:    code,
		Message: message,
		Data:    data,
	})
}

// PageData 分页数据结构
type PageData struct {
	Data       interface{} `json:"data"`
	Total      int         `json:"total"`
	Page       int         `json:"page"`
	Size       int         `json:"size"`
	TotalPages int         `json:"totalPages"`
}

// SuccessWithPage 输出带分页信息的成功响应
func SuccessWithPage(r *ghttp.Request, list interface{}, total, page, size int) {
	totalPages := 0
	if size > 0 {
		totalPages = (total + size - 1) / size
	}
	data := PageData{
		Data:       list,
		Total:      total,
		Page:       page,
		Size:       size,
		TotalPages: totalPages,
	}
	Success(r, data)
}
