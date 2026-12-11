package jobs

import (
	"context"
	"fmt"

	"domainstarter/internal/events"
)

// HandleWelcomeEmail is the starter implementation of the welcomeEmail
// event job (on_event: UserCreated): sends the welcome email for every
// UserCreated event. Idempotent by construction: a redelivered event
// re-sends the same welcome mail (acceptable for a welcome email; for
// strict exactly-once effects, key side effects on the payload id
// instead). Parity with the C# starter's WelcomeEmailJob.
func HandleWelcomeEmail(ctx context.Context, evt events.UserCreatedEvent, d *Deps) error {
	if d == nil || d.Store == nil || d.Mailer == nil {
		return nil
	}
	user, err := d.Store.GetUser(ctx, evt.Id, nil)
	if err != nil || user == nil {
		if d.Logger != nil {
			d.Logger.Warn("welcome email: user not found", "user", evt.Id)
		}
		return nil
	}
	return d.Mailer.Send(ctx, user.Email, "Welcome to DomainStarter",
		fmt.Sprintf("Hi %s, your workspace is ready. Sign in to create your first project.", user.Name))
}
