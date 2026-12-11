package hooks

import (
	"context"

	"domainstarter/internal/domain"
	"domainstarter/internal/store"
)

// MembershipHooks is the starter implementation of domain.MembershipHooks:
// seat limits. A new membership (invite or direct add) is rejected once
// the workspace already holds Subscription.Seats memberships in Active or
// Pending status; pending invites reserve their seat. Parity with the C#
// starter's MembershipService. The checks run inside the write
// transaction (tx), like the generated store contract intends.
type MembershipHooks struct {
	Store *store.Store
}

func (h MembershipHooks) OnBeforeCreate(ctx context.Context, tx domain.DBTX, e *domain.Membership) error {
	var seats int64
	if err := tx.QueryRow(ctx,
		`SELECT seats FROM subscriptions WHERE workspace_id = $1 LIMIT 1`, e.WorkspaceId).Scan(&seats); err != nil {
		// No subscription row yet (workspace still bootstrapping): allow,
		// mirroring the C# hook's found.Count == 0 path.
		return nil
	}

	var taken int64
	if err := tx.QueryRow(ctx,
		`SELECT COUNT(*) FROM memberships WHERE workspace_id = $1 AND status IN ('active', 'pending')`,
		e.WorkspaceId).Scan(&taken); err != nil {
		return nil
	}

	if taken >= seats {
		return &domain.HookError{Message: "Seat limit reached for this plan"}
	}
	return nil
}

func (h MembershipHooks) OnAfterCreate(ctx context.Context, e *domain.Membership) error {
	return nil
}

func (h MembershipHooks) OnBeforeUpdate(ctx context.Context, tx domain.DBTX, e *domain.Membership) error {
	return nil
}

func (h MembershipHooks) OnAfterUpdate(ctx context.Context, e *domain.Membership) error {
	return nil
}

func (h MembershipHooks) OnBeforeDelete(ctx context.Context, tx domain.DBTX, e *domain.Membership) error {
	return nil
}

func (h MembershipHooks) OnAfterDelete(ctx context.Context, e *domain.Membership) error {
	return nil
}
