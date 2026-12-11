using DomainStarter.Application.Events;
using DomainStarter.Application.Repositories;
using DomainStarter.Application.Services;
using DomainStarter.Domain.Entities;
using DomainStarter.Domain.Shared;
using Microsoft.Extensions.DependencyInjection;

namespace DomainStarter.Application.Services;

/// <summary>
/// Developer-owned project customisations for the starter: plan limits on
/// active projects per workspace (Free 3, Pro 50, Team unlimited). The plan
/// comes from the workspace's Subscription row (created with the workspace);
/// only Active creations consume a slot.
/// </summary>
public partial class ProjectService : ProjectServiceBase
{
    public ProjectService(IProjectRepository repository, IServiceProvider services, IEventPublisher eventPublisher)
        : base(repository, services, eventPublisher) { }

    protected override async Task<HookResult> OnBeforeCreateAsync(Project entity, CancellationToken ct)
    {
        if (entity.Status != ProjectStatus.Active)
        {
            return HookResult.Success();
        }

        var subscriptions = Services.GetRequiredService<ISubscriptionRepository>();
        var found = await subscriptions.FindAsync(s => s.WorkspaceId == entity.WorkspaceId, ct);
        if (found.Count == 0)
        {
            return HookResult.Success();
        }

        var plan = found[0].Plan;
        int? limit = plan switch
        {
            Plan.Free => 3,
            Plan.Pro => 50,
            _ => null,
        };
        if (limit == null)
        {
            return HookResult.Success();
        }

        var projects = Services.GetRequiredService<IProjectRepository>();
        var active = await projects.CountAsync(
            p => p.WorkspaceId == entity.WorkspaceId && p.Status == ProjectStatus.Active, ct);
        if (active >= limit.Value)
        {
            return HookResult.Fail($"Plan limit reached: {plan} allows {limit.Value} active projects per workspace");
        }

        return HookResult.Success();
    }
}
