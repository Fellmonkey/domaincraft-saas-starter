#!/usr/bin/env bash
# Generate one stack combination from the canonical domain.yaml, then
# overlay the hand-written layer for that combination.
#
#   ./scripts/generate.sh [backend] [frontend]     (defaults: csharp react)
#   DOMAINCRAFT=/path/to/domaincraft ./scripts/generate.sh go react
#
# Backend axis:  csharp (ASP.NET Core + EF Core), go (net/http + pgx).
# Frontend axis: react (typed client + hooks library), vue (typed client +
# composables library, generated layer only — no hand screens yet), admin
# (alpine admin panel generated alongside the backend), none (API only).
set -euo pipefail

BACKEND="${1:-csharp}"
FRONTEND="${2:-react}"
DOMAINCRAFT="${DOMAINCRAFT:-domaincraft}"
OUTPUT_ROOT="${OUTPUT_ROOT:-out}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
DOMAIN="$ROOT/domain.yaml"

case "$BACKEND" in
  csharp) BACKEND_BRIDGE="csharp-rest" ;;
  go) BACKEND_BRIDGE="go-rest" ;;
  *) echo "unknown backend '$BACKEND' (supported: csharp, go)" >&2; exit 2 ;;
esac
case "$FRONTEND" in
  react) FRONTEND_BRIDGE="react-rest" ;;
  vue) FRONTEND_BRIDGE="vue-rest" ;;
  admin|none) FRONTEND_BRIDGE="" ;;
  *) echo "unknown frontend '$FRONTEND' (supported: react, vue, admin, none)" >&2; exit 2 ;;
esac

"$DOMAINCRAFT" validate --domain "$DOMAIN"

BACKEND_OUT="$OUTPUT_ROOT/backend"
ADMIN_FLAG=()
if [ "$FRONTEND" = "admin" ] && [ "$BACKEND" = "csharp" ]; then
  ADMIN_FLAG=(--admin admin-alpine)
fi
"$DOMAINCRAFT" generate --domain "$DOMAIN" --bridge "$BACKEND_BRIDGE" \
  --output "$BACKEND_OUT" --non-interactive "${ADMIN_FLAG[@]}"

if [ "$FRONTEND" = "admin" ] && [ "$BACKEND" = "go" ]; then
  # The bridge's targets are admin/... relative to the output root, so
  # generate into OUTPUT_ROOT itself: the panel lands in
  # $OUTPUT_ROOT/admin (matching the csharp layout backend/admin).
  "$DOMAINCRAFT" generate --domain "$DOMAIN" --bridge admin-alpine \
    --output "$OUTPUT_ROOT" --non-interactive
fi

if [ -n "$FRONTEND_BRIDGE" ]; then
  "$DOMAINCRAFT" generate --domain "$DOMAIN" --bridge "$FRONTEND_BRIDGE" \
    --output "$OUTPUT_ROOT/frontend" --non-interactive
fi

overlay_hand() {
  local hand_dir="$1" target_dir="$2"
  [ -d "$hand_dir" ] || return 0
  [ -d "$target_dir" ] || return 0
  (cd "$hand_dir" && find . -type f ! -name 'README.md' ! -name '.gitkeep' -print0) |
    while IFS= read -r -d '' rel; do
      echo "overlay: ${rel#./}"
      mkdir -p "$target_dir/$(dirname "$rel")"
      cp "$hand_dir/$rel" "$target_dir/$rel"
    done
}

overlay_hand "$ROOT/hand/backend/$BACKEND" "$BACKEND_OUT"
# No-op when hand/frontend/<stack>/ does not exist yet (vue: generated
# data layer only) or when no frontend output was generated (admin/none).
overlay_hand "$ROOT/hand/frontend/$FRONTEND" "$OUTPUT_ROOT/frontend"

echo "Generated backend=$BACKEND frontend=$FRONTEND into $OUTPUT_ROOT"
echo "Run the backend with: docker compose -f $BACKEND_OUT/docker-compose.yml -f $BACKEND_OUT/docker-compose.override.yml up -d --build"
if [ "$FRONTEND" = "admin" ]; then
  echo "Admin panel (admin-ui service): http://localhost:3000"
fi
