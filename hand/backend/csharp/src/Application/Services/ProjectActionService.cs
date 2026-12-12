using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using DomainStarter.Application.Repositories;
using DomainStarter.Domain.Entities;
using DomainStarter.Domain.Shared;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;

namespace DomainStarter.Application.Services;

/// <summary>
/// Starter implementation of the `stripeWebhook` project action.
/// Two modes:
///  - signed (default when Billing:WebhookSecret is set): verifies the
///    Stripe `Stripe-Signature` header (t=…,v1=…) over the raw body;
///  - demo (`Billing:Mode=demo`, local/docker-compose only): accepts the
///    synthetic events documented in the starter README, gated by the
///    `x-domaincraft-demo` header matching Billing:DemoSecret. Fails
///    closed when Billing:DemoSecret is not set.
/// Events are applied idempotently: every provider event id is persisted
/// as a PaymentEvent row first, duplicates short-circuit to Success.
/// </summary>
public partial class ProjectActionService : ProjectActionServiceBase
{
    private readonly IServiceProvider _services;
    private readonly IConfiguration _configuration;
    private readonly ILogger<ProjectActionService> _logger;

    public ProjectActionService(IServiceProvider services, IConfiguration configuration, ILogger<ProjectActionService> logger)
    {
        _services = services ?? throw new ArgumentNullException(nameof(services));
        _configuration = configuration ?? throw new ArgumentNullException(nameof(configuration));
        _logger = logger ?? throw new ArgumentNullException(nameof(logger));
    }

    protected override async Task<HookResult> OnStripeWebhookAsync(string rawBody, IReadOnlyDictionary<string, string> headers, CancellationToken ct)
    {
        if (!VerifySignature(rawBody, headers))
        {
            return HookResult.Fail("bad signature");
        }

        JsonDocument doc;
        try { doc = JsonDocument.Parse(rawBody); }
        catch (JsonException) { return HookResult.Fail("bad payload"); }

        using (doc)
        {
            var root = doc.RootElement;
            var eventId = GetString(root, "id");
            var type = GetString(root, "type");
            if (string.IsNullOrEmpty(eventId) || string.IsNullOrEmpty(type))
            {
                return HookResult.Fail("payload needs id and type");
            }

            var paymentEvents = _services.GetRequiredService<IPaymentEventRepository>();
            var already = await paymentEvents.FindAsync(e => e.StripeEventId == eventId, ct);
            if (already.Count > 0)
            {
                _logger.LogInformation("Duplicate webhook event {EventId} ignored", eventId);
                return HookResult.Success();
            }

            var data = root.TryGetProperty("data", out var d) ? d : root;
            var workspaceIdText = GetString(data, "workspaceId") ?? GetString(data, "workspace_id");
            if (!Guid.TryParse(workspaceIdText, out var workspaceId))
            {
                return HookResult.Fail("payload needs data.workspaceId");
            }

            var subscriptions = _services.GetRequiredService<ISubscriptionRepository>();
            var found = await subscriptions.FindAsync(s => s.WorkspaceId == workspaceId, ct);
            if (found.Count == 0)
            {
                return HookResult.Fail("unknown workspace");
            }
            var subscription = found[0];

            switch (type)
            {
                case "checkout.session.completed":
                case "customer.subscription.updated":
                    var planText = GetString(data, "plan");
                    if (!string.IsNullOrEmpty(planText) && Enum.TryParse<Plan>(planText, ignoreCase: true, out var plan))
                    {
                        subscription.Plan = plan;
                    }
                    subscription.Status = SubscriptionStatus.Active;
                    subscription.CurrentPeriodEnd = DateTime.UtcNow.AddDays(30);
                    break;
                case "invoice.payment_failed":
                    subscription.Status = SubscriptionStatus.PastDue;
                    break;
                case "customer.subscription.deleted":
                    subscription.Status = SubscriptionStatus.Canceled;
                    break;
                default:
                    _logger.LogInformation("Unhandled webhook event type {Type}", type);
                    break;
            }
            if (GetString(data, "customerId") is { } customerId) subscription.StripeCustomerId = customerId;
            if (GetString(data, "subscriptionId") is { } subId) subscription.StripeSubscriptionId = subId;
            subscriptions.Update(subscription);

            await paymentEvents.AddAsync(new PaymentEvent
            {
                Id = Guid.NewGuid(),
                StripeEventId = eventId,
                Type = type,
                Payload = JsonDocument.Parse(rawBody),
            }, ct);
            await paymentEvents.SaveChangesAsync(ct);
            return HookResult.Success();
        }
    }

    private bool VerifySignature(string rawBody, IReadOnlyDictionary<string, string> headers)
    {
        var secret = _configuration["Billing:WebhookSecret"];
        if (!string.IsNullOrWhiteSpace(secret))
        {
            if (!headers.TryGetValue("Stripe-Signature", out var header) || string.IsNullOrWhiteSpace(header))
            {
                return false;
            }
            string? timestamp = null, signature = null;
            foreach (var part in header.Split(','))
            {
                var kv = part.Split('=', 2);
                if (kv.Length != 2) continue;
                if (kv[0] == "t") timestamp = kv[1];
                if (kv[0] == "v1") signature = kv[1];
            }
            if (timestamp == null || signature == null) return false;
            if (!long.TryParse(timestamp, out var ts)) return false;
            if (Math.Abs(DateTimeOffset.UtcNow.ToUnixTimeSeconds() - ts) > 300) return false;

            using var hmac = new HMACSHA256(Encoding.UTF8.GetBytes(secret));
            var expected = Convert.ToHexString(hmac.ComputeHash(Encoding.UTF8.GetBytes($"{timestamp}.{rawBody}"))).ToLowerInvariant();
            return CryptographicOperations.FixedTimeEquals(
                Encoding.UTF8.GetBytes(expected), Encoding.UTF8.GetBytes(signature));
        }

        // Demo mode (docker-compose starter preset): unsigned synthetic
        // events, gated by a shared demo secret header. Fail closed when
        // no demo secret is configured — the demo preset alone must never
        // accept unsigned events (same rejection as a bad signature).
        if (_configuration["Billing:Mode"] == "demo")
        {
            var demoSecret = _configuration["Billing:DemoSecret"];
            if (string.IsNullOrWhiteSpace(demoSecret))
            {
                _logger.LogWarning("Billing:Mode=demo but Billing:DemoSecret is not set — rejecting unsigned webhook (fail-closed)");
                return false;
            }
            return headers.TryGetValue("x-domaincraft-demo", out var provided)
                && provided is not null
                && CryptographicOperations.FixedTimeEquals(
                    Encoding.UTF8.GetBytes(provided), Encoding.UTF8.GetBytes(demoSecret));
        }

        return false;
    }

    private static string? GetString(JsonElement element, string property)
        => element.TryGetProperty(property, out var value) && value.ValueKind == JsonValueKind.String
            ? value.GetString()
            : null;
}
