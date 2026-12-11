package hooks

import (
	"context"
	"fmt"

	"domainstarter/internal/domain"
	"domainstarter/internal/store"
)

// ProjectHooks is the starter implementation of domain.ProjectHooks: plan
// limits on active projects per workspace (Free 3, Pro 50, Team
// unlimited). The plan comes from the workspace's Subscription row
// (created with the workspace); only Active creations consume a slot.
// Parity with the C# starter's ProjectService.
type ProjectHooks struct {
	Store *store.Store
}

func (h ProjectHooks) OnBeforeCreate(ctx context.Context, tx domain.DBTX, e *domain.Project) error {
	if e.Status != domain.ProjectStatusActive {
		return nil
	}

	var planWire string
	if err := tx.QueryRow(ctx,
		`SELECT plan FROM subscriptions WHERE workspace_id = $1 LIMIT 1`, e.WorkspaceId).Scan(&planWire); err != nil {
		return nil // no subscription row yet: allow (mirrors the C# hook)
	}

	var limit int64
	switch planWire {
	case "free":
		limit = 3
	case "pro":
		limit = 50
	default: // team and anything else: unlimited
		return nil
	}

	var active int64
	if err := tx.QueryRow(ctx,
		`SELECT COUNT(*) FROM projects WHERE workspace_id = $1 AND status = 'active' AND deleted_at IS NULL`,
		e.WorkspaceId).Scan(&active); err != nil {
		return nil
	}
	if active >= limit {
		planName := planWire
		if plan, ok := domain.ParsePlan(planWire); ok {
			planName = plan.MemberName()
		}
		return &domain.HookError{Message: fmt.Sprintf(
			"Plan limit reached: %s allows %d active projects per workspace", planName, limit)}
	}
	return nil
}

func (h ProjectHooks) OnAfterCreate(ctx context.Context, e *domain.Project) error {
	return nil
}

func (h ProjectHooks) OnBeforeUpdate(ctx context.Context, tx domain.DBTX, e *domain.Project) error {
	return nil
}

func (h ProjectHooks) OnAfterUpdate(ctx context.Context, e *domain.Project) error {
	return nil
}

func (h ProjectHooks) OnBeforeDelete(ctx context.Context, tx domain.DBTX, e *domain.Project) error {
	return nil
}

func (h ProjectHooks) OnAfterDelete(ctx context.Context, e *domain.Project) error {
	return nil
}
