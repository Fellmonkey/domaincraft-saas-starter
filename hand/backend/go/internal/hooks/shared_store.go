package hooks

import (
	"context"
	"fmt"
	"os"
	"strings"
	"sync"

	"github.com/jackc/pgx/v5/pgxpool"

	"domainstarter/internal/store"
)

// The generated app wiring constructs the auth and project-action hooks
// empty (no Store), unlike the entity hooks. Those two starter
// implementations therefore share this lazy pool/store pair, built from
// the same DATABASE_URL the generated config resolves. One pool for the
// process; a failed first connect is cached and reported to every caller.
var (
	sharedOnce  sync.Once
	sharedPool  *pgxpool.Pool
	sharedStore *store.Store
	sharedErr   error
)

func hookStore() (*pgxpool.Pool, *store.Store, error) {
	sharedOnce.Do(func() {
		url := strings.TrimSpace(os.Getenv("DATABASE_URL"))
		if url == "" && os.Getenv("APP_ENV") == "development" {
			// Mirrors the generated config's baked-in development default.
			url = "postgres://postgres:postgres@localhost:5432/domain_starter?sslmode=disable"
		}
		if url == "" {
			sharedErr = fmt.Errorf("DATABASE_URL is not set (hook store unavailable)")
			return
		}
		pool, err := pgxpool.New(context.Background(), url)
		if err != nil {
			sharedErr = err
			return
		}
		sharedPool = pool
		sharedStore = store.New(pool)
	})
	return sharedPool, sharedStore, sharedErr
}
