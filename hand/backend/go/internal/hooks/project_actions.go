package hooks

import (
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"net/http"
	"os"
	"strconv"
	"strings"
	"time"

	"domainstarter/internal/domain"
)

// DefaultProjectActionHooks is the starter implementation of the
// stripeWebhook project action, mirroring the C# starter handler:
//   - signed (STRIPE_WEBHOOK_SECRET set): verifies the Stripe-Signature
//     header (t=...,v1=...) over the raw body with a 300s window;
//   - demo (BILLING_MODE=demo, local/docker-compose only): accepts the
//     synthetic events documented in the starter README, gated by the
//     x-domaincraft-demo header matching BILLING_DEMO_SECRET. Fails
//     closed when BILLING_DEMO_SECRET is not set.
//
// Events apply idempotently: every provider event id is persisted as a
// PaymentEvent row first, duplicates short-circuit to success. The
// generated wiring constructs these hooks without a Store, so reads and
// writes go through the shared lazy store (see shared_store.go).
type DefaultProjectActionHooks struct{}

func (DefaultProjectActionHooks) OnStripeWebhook(ctx context.Context, body []byte, headers map[string][]string) (int, any, error) {
	if !verifyStripeSignature(body, headers) {
		return 0, nil, &domain.HookError{Message: "bad signature"}
	}

	var root map[string]any
	if err := json.Unmarshal(body, &root); err != nil {
		return 0, nil, &domain.HookError{Message: "bad payload"}
	}
	eventID, _ := root["id"].(string)
	eventType, _ := root["type"].(string)
	if eventID == "" || eventType == "" {
		return 0, nil, &domain.HookError{Message: "payload needs id and type"}
	}

	data := root
	if nested, ok := root["data"].(map[string]any); ok {
		data = nested
	}
	workspaceID := jsonString(data, "workspaceId")
	if workspaceID == "" {
		workspaceID = jsonString(data, "workspace_id")
	}
	if workspaceID == "" {
		return 0, nil, &domain.HookError{Message: "payload needs data.workspaceId"}
	}

	pool, st, err := hookStore()
	if err != nil {
		return 0, nil, err
	}

	var already bool
	if err := pool.QueryRow(ctx,
		`SELECT EXISTS(SELECT 1 FROM payment_events WHERE stripe_event_id = $1)`, eventID).Scan(&already); err != nil {
		return 0, nil, err
	}
	if already {
		return http.StatusAccepted, nil, nil
	}

	var subID string
	if err := pool.QueryRow(ctx,
		`SELECT id FROM subscriptions WHERE workspace_id = $1 LIMIT 1`, workspaceID).Scan(&subID); err != nil {
		return 0, nil, &domain.HookError{Message: "unknown workspace"}
	}
	sub, err := st.GetSubscription(ctx, subID, nil)
	if err != nil || sub == nil {
		return 0, nil, &domain.HookError{Message: "unknown workspace"}
	}

	switch eventType {
	case "checkout.session.completed", "customer.subscription.updated":
		if planText := jsonString(data, "plan"); planText != "" {
			if plan, ok := domain.ParsePlan(planText); ok {
				sub.Plan = plan
			}
		}
		sub.Status = domain.SubscriptionStatusActive
		end := time.Now().AddDate(0, 0, 30)
		sub.CurrentPeriodEnd = &end
	case "invoice.payment_failed":
		sub.Status = domain.SubscriptionStatusPastDue
	case "customer.subscription.deleted":
		sub.Status = domain.SubscriptionStatusCanceled
	}
	if v := jsonString(data, "customerId"); v != "" {
		sub.StripeCustomerId = &v
	}
	if v := jsonString(data, "subscriptionId"); v != "" {
		sub.StripeSubscriptionId = &v
	}
	if err := st.UpdateSubscription(ctx, sub); err != nil {
		return 0, nil, err
	}

	if err := st.CreatePaymentEvent(ctx, &domain.PaymentEvent{
		StripeEventId: eventID,
		Type:          eventType,
		Payload:       json.RawMessage(body),
	}); err != nil {
		return 0, nil, err
	}
	return http.StatusAccepted, nil, nil
}

func jsonString(m map[string]any, key string) string {
	if v, ok := m[key].(string); ok {
		return v
	}
	return ""
}

func headerValue(headers map[string][]string, name string) string {
	for key, values := range headers {
		if strings.EqualFold(key, name) && len(values) > 0 {
			return values[0]
		}
	}
	return ""
}

func verifyStripeSignature(body []byte, headers map[string][]string) bool {
	if secret := os.Getenv("STRIPE_WEBHOOK_SECRET"); secret != "" {
		header := headerValue(headers, "Stripe-Signature")
		if header == "" {
			return false
		}
		var timestamp, signature string
		for _, part := range strings.Split(header, ",") {
			kv := strings.SplitN(strings.TrimSpace(part), "=", 2)
			if len(kv) != 2 {
				continue
			}
			switch kv[0] {
			case "t":
				timestamp = kv[1]
			case "v1":
				signature = kv[1]
			}
		}
		if timestamp == "" || signature == "" {
			return false
		}
		ts, err := strconv.ParseInt(timestamp, 10, 64)
		if err != nil {
			return false
		}
		now := time.Now().Unix()
		if now-ts > 300 || ts-now > 300 {
			return false
		}
		mac := hmac.New(sha256.New, []byte(secret))
		mac.Write([]byte(timestamp + "."))
		mac.Write(body)
		expected := hex.EncodeToString(mac.Sum(nil))
		return hmac.Equal([]byte(expected), []byte(signature))
	}

	// Demo mode (docker-compose starter preset): unsigned synthetic
	// events, gated by a shared demo secret header. Fail closed when
	// no demo secret is configured — the demo preset alone must never
	// accept unsigned events (same rejection as a bad signature).
	if os.Getenv("BILLING_MODE") == "demo" {
		demoSecret := strings.TrimSpace(os.Getenv("BILLING_DEMO_SECRET"))
		if demoSecret == "" {
			return false
		}
		return hmac.Equal([]byte(headerValue(headers, "x-domaincraft-demo")), []byte(demoSecret))
	}
	return false
}
