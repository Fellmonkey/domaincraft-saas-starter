using DomainStarter.Application.Repositories;
using DomainStarter.Application.Services;
using DomainStarter.Domain.Entities;
using DomainStarter.Domain.Shared;
using Microsoft.Extensions.DependencyInjection;

namespace DomainStarter.Application.Services;

/// <summary>
/// Developer-owned workspace customisations for the starter: a new
/// workspace immediately gets its owner's Active membership and a Free
/// subscription, so read-scope and billing have rows to work with.
/// </summary>
public partial class WorkspaceService : WorkspaceServiceBase
{
    public WorkspaceService(IWorkspaceRepository repository, IServiceProvider services)
        : base(repository, services) { }

    protected override async Task OnAfterCreateAsync(Workspace entity, CancellationToken ct)
    {
        var users = Services.GetRequiredService<IUserRepository>();
        var owner = await users.GetByIdAsync(entity.OwnerId, ct);
        if (owner == null)
        {
            return;
        }

        var memberships = Services.GetRequiredService<IMembershipRepository>();
        await memberships.AddAsync(new Membership
        {
            Id = Guid.NewGuid(),
            WorkspaceId = entity.Id,
            UserId = entity.OwnerId,
            Email = owner.Email,
            Role = WorkspaceRole.Owner,
            Status = MemberStatus.Active,
        }, ct);

        var subscriptions = Services.GetRequiredService<ISubscriptionRepository>();
        await subscriptions.AddAsync(new Subscription
        {
            Id = Guid.NewGuid(),
            WorkspaceId = entity.Id,
            Plan = Plan.Free,
            Status = SubscriptionStatus.Active,
            Seats = 5, // Free plan seat allowance (matches the landing plan card)
        }, ct);

        await memberships.SaveChangesAsync(ct);
    }
}
