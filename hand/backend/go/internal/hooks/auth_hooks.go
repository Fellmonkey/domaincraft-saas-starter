package hooks

import (
	"context"

	"domainstarter/internal/domain"
)

// DefaultAuthHooks is the starter implementation of domain.AuthHooks:
// claiming pending workspace invites at registration time. Parity with
// the C# starter's AuthService: every Pending membership for the
// registering email is linked to the new user and activated. The
// generated wiring constructs these hooks without a Store, so the claim
// runs through the shared lazy pool (see shared_store.go). Matching is
// case-insensitive because Go auth normalizes emails to lowercase while
// invites are stored as typed.
type DefaultAuthHooks struct{}

func (DefaultAuthHooks) OnBeforeRegister(ctx context.Context, email string) error {
	return nil
}

func (DefaultAuthHooks) OnAfterRegister(ctx context.Context, user *domain.User) error {
	pool, _, err := hookStore()
	if err != nil {
		return err
	}
	_, err = pool.Exec(ctx,
		`UPDATE memberships SET user_id = $1, status = 'active'
		 WHERE lower(email) = lower($2) AND status = 'pending'`,
		user.Id, user.Email)
	return err
}
