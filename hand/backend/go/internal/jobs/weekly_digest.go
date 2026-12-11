package jobs

import (
	"context"
	"fmt"
)

// HandleWeeklyDigest is the starter implementation of the weeklyDigest
// job (schedule: 0 9 * * 1): every Monday, email each platform Admin a
// one-line digest of platform counts. Parity with the C# starter's
// WeeklyDigestJob.
func HandleWeeklyDigest(ctx context.Context, d *Deps) error {
	if d == nil || d.Store == nil || d.Store.Pool == nil || d.Mailer == nil {
		return nil
	}

	var projectCount, openTasks int64
	if err := d.Store.Pool.QueryRow(ctx,
		`SELECT COUNT(*) FROM projects WHERE deleted_at IS NULL`).Scan(&projectCount); err != nil {
		return err
	}
	if err := d.Store.Pool.QueryRow(ctx,
		`SELECT COUNT(*) FROM work_items WHERE status <> 'done'`).Scan(&openTasks); err != nil {
		return err
	}
	body := fmt.Sprintf("Digest: %d projects, %d open tasks.", projectCount, openTasks)
	if d.Logger != nil {
		d.Logger.Info("weekly digest", "body", body)
	}

	rows, err := d.Store.Pool.Query(ctx, `SELECT email FROM users WHERE role = 'admin'`)
	if err != nil {
		return err
	}
	defer rows.Close()
	for rows.Next() {
		var email string
		if err := rows.Scan(&email); err != nil {
			return err
		}
		if err := d.Mailer.Send(ctx, email, "DomainStarter weekly digest", body); err != nil {
			return err
		}
	}
	return rows.Err()
}
