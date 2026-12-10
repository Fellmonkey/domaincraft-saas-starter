using DomainStarter.Application.Repositories;
using DomainStarter.Application.Security;
using DomainStarter.Application.Services;
using DomainStarter.Domain.Entities;
using DomainStarter.Domain.Shared;
using Microsoft.Extensions.DependencyInjection;

namespace DomainStarter.Application.Services;

/// <summary>
/// Developer-owned auth customisations for the starter: claiming pending
/// workspace invites at registration time. Hand-written (overlay-copied over
/// the generated scaffold on every generate).
/// </summary>
public partial class AuthService : AuthServiceBase
{
    public AuthService(IUserRepository repository, IPasswordHasher passwordHasher, IServiceProvider services)
        : base(repository, passwordHasher, services) { }

    /// <summary>
    /// Claims every Pending membership invite for the registering email:
    /// links it to the new user and activates it. Runs before the user row
    /// is saved (the generated registration assigns the id first); the
    /// tracked membership mutations flush together with the user insert in
    /// the same SaveChanges/transaction — no separate save here.
    /// </summary>
    protected override async Task<HookResult> OnBeforeRegisterAsync(User entity, CancellationToken ct)
    {
        var memberships = Services.GetRequiredService<IMembershipRepository>();
        var pending = await memberships.FindAsync(
            m => m.Email == entity.Email && m.Status == MemberStatus.Pending, ct);
        foreach (var invite in pending)
        {
            invite.UserId = entity.Id;
            invite.Status = MemberStatus.Active;
            memberships.Update(invite);
        }
        return HookResult.Success();
    }
}
