# Go backend hand layer

The generate scripts overlay this directory onto the generated `go-rest`
tree after every generation, mirroring the C# hand layer. The hooks port
the starter's business rules from `hand/backend/csharp/`:

- `internal/hooks/workspace_hooks.go` — a new workspace gets its owner's
  Active membership and a Free subscription (5 seats).
- `internal/hooks/membership_hooks.go` — seat limits on invites
  (pending invites reserve a seat), checked inside the write transaction.
- `internal/hooks/project_hooks.go` — plan limits on active projects
  (Free 3, Pro 50, Team unlimited), also inside the transaction.
- `internal/hooks/auth_hooks.go` — pending invites are claimed
  (linked + activated) when the invited user registers.
- `internal/hooks/project_actions.go` — the `stripeWebhook` receiver:
  Stripe-Signature verification when `STRIPE_WEBHOOK_SECRET` is set,
  idempotent `PaymentEvent` recording, plan/status flips. Demo mode
  (`BILLING_MODE=demo`, enabled by the included compose override)
  accepts unsigned synthetic events locally.
- `internal/hooks/shared_store.go` — the generated app wiring constructs
  auth and project-action hooks without a Store, so those two share a
  lazy pool built from the same `DATABASE_URL` the generated config
  resolves. Entity hooks use their wired `Store` field as intended.
- `internal/jobs/` — `trialExpiry` (trialing → past_due), `weeklyDigest`
  (Monday admin counts) and `welcomeEmail` (UserCreated handler),
  matching the C# jobs.

Schema evolution is unchanged from the generated bridge: additive sync on
boot (new tables/columns land automatically); column type changes and
drops stay manual goose migrations. `--migrate` does not apply to
go-rest (no `migrations:` block); migrations run on boot.
