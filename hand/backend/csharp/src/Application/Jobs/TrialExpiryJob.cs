using DomainStarter.Application.Repositories;
using DomainStarter.Domain.Shared;
using Microsoft.Extensions.Logging;

namespace DomainStarter.Application.Jobs;

/// <summary>
/// Starter implementation: trialing subscriptions whose period ended move
/// to PastDue (the billing webhook flips them back on payment). Hand-written
/// replacement for the generated scaffold — overlay-copied on generate.
/// </summary>
public class TrialExpiryJob
{
    private readonly ILogger<TrialExpiryJob> _logger;
    private readonly ISubscriptionRepository _subscriptions;

    public TrialExpiryJob(ILogger<TrialExpiryJob> logger, ISubscriptionRepository subscriptions)
    {
        _logger = logger ?? throw new ArgumentNullException(nameof(logger));
        _subscriptions = subscriptions ?? throw new ArgumentNullException(nameof(subscriptions));
    }

    public async Task ExecuteAsync(CancellationToken cancellationToken = default)
    {
        var now = DateTime.UtcNow;
        var expired = await _subscriptions.FindAsync(
            s => s.Status == SubscriptionStatus.Trialing && s.CurrentPeriodEnd != null && s.CurrentPeriodEnd <= now,
            cancellationToken);
        foreach (var sub in expired)
        {
            sub.Status = SubscriptionStatus.PastDue;
            _subscriptions.Update(sub);
            _logger.LogInformation("Subscription {Id} trial expired -> PastDue", sub.Id);
        }
        if (expired.Count > 0)
        {
            await _subscriptions.SaveChangesAsync(cancellationToken);
        }
    }
}
