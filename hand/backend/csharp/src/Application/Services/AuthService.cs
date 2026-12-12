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
        // Normalise both sides (Trim + lower-invariant) so an invite stored
        // with different casing/whitespace still matches the registering
        // email. The comparison runs in memory over the Pending rows:
        // FindAsync hands the predicate to EF Core, and Npgsql does not
        // translate ToLowerInvariant() inside a query predicate.
        var pending = await memberships.FindAsync(
            m => m.Status == MemberStatus.Pending, ct);
        pending = pending
            .Where(m => m.Email.Trim().ToLowerInvariant() == entity.Email.Trim().ToLowerInvariant())
            .ToList();
        foreach (var invite in pending)
        {
            invite.UserId = entity.Id;
            invite.Status = MemberStatus.Active;
            memberships.Update(invite);
        }
        return HookResult.Success();
    }
}
