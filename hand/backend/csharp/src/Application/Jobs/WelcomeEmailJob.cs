using DomainStarter.Application.Email;
using DomainStarter.Application.Events;
using DomainStarter.Application.Repositories;
using Microsoft.Extensions.Logging;

namespace DomainStarter.Application.Jobs;

/// <summary>
/// Starter event handler: sends the welcome email for every UserCreated
/// outbox event. Idempotent by construction — a redelivered event re-sends
/// the same welcome mail (acceptable for a welcome email; for strict
/// exactly-once effects, key side effects on the payload id instead).
/// </summary>
public class WelcomeEmailJob
{
    private readonly ILogger<WelcomeEmailJob> _logger;
    private readonly IUserRepository _users;
    private readonly IEmailService _email;

    public WelcomeEmailJob(ILogger<WelcomeEmailJob> logger, IUserRepository users, IEmailService email)
    {
        _logger = logger ?? throw new ArgumentNullException(nameof(logger));
        _users = users ?? throw new ArgumentNullException(nameof(users));
        _email = email ?? throw new ArgumentNullException(nameof(email));
    }

    public async Task ExecuteAsync(UserCreatedEvent evt, CancellationToken cancellationToken = default)
    {
        var userId = evt.Id;
        var user = await _users.GetByIdAsync(userId, cancellationToken);
        if (user == null)
        {
            _logger.LogWarning("WelcomeEmailJob: user {UserId} not found", userId);
            return;
        }

        await _email.SendAsync(
            user.Email,
            "Welcome to DomainStarter",
            $"Hi {user.Name}, your workspace is ready. Sign in to create your first project.",
            cancellationToken);
    }
}
