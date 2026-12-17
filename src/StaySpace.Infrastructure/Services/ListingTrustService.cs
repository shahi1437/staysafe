using Microsoft.EntityFrameworkCore;
using StaySpace.Application.Common.Exceptions;
using StaySpace.Application.Features.Household.DTOs;
using StaySpace.Domain.Entities.Audit;
using StaySpace.Domain.Entities.Community;
using StaySpace.Domain.Entities.Discovery;
using StaySpace.Domain.Enums;
using StaySpace.Infrastructure.Persistence;

namespace StaySpace.Infrastructure.Services;

/// <summary>Keeps listings honest: visitors can report one, and owners confirm now and then that a home is still free.</summary>
public class ListingTrustService
{
    public static readonly TimeSpan AskAfter = TimeSpan.FromDays(14);
    public static readonly TimeSpan HideAfterAsking = TimeSpan.FromDays(14);
    private static readonly string[] Reasons = { "Fake", "Broker", "WrongPrice", "AlreadyRented", "AskedAdvance", "Other" };
    private readonly StaySpaceDbContext _context;

    public ListingTrustService(StaySpaceDbContext context) => _context = context;

    public async Task ReportAsync(Guid userId, ReportListingDto dto, CancellationToken ct = default)
    {
        var home = await _context.Properties.AsNoTracking().FirstOrDefaultAsync(p => p.Id == dto.PropertyId && !p.IsDeleted, ct)
                   ?? throw new NotFoundException("Listing not found.");
        if (home.OwnerId == userId) throw new ValidationException("This is your own listing.");
        var reason = Reasons.FirstOrDefault(r => r == dto.Reason) ?? throw new ValidationException("Please choose a reason.");

        var report = await _context.ListingReports.FirstOrDefaultAsync(r => r.PropertyId == home.Id && r.ReporterId == userId, ct);
        var isNew = report == null || report.Status == "Closed";
        if (report == null)
        {
            report = new ListingReport { PropertyId = home.Id, ReporterId = userId };
            _context.ListingReports.Add(report);
        }
        (report.Reason, report.Details, report.Status, report.UpdatedAt) = (reason, Text.Clip(dto.Details, 500), "Open", DateTime.UtcNow);

        if (isNew)
        {
            var admins = await _context.Users.AsNoTracking().Where(u => u.Role == UserRole.SuperAdmin && u.IsActive && !u.IsDeleted).Select(u => u.Id).ToListAsync(ct);
            foreach (var admin in admins)
                Notify(admin, "Listing reported", $"{home.Title}: {reason}", "/admin/moderation");
        }
        await _context.SaveChangesAsync(ct);
    }

    public async Task<List<ListingReportSummaryDto>> GetOpenReportsAsync(CancellationToken ct = default)
    {
        var rows = await (from r in _context.ListingReports.AsNoTracking()
                          join p in _context.Properties.AsNoTracking() on r.PropertyId equals p.Id
                          where r.Status == "Open" && !p.IsDeleted
                          orderby r.CreatedAt descending
                          select new { Report = r, p.Title, p.Area, p.City, p.IsApproved, OwnerName = p.Owner.FullName }).Take(500).ToListAsync(ct);
        return rows.GroupBy(r => r.Report.PropertyId).Select(g => new ListingReportSummaryDto
        {
            PropertyId = g.Key, Title = g.First().Title, OwnerName = g.First().OwnerName, Area = g.First().Area, City = g.First().City,
            IsApproved = g.First().IsApproved, Count = g.Count(), LatestAt = g.Max(x => x.Report.UpdatedAt ?? x.Report.CreatedAt),
            Reasons = g.Select(x => x.Report.Reason).Distinct().ToList(),
            Details = g.Select(x => x.Report.Details).Where(d => d.Length > 0).Take(5).ToList()
        }).OrderByDescending(r => r.Count).ThenByDescending(r => r.LatestAt).ToList();
    }

    public Task<int> CloseReportsAsync(Guid propertyId, CancellationToken ct = default) =>
        _context.ListingReports.Where(r => r.PropertyId == propertyId && r.Status == "Open")
            .ExecuteUpdateAsync(set => set.SetProperty(r => r.Status, "Closed"), ct);

    public async Task ConfirmAvailableAsync(Guid ownerId, Guid propertyId, CancellationToken ct = default)
    {
        var home = await _context.Properties.FirstOrDefaultAsync(p => p.Id == propertyId && p.OwnerId == ownerId && !p.IsDeleted, ct)
                   ?? throw new NotFoundException("Property not found in your listings.");
        (home.LastConfirmedAt, home.IsActive) = (DateTime.UtcNow, true);
        await _context.SaveChangesAsync(ct);
    }

    /// <summary>
    /// Asks owners of public listings with free places whether they are still free. A listing is hidden only after the
    /// question stayed open for two weeks, and one click brings it back.
    /// </summary>
    public async Task<(int Asked, int Hidden)> CheckFreshnessAsync(DateTime? at = null, CancellationToken ct = default)
    {
        var now = at ?? DateTime.UtcNow;
        var askBefore = now - AskAfter;
        var homes = await _context.Properties
            .Where(p => p.IsApproved && p.IsActive && !p.IsDeleted && (p.LastConfirmedAt ?? p.CreatedAt) < askBefore
                        && p.Rooms.Any(r => r.Seats.Any(s => s.Status == SeatStatus.Available)))
            .OrderBy(p => p.CreatedAt).Take(300).ToListAsync(ct);
        if (homes.Count == 0) return (0, 0);

        static string Url(Guid id) => $"/portal/owner/properties?confirm={id}";
        var urls = homes.Select(p => Url(p.Id)).ToList();
        var questions = (await _context.Notifications.AsNoTracking().Where(n => n.TargetUrl != null && urls.Contains(n.TargetUrl))
                .Select(n => new { n.TargetUrl, n.CreatedAt }).ToListAsync(ct))
            .GroupBy(n => n.TargetUrl!).ToDictionary(g => g.Key, g => g.Max(n => n.CreatedAt));

        var (asked, hidden) = (0, 0);
        foreach (var home in homes)
        {
            var url = Url(home.Id);
            // A question from before the last confirmation was already answered.
            // Columns differ in how they return the time zone, so both sides are brought to UTC before comparing.
            var hasQuestion = questions.TryGetValue(url, out var sentRaw);
            var sentAt = Text.AsUtc(sentRaw);
            var open = hasQuestion && sentAt > Text.AsUtc(home.LastConfirmedAt ?? home.CreatedAt);
            if (!open)
            {
                Notify(home.OwnerId, "বাসাটি কি এখনো খালি? / Still available?",
                    $"{home.Title}: এক ক্লিকে জানান, নাহলে ১৪ দিন পর বিজ্ঞাপনটি লুকানো হবে। / Please confirm, or the listing is hidden in 14 days.", url, now);
                asked++;
            }
            else if (sentAt < now - HideAfterAsking)
            {
                home.IsActive = false;
                Notify(home.OwnerId, "বিজ্ঞাপন লুকানো হয়েছে / Listing hidden",
                    $"{home.Title}: এখনো খালি থাকলে এক ক্লিকে আবার চালু করুন। / Still free? Bring it back with one click.", "/portal/owner/properties", now);
                hidden++;
            }
        }
        await _context.SaveChangesAsync(ct);
        return (asked, hidden);
    }

    public async Task<List<TenancyInviteDto>> GetInvitesAsync(Guid userId, CancellationToken ct = default) =>
        await (from i in _context.TenancyInvites.AsNoTracking()
               join h in _context.TenantOccupancyHistories.AsNoTracking() on i.HistoryId equals h.Id
               join o in _context.Users.AsNoTracking() on i.OwnerId equals o.Id
               where i.TenantUserId == userId && i.Status == "Pending" && h.Status == "Active" && !h.IsDeleted
               orderby i.CreatedAt descending
               select new TenancyInviteDto
               {
                   Id = i.Id, OwnerName = o.FullName, PropertyTitle = h.Property.Title,
                   PropertyAddress = h.Property.Address + ", " + h.Property.Area + ", " + h.Property.City,
                   MonthlyRent = h.MonthlyRent, MoveInDate = h.MoveInDate
               }).Take(20).ToListAsync(ct);

    public async Task AnswerInviteAsync(Guid userId, Guid inviteId, bool accept, CancellationToken ct = default)
    {
        var invite = await _context.TenancyInvites.FirstOrDefaultAsync(i => i.Id == inviteId && i.TenantUserId == userId && i.Status == "Pending", ct)
                     ?? throw new NotFoundException("Request not found.");
        var history = await _context.TenantOccupancyHistories.Include(h => h.Property)
                          .FirstOrDefaultAsync(h => h.Id == invite.HistoryId && h.Status == "Active" && !h.IsDeleted, ct)
                      ?? throw new ValidationException("This tenancy has already ended.");
        var user = await _context.Users.FirstAsync(u => u.Id == userId, ct);

        (invite.Status, invite.UpdatedAt) = (accept ? "Accepted" : "Declined", DateTime.UtcNow);
        if (accept)
        {
            (history.TenantUserId, history.UpdatedAt) = (userId, DateTime.UtcNow);
            if (user.Role == UserRole.Seeker) user.Role = UserRole.Tenant;
            if (history.SeatId is { } seatId)
            {
                var seat = await _context.Seats.FirstOrDefaultAsync(s => s.Id == seatId && s.Status == SeatStatus.Occupied && s.CurrentTenantId == null, ct);
                if (seat != null) seat.CurrentTenantId = userId;
            }
        }
        _context.AuditLogs.Add(new AuditLog
        {
            ActorId = userId, ActorEmail = user.Email, Action = accept ? "TENANCY_INVITE_ACCEPTED" : "TENANCY_INVITE_DECLINED",
            TargetType = "TenantOccupancyHistory", TargetId = history.Id.ToString(), Details = $"{history.Property.Title}"
        });
        Notify(invite.OwnerId, accept ? "ভাড়াটিয়া যুক্ত হয়েছেন / Tenant connected" : "ভাড়াটিয়া অনুরোধ ফিরিয়েছেন / Request declined",
            $"{user.FullName}: {history.Property.Title}", "/portal/owner/tenants");
        await _context.SaveChangesAsync(ct);
    }

    private void Notify(Guid userId, string title, string message, string url, DateTime? at = null) =>
        _context.Notifications.Add(new Notification
        {
            UserId = userId, Title = title, Message = Text.Clip(message, 500), Category = "System", TargetUrl = url, CreatedAt = at ?? DateTime.UtcNow
        });
}
