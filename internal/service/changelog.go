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
	IChangelog interface {
		GetPaginatedChangelogs(ctx context.Context, page int, pageSize int, searchParams *model.ChangelogSearchParams) (*model.PaginatedChangelogsResult, error)
		GetChangelogByID(ctx context.Context, id string) (*entity.ChangelogWithDetails, error)
		CreateChangelog(ctx context.Context, changelog *entity.Changelogs) error
		UpdateChangelog(ctx context.Context, id string, updates map[string]interface{}, clientVersion *int) (int, error)
		DeleteChangelogByID(ctx context.Context, id string) error
		MarkChangelogAsCompleted(ctx context.Context, id string) error
		MarkChangelogAsPending(ctx context.Context, id string) error
		GetChangelogStatsByDay(ctx context.Context, startTime string, endTime string) ([]model.DayCount, error)
	}
)

var (
	localChangelog IChangelog
)

func Changelog() IChangelog {
	if localChangelog == nil {
		panic("implement not found for interface IChangelog, forgot register?")
	}
	return localChangelog
}

func RegisterChangelog(i IChangelog) {
	localChangelog = i
}
