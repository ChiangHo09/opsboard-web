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
	"strings"

	"github.com/gogf/gf/v2/database/gdb"
	"github.com/gogf/gf/v2/os/gtime"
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

	count, err := m.Count()
	if err != nil {
		return nil, err
	}
	total = count

	err = m.
		Fields("p.*, c."+dao.Customers.Columns().CustomerName).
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
		Fields("p.*, c."+dao.Customers.Columns().CustomerName).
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

func (s *sProject) UpdateProject(ctx context.Context, id string, updates map[string]interface{}) error {
	var expectedUpdatedAt string
	hasUpdatedAt := false
	if val, ok := updates["updatedAt"]; ok {
		expectedUpdatedAt = gconv.String(val)
		hasUpdatedAt = true
		delete(updates, "updatedAt")
	}

	updates["updated_at"] = gtime.Now()

	return dao.Projects.Transaction(ctx, func(ctx context.Context, tx gdb.TX) error {
		query := dao.Projects.Ctx(ctx).Where(dao.Projects.Columns().ProjectId, id)
		if hasUpdatedAt {
			if expectedUpdatedAt == "" {
				// updated_at 为 NULL（新建记录首次编辑）
				query = query.WhereNull(dao.Projects.Columns().UpdatedAt)
			} else {
				query = query.Where(dao.Projects.Columns().UpdatedAt, expectedUpdatedAt)
			}
		}

		res, err := query.Data(updates).Update()
		if err != nil {
			if strings.Contains(err.Error(), "1062") || strings.Contains(err.Error(), "Duplicate entry") {
				return codes.ProjectAlreadyExists
			}
			return err
		}

		if hasUpdatedAt {
			affected, _ := res.RowsAffected()
			if affected == 0 {
				return codes.OptimisticLockConflict
			}
		}
		return nil
	})
}

func (s *sProject) DeleteProjectByID(ctx context.Context, id string) error {
	return dao.Projects.Transaction(ctx, func(ctx context.Context, tx gdb.TX) error {
		_, err := dao.Projects.Ctx(ctx).Where(dao.Projects.Columns().ProjectId, id).Delete()
		return err
	})
}
