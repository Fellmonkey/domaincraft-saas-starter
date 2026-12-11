package jobs

import (
	"context"
)

// HandleTrialExpiry is the starter implementation of the trialExpiry job
// (schedule: 0 3 * * *): trialing subscriptions whose period ended move
// to PastDue (the billing webhook flips them back on payment). Parity
// with the C# starter's TrialExpiryJob, expressed as one UPDATE.
func HandleTrialExpiry(ctx context.Context, d *Deps) error {
	if d == nil || d.Store == nil || d.Store.Pool == nil {
		return nil
	}
	tag, err := d.Store.Pool.Exec(ctx,
		`UPDATE subscriptions SET status = 'past_due', updated_at = now()
		 WHERE status = 'trialing' AND current_period_end IS NOT NULL AND current_period_end <= now()`)
	if err != nil {
		return err
	}
	if d.Logger != nil && tag.RowsAffected() > 0 {
		d.Logger.Info("trial expiry moved subscriptions to past_due", "count", tag.RowsAffected())
	}
	return nil
}
