// ================================================================================
// Code generated and maintained by GoFrame CLI tool. DO NOT EDIT.
// You can delete these comments if you wish manually maintain this interface file.
// ================================================================================

package service

import (
	"context"
	"opsboard-backend/internal/model"
	"opsboard-backend/internal/model/entity"
)

type (
	IProject interface {
		GetPaginatedProjects(ctx context.Context, page int, pageSize int, params model.ProjectSearchParams) (*model.PaginatedProjectsResult, error)
		GetProjectByID(ctx context.Context, id string) (*entity.ProjectWithDetails, error)
		CreateProject(ctx context.Context, project *entity.Projects) error
		UpdateProject(ctx context.Context, id string, updates map[string]interface{}) (int, error)
		DeleteProjectByID(ctx context.Context, id string) error
	}
)

var (
	localProject IProject
)

func Project() IProject {
	if localProject == nil {
		panic("implement not found for interface IProject, forgot register?")
	}
	return localProject
}

func RegisterProject(i IProject) {
	localProject = i
}
