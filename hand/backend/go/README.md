# Go backend hand layer

The Go combo intentionally ships **no overlay**: `go-rest` generation
scaffolds its own developer-owned files (`overwrite: false`) — entity
hooks in `internal/hooks/<entity>_hooks.go`, auth hooks in
`internal/hooks/auth_hooks.go`, project-action hooks in
`internal/hooks/project_actions.go`, and one file per job in
`internal/jobs/`. Those generated scaffolds ARE the Go hand layer;
regeneration never overwrites them.

The C# hand layer's feature logic (plan limits, workspace bootstrap on
registration, Stripe webhook handler, trial-expiry/digest jobs) is not
ported here yet — implement the Go equivalents inside the generated
scaffolds when you need them, or record your versions in this
directory as an overlay (the scripts copy `hand/backend/go/*` over the
generated tree when files exist).
