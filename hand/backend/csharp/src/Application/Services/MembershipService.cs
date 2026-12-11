using DomainStarter.Application.Repositories;
using DomainStarter.Application.Services;
using DomainStarter.Domain.Entities;
using DomainStarter.Domain.Shared;
using Microsoft.Extensions.DependencyInjection;

namespace DomainStarter.Application.Services;

/// <summary>
/// Developer-owned membership customisations for the starter: seat limits.
/// A new membership (invite or direct add) is rejected once the workspace
/// already holds <c>Subscription.Seats</c> memberships in Active or Pending
/// status — pending invites reserve their seat.
/// </summary>
public partial class MembershipService : MembershipServiceBase
{
    public MembershipService(IMembershipRepository repository, IServiceProvider services)
        : base(repository, services) { }

    protected override async Task<HookResult> OnBeforeCreateAsync(Membership entity, CancellationToken ct)
    {
        var subscriptions = Services.GetRequiredService<ISubscriptionRepository>();
        var found = await subscriptions.FindAsync(s => s.WorkspaceId == entity.WorkspaceId, ct);
        if (found.Count == 0)
        {
            return HookResult.Success();
        }

        var memberships = Services.GetRequiredService<IMembershipRepository>();
        var taken = await memberships.CountAsync(
            m => m.WorkspaceId == entity.WorkspaceId
                && (m.Status == MemberStatus.Active || m.Status == MemberStatus.Pending), ct);
        if (taken >= found[0].Seats)
        {
            return HookResult.Fail("Seat limit reached for this plan");
        }

        return HookResult.Success();
    }
}
