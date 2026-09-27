// Package v1 项目模块 API 协议定义。
//
// @package v1
// @file api/project/v1/project.go
// @description 定义项目资源的列表检索、生命周期管理及与客户关联关系的协议结构。
package v1

import (
	"opsboard-backend/internal/model/entity"

	"github.com/gogf/gf/v2/frame/g"
)

type GetProjectListReq struct {
	g.Meta         `path:"/projects/list" method:"get" tags:"Project" summary:"获取项目列表"`
	Page           int    `json:"page" d:"1" v:"min:1#页码必须大于0"`
	PageSize       int    `json:"pageSize" d:"10" v:"min:1#每页数量必须大于0"`
	CustomerID     uint   `json:"customerId"`
	CustomerName   string `json:"customerName"`
	ProjectName    string `json:"projectName"`
	DeploymentType string `json:"deploymentType"`
	Keyword        string `json:"keyword"`
}

type GetProjectListRes struct {
	Total int                         `json:"total"`
	Data  []entity.ProjectWithDetails `json:"data"`
}

type GetProjectByIDReq struct {
	g.Meta `path:"/projects/:id" method:"get" tags:"Project" summary:"获取项目详情"`
	ID     string `json:"id" v:"required#项目ID不能为空"`
}

type GetProjectByIDRes struct {
	*entity.ProjectWithDetails
}

// CreateProjectReq 创建项目请求
type CreateProjectReq struct {
	g.Meta         `path:"/projects" method:"post" tags:"Project" summary:"创建项目"`
	ProjectName    string `json:"projectName" v:"required#项目名称不能为空"`
	CustomerId     string `json:"customerId" v:"required#所属客户不能为空"`
	DeploymentType string `json:"deploymentType" v:"required#部署类型不能为空"`
	Description    string `json:"description"`
}

type CreateProjectRes struct {
	*entity.Projects
}

// UpdateProjectReq 更新项目请求
type UpdateProjectReq struct {
	g.Meta         `path:"/projects/:id" method:"put" tags:"Project" summary:"更新项目"`
	ID             string `json:"id" v:"required#项目ID不能为空"`
	ProjectName    string `json:"projectName" v:"required#项目名称不能为空"`
	CustomerId     string `json:"customerId" v:"required#所属客户不能为空"`
	DeploymentType string `json:"deploymentType" v:"required#部署类型不能为空"`
	Description    string `json:"description"`
	Version        *int   `json:"version"`
}

type UpdateProjectRes struct {
	// 保存后的新版本号（version），前端需用它覆盖本地版本，否则下次保存会误报乐观锁冲突
	Version int `json:"version"`
}

type DeleteProjectReq struct {
	g.Meta `path:"/projects/:id" method:"delete" tags:"Project" summary:"删除项目"`
	ID     string `json:"id" v:"required#项目ID不能为空"`
}

type DeleteProjectRes struct{}
