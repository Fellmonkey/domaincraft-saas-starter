package hooks

import (
	"context"

	"domainstarter/internal/domain"
	"domainstarter/internal/store"
)

// WorkspaceHooks is the starter implementation of domain.WorkspaceHooks:
// a new workspace immediately gets its owner's Active membership and a
// Free subscription (5 seats, matching the landing plan card), so
// read-scope and billing have rows to work with. Parity with the C#
// starter's WorkspaceService: OnAfterCreate runs after commit, errors
// are logged by the framework, not returned to the caller.
type WorkspaceHooks struct {
	Store *store.Store
}

func (h WorkspaceHooks) OnBeforeCreate(ctx context.Context, tx domain.DBTX, e *domain.Workspace) error {
	return nil
}

func (h WorkspaceHooks) OnAfterCreate(ctx context.Context, e *domain.Workspace) error {
	owner, err := h.Store.GetUser(ctx, e.OwnerId, nil)
	if err != nil {
		return err
	}
	if owner == nil {
		return nil
	}

	ownerID := e.OwnerId
	if err := h.Store.CreateMembership(ctx, &domain.Membership{
		WorkspaceId: e.Id,
		UserId:      &ownerID,
		Email:       owner.Email,
		Role:        domain.WorkspaceRoleOwner,
		Status:      domain.MemberStatusActive,
	}); err != nil {
		return err
	}

	return h.Store.CreateSubscription(ctx, &domain.Subscription{
		WorkspaceId: e.Id,
		Plan:        domain.PlanFree,
		Status:      domain.SubscriptionStatusActive,
		Seats:       5, // Free plan seat allowance (matches the landing plan card)
	})
}

func (h WorkspaceHooks) OnBeforeUpdate(ctx context.Context, tx domain.DBTX, e *domain.Workspace) error {
	return nil
}

func (h WorkspaceHooks) OnAfterUpdate(ctx context.Context, e *domain.Workspace) error {
	return nil
}

func (h WorkspaceHooks) OnBeforeDelete(ctx context.Context, tx domain.DBTX, e *domain.Workspace) error {
	return nil
}

func (h WorkspaceHooks) OnAfterDelete(ctx context.Context, e *domain.Workspace) error {
	return nil
}
