// @file internal/logic/project/project.go
// @description 项目服务逻辑实现。
// @modification
//   - [Refactor]: 修改 New 函数返回类型为 service.IProject 接口，消除导出函数返回未导出类型的警告。

package project

import (
	"context"
	"opsboard-backend/internal/codes"
	"opsboard-backend/internal/dao"
	"opsboard-backend/internal/model"
	"opsboard-backend/internal/model/entity"
	"opsboard-backend/internal/service"
	"opsboard-backend/utility"
	"strings"

	"github.com/gogf/gf/v2/database/gdb"
	"github.com/gogf/gf/v2/util/gconv"
)

type sProject struct{}

func init() {
	service.RegisterProject(New())
}

func New() service.IProject {
	return &sProject{}
}

func (s *sProject) GetPaginatedProjects(ctx context.Context, page, pageSize int, params model.ProjectSearchParams) (*model.PaginatedProjectsResult, error) {
	var projects []entity.ProjectWithDetails
	var total int

	m := dao.Projects.Ctx(ctx).As("p").
		LeftJoin(dao.Customers.Table()+" c", "p."+dao.Projects.Columns().CustomerId+" = c."+dao.Customers.Columns().CustomerId)

	if params.CustomerID > 0 {
		m = m.Where("p."+dao.Projects.Columns().CustomerId, params.CustomerID)
	}

	if params.ProjectName != "" {
		m = m.WhereLike("p."+dao.Projects.Columns().ProjectName, "%"+params.ProjectName+"%")
	}
	if params.CustomerName != "" {
		m = m.WhereLike("c."+dao.Customers.Columns().CustomerName, "%"+params.CustomerName+"%")
	}
	if params.DeploymentType != "" {
		m = m.Where("p."+dao.Projects.Columns().DeploymentType, params.DeploymentType)
	}
	if params.Keyword != "" {
		m = m.Where("(p."+dao.Projects.Columns().ProjectName+" LIKE ? OR c."+dao.Customers.Columns().CustomerName+" LIKE ?)",
			"%"+params.Keyword+"%", "%"+params.Keyword+"%")
	}

	count, err := m.Count()
	if err != nil {
		return nil, err
	}
	total = count

	err = m.
		LeftJoin(dao.SysCode.Table()+" sc_type", "sc_type.code_type = 'project_deployment_type' AND sc_type.code_value = p."+dao.Projects.Columns().DeploymentType).
		Fields("p.*, c."+dao.Customers.Columns().CustomerName+", sc_type.code_label as deployment_type_name").
		Page(page, pageSize).
		Order("p." + dao.Projects.Columns().CreatedAt + " DESC").
		Scan(&projects)

	if err != nil {
		return nil, err
	}

	if projects == nil {
		projects = make([]entity.ProjectWithDetails, 0)
	}

	return &model.PaginatedProjectsResult{
		Total: total,
		Data:  projects,
	}, nil
}

func (s *sProject) GetProjectByID(ctx context.Context, id string) (*entity.ProjectWithDetails, error) {
	var project entity.ProjectWithDetails
	err := dao.Projects.Ctx(ctx).As("p").
		LeftJoin(dao.Customers.Table()+" c", "p."+dao.Projects.Columns().CustomerId+" = c."+dao.Customers.Columns().CustomerId).
		LeftJoin(dao.SysCode.Table()+" sc_type", "sc_type.code_type = 'project_deployment_type' AND sc_type.code_value = p."+dao.Projects.Columns().DeploymentType).
		Fields("p.*, c."+dao.Customers.Columns().CustomerName+", sc_type.code_label as deployment_type_name").
		Where("p."+dao.Projects.Columns().ProjectId, id).
		Scan(&project)

	if err != nil {
		return nil, err
	}

	if project.ProjectId == 0 {
		return nil, codes.ProjectNotFound
	}

	return &project, nil
}

func (s *sProject) CreateProject(ctx context.Context, project *entity.Projects) error {
	return dao.Projects.Transaction(ctx, func(ctx context.Context, tx gdb.TX) error {
		_, err := dao.Projects.Ctx(ctx).Data(project).OmitEmpty().Insert()
		if err != nil {
			if strings.Contains(err.Error(), "1062") || strings.Contains(err.Error(), "Duplicate entry") {
				return codes.ProjectAlreadyExists
			}
			return err
		}
		return nil
	})
}

func (s *sProject) UpdateProject(ctx context.Context, id string, updates map[string]interface{}) (int, error) {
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
	err := dao.Projects.Transaction(ctx, func(ctx context.Context, tx gdb.TX) error {
		query, locked := utility.ApplyVersionLock(
			dao.Projects.Ctx(ctx).Where(dao.Projects.Columns().ProjectId, id),
			dao.Projects.Columns().Version, clientVersion,
		)

		res, err := query.Data(updates).Update()
		if err != nil {
			if strings.Contains(err.Error(), "1062") || strings.Contains(err.Error(), "Duplicate entry") {
				return codes.ProjectAlreadyExists
			}
			return err
		}

		if err := utility.AssertVersionAffected(res, locked); err != nil {
			return err
		}
		result = newVersion
		return nil
	})
	return result, err
}

func (s *sProject) DeleteProjectByID(ctx context.Context, id string) error {
	return dao.Projects.Transaction(ctx, func(ctx context.Context, tx gdb.TX) error {
		_, err := dao.Projects.Ctx(ctx).Where(dao.Projects.Columns().ProjectId, id).Delete()
		return err
	})
}
