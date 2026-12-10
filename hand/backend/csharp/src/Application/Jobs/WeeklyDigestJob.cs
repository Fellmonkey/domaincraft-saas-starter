using DomainStarter.Application.Email;
using DomainStarter.Application.Repositories;
using DomainStarter.Domain.Shared;
using Microsoft.Extensions.Logging;

namespace DomainStarter.Application.Jobs;

/// <summary>
/// Starter implementation: every Monday, email each Admin a one-line digest
/// of platform counts. Hand-written replacement for the generated scaffold.
/// </summary>
public class WeeklyDigestJob
{
    private readonly ILogger<WeeklyDigestJob> _logger;
    private readonly IProjectRepository _projects;
    private readonly IWorkItemRepository _workItems;
    private readonly IUserRepository _users;
    private readonly IEmailService _email;

    public WeeklyDigestJob(
        ILogger<WeeklyDigestJob> logger,
        IProjectRepository projects,
        IWorkItemRepository workItems,
        IUserRepository users,
        IEmailService email)
    {
        _logger = logger ?? throw new ArgumentNullException(nameof(logger));
        _projects = projects ?? throw new ArgumentNullException(nameof(projects));
        _workItems = workItems ?? throw new ArgumentNullException(nameof(workItems));
        _users = users ?? throw new ArgumentNullException(nameof(users));
        _email = email ?? throw new ArgumentNullException(nameof(email));
    }

    public async Task ExecuteAsync(CancellationToken cancellationToken = default)
    {
        var projectCount = await _projects.CountAsync(null, cancellationToken);
        var openTasks = await _workItems.CountAsync(t => t.Status != WorkStatus.Done, cancellationToken);
        var body = $"Digest: {projectCount} projects, {openTasks} open tasks.";
        _logger.LogInformation("Weekly digest: {Body}", body);

        var admins = await _users.FindAsync(u => u.Role == UserRole.Admin, cancellationToken);
        foreach (var admin in admins)
        {
            await _email.SendAsync(admin.Email, "DomainStarter weekly digest", body, cancellationToken);
        }
    }
}
