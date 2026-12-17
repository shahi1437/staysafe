using System.Globalization;
using System.Security.Cryptography;
using Microsoft.EntityFrameworkCore;
using StaySpace.Application.Common.Exceptions;
using StaySpace.Application.Features.Household.DTOs;
using StaySpace.Domain.Entities.Community;
using StaySpace.Domain.Entities.Discovery;
using StaySpace.Domain.Enums;
using StaySpace.Infrastructure.Persistence;

namespace StaySpace.Infrastructure.Services;

/// <summary>Living in a home: rules, notices, the repair book, the family's link and the moving plan.</summary>
public class HomeLifeService
{
    private const int MaxNoticesPerDay = 10;
    private static readonly int[] ReminderDays = { 30, 14, 7, 3, 1 };
    private readonly StaySpaceDbContext _context;

    public HomeLifeService(StaySpaceDbContext context) => _context = context;

    // ---- What a visitor may know before calling ----

    public async Task<HomeFactsDto> GetFactsAsync(Guid propertyId, CancellationToken ct = default)
    {
        if (!await _context.Properties.AnyAsync(p => p.Id == propertyId && p.IsApproved && !p.IsDeleted, ct))
            throw new NotFoundException("Property not found.");
        var changes = await _context.RentChanges.AsNoTracking().Where(r => r.PropertyId == propertyId).OrderByDescending(r => r.CreatedAt).Take(12).ToListAsync(ct);
        return new HomeFactsDto(await GetRulesAsync(propertyId, ct), changes.Select(r => new RentChangeDto(r.OldRent, r.NewRent, Text.AsUtc(r.CreatedAt))).ToList());
    }

    public async Task SaveRulesAsync(Guid ownerId, Guid propertyId, HouseRulesDto dto, CancellationToken ct = default)
    {
        if (!await RequireHomeAsync(ownerId, propertyId, ct)) throw new ValidationException("Only the owner can change the house rules.");
        var gate = (dto.GateClosesAt ?? string.Empty).Trim();
        if (gate.Length > 0 && !TimeOnly.TryParseExact(gate, "HH:mm", CultureInfo.InvariantCulture, DateTimeStyles.None, out _))
            throw new ValidationException("গেট বন্ধের সময় ঠিকভাবে দিন। / Please enter a valid time.");

        var rules = await _context.HouseRules.FirstOrDefaultAsync(r => r.PropertyId == propertyId, ct);
        if (rules == null)
        {
            rules = new HouseRules { PropertyId = propertyId };
            _context.HouseRules.Add(rules);
        }
        (rules.Bachelors, rules.Guests, rules.Cooking, rules.Pets, rules.Smoking) =
            (Answer(dto.Bachelors), Answer(dto.Guests), Answer(dto.Cooking), Answer(dto.Pets), Answer(dto.Smoking));
        (rules.GateClosesAt, rules.Note, rules.UpdatedAt) = (gate, Text.Clip(dto.Note, 300), DateTime.UtcNow);
        await _context.SaveChangesAsync(ct);
    }

    private static string Answer(string? value) => value is "Yes" or "No" ? value : "Ask";

    private async Task<HouseRulesDto?> GetRulesAsync(Guid propertyId, CancellationToken ct) =>
        await _context.HouseRules.AsNoTracking().FirstOrDefaultAsync(r => r.PropertyId == propertyId, ct) is { } r
            ? new HouseRulesDto(r.Bachelors, r.Guests, r.Cooking, r.Pets, r.Smoking, r.GateClosesAt, r.Note)
            : null;

    // ---- Owner and residents ----

    public async Task<List<MyHomeDto>> GetMyHomesAsync(Guid userId, CancellationToken ct = default)
    {
        var lived = await LivedInAsync(userId, ct);
        var homes = await _context.Properties.AsNoTracking().Where(p => !p.IsDeleted && (p.OwnerId == userId || lived.Contains(p.Id)))
            .OrderBy(p => p.CreatedAt).Select(p => new { p.Id, p.Title, p.Address, p.Area, p.OwnerId }).Take(200).ToListAsync(ct);
        return homes.Select(p => new MyHomeDto(p.Id, p.Title, $"{p.Address}, {p.Area}", p.OwnerId == userId)).ToList();
    }

    public async Task<HomeBoardDto> GetBoardAsync(Guid userId, Guid propertyId, CancellationToken ct = default)
    {
        var isOwner = await RequireHomeAsync(userId, propertyId, ct);
        var now = DateTime.UtcNow;
        var notices = await _context.HomeNotices.AsNoTracking().Where(n => n.PropertyId == propertyId && !n.IsDeleted && n.EndsAt > now)
            .OrderByDescending(n => n.CreatedAt).Take(30).ToListAsync(ct);
        var log = await (from l in _context.HomeLogEntries.AsNoTracking()
                         join u in _context.Users.AsNoTracking() on l.AuthorId equals u.Id
                         where l.PropertyId == propertyId && !l.IsDeleted
                         orderby l.Day descending, l.CreatedAt descending
                         select new { Entry = l, u.FullName }).Take(200).ToListAsync(ct);
        return new HomeBoardDto(
            notices.Select(n => new HomeNoticeDto(n.Id, n.Title, n.Body, Text.AsUtc(n.CreatedAt), Text.AsUtc(n.EndsAt), isOwner)).ToList(),
            log.Select(l => new HomeLogDto(l.Entry.Id, l.Entry.Day, l.Entry.Title, l.Entry.Cost, l.Entry.PaidBy, Text.FirstName(l.FullName), l.Entry.AuthorId == userId)).ToList(),
            await GetRulesAsync(propertyId, ct));
    }

    public async Task AddNoticeAsync(Guid ownerId, Guid propertyId, HomeNoticeInput dto, CancellationToken ct = default)
    {
        if (!await RequireHomeAsync(ownerId, propertyId, ct)) throw new ValidationException("নোটিশ শুধু মালিক দিতে পারেন। / Only the owner can post a notice.");
        var dayAgo = DateTime.UtcNow.AddDays(-1);
        if (await _context.HomeNotices.CountAsync(n => n.PropertyId == propertyId && n.CreatedAt > dayAgo, ct) >= MaxNoticesPerDay)
            throw new ValidationException("আজ আর নোটিশ দেওয়া যাবে না। / You have reached today's limit of notices.");

        var notice = new HomeNotice
        {
            PropertyId = propertyId, AuthorId = ownerId, Title = Required(dto.Title, 120), Body = Text.Clip(dto.Body, 500),
            EndsAt = DateTime.UtcNow.AddDays(Math.Clamp(dto.Days, 1, 60))
        };
        _context.HomeNotices.Add(notice);
        foreach (var resident in await ResidentsAsync(propertyId, ct))
            Notify(resident, "বাসার নোটিশ / Notice for your home", notice.Body.Length > 0 ? $"{notice.Title}: {notice.Body}" : notice.Title, "/portal/tenant/home");
        await _context.SaveChangesAsync(ct);
    }

    public async Task RemoveNoticeAsync(Guid ownerId, Guid noticeId, CancellationToken ct = default)
    {
        var notice = await _context.HomeNotices.FirstOrDefaultAsync(n => n.Id == noticeId && !n.IsDeleted, ct) ?? throw new NotFoundException("Notice not found.");
        if (!await RequireHomeAsync(ownerId, notice.PropertyId, ct)) throw new NotFoundException("Notice not found.");
        notice.IsDeleted = true;
        await _context.SaveChangesAsync(ct);
    }

    public async Task AddLogAsync(Guid userId, Guid propertyId, HomeLogInput dto, CancellationToken ct = default)
    {
        await RequireHomeAsync(userId, propertyId, ct);
        if (dto.Cost is < 0 or > 10_000_000) throw new ValidationException("টাকার পরিমাণ ঠিকভাবে দিন। / Please enter a valid amount.");
        _context.HomeLogEntries.Add(new HomeLogEntry
        {
            PropertyId = propertyId, AuthorId = userId, Day = LivingDates.Day(dto.Day), Title = Required(dto.Title, 200), Cost = dto.Cost,
            PaidBy = dto.PaidBy is "Tenant" or "Shared" ? dto.PaidBy : "Owner"
        });
        await _context.SaveChangesAsync(ct);
    }

    /// <summary>Each side can take back only what it wrote, so the book can be trusted by both.</summary>
    public async Task RemoveLogAsync(Guid userId, Guid entryId, CancellationToken ct = default)
    {
        var entry = await _context.HomeLogEntries.FirstOrDefaultAsync(l => l.Id == entryId && l.AuthorId == userId && !l.IsDeleted, ct)
                    ?? throw new NotFoundException("Entry not found.");
        entry.IsDeleted = true;
        await _context.SaveChangesAsync(ct);
    }

    /// <summary>True for the owner, false for a resident. Anybody else learns nothing.</summary>
    private async Task<bool> RequireHomeAsync(Guid userId, Guid propertyId, CancellationToken ct)
    {
        var home = await _context.Properties.AsNoTracking().FirstOrDefaultAsync(p => p.Id == propertyId && !p.IsDeleted, ct) ?? throw new NotFoundException("Home not found.");
        if (home.OwnerId == userId) return true;
        return (await LivedInAsync(userId, ct)).Contains(propertyId) ? false : throw new NotFoundException("Home not found.");
    }

    private async Task<List<Guid>> LivedInAsync(Guid userId, CancellationToken ct)
    {
        var booked = await Tenancies.ActiveBookings(_context).Where(b => b.SeekerId == userId).Select(b => b.PropertyId).ToListAsync(ct);
        var recorded = await Tenancies.ActiveHistories(_context).Where(h => h.TenantUserId == userId).Select(h => h.PropertyId).ToListAsync(ct);
        return booked.Concat(recorded).Distinct().ToList();
    }

    private async Task<List<Guid>> ResidentsAsync(Guid propertyId, CancellationToken ct)
    {
        var booked = await Tenancies.ActiveBookings(_context).Where(b => b.PropertyId == propertyId).Select(b => b.SeekerId).ToListAsync(ct);
        var recorded = await Tenancies.ActiveHistories(_context).Where(h => h.PropertyId == propertyId && h.TenantUserId != null).Select(h => h.TenantUserId!.Value).ToListAsync(ct);
        return booked.Concat(recorded).Distinct().ToList();
    }

    // ---- The family's link ----

    public async Task<string?> GetFamilyTokenAsync(Guid userId, CancellationToken ct = default) =>
        (await _context.FamilyLinks.AsNoTracking().FirstOrDefaultAsync(f => f.UserId == userId, ct))?.Token;

    public async Task<string> RenewFamilyLinkAsync(Guid userId, CancellationToken ct = default)
    {
        var link = await _context.FamilyLinks.FirstOrDefaultAsync(f => f.UserId == userId, ct);
        if (link == null)
        {
            link = new FamilyLink { UserId = userId };
            _context.FamilyLinks.Add(link);
        }
        (link.Token, link.UpdatedAt) = (Convert.ToHexString(RandomNumberGenerator.GetBytes(20)).ToLowerInvariant(), DateTime.UtcNow);
        await _context.SaveChangesAsync(ct);
        return link.Token;
    }

    public async Task StopFamilyLinkAsync(Guid userId, CancellationToken ct = default)
    {
        if (await _context.FamilyLinks.FirstOrDefaultAsync(f => f.UserId == userId, ct) is not { } link) return;
        _context.FamilyLinks.Remove(link);
        await _context.SaveChangesAsync(ct);
    }

    /// <summary>First name, area and paid or not. No address, phone, amount or owner's name: a link can be passed on.</summary>
    public async Task<FamilyViewDto> GetFamilyViewAsync(string token, CancellationToken ct = default)
    {
        var link = await _context.FamilyLinks.AsNoTracking().FirstOrDefaultAsync(f => f.Token == token, ct) ?? throw new NotFoundException("This link no longer works.");
        var user = await _context.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == link.UserId && !u.IsDeleted && u.IsActive, ct) ?? throw new NotFoundException("This link no longer works.");
        var now = DateTime.UtcNow.AddHours(6);
        var ids = await LivedInAsync(user.Id, ct);
        var homes = await _context.Properties.AsNoTracking().Where(p => ids.Contains(p.Id) && !p.IsDeleted).Select(p => new { p.Id, p.Title, p.Area, p.City, p.OwnerId }).ToListAsync(ct);
        var bills = await _context.Invoices.AsNoTracking().Where(i => i.TenantId == user.Id && ids.Contains(i.PropertyId) && i.Year == now.Year && i.Month == now.Month && !i.IsDeleted)
            .Select(i => new { i.PropertyId, i.Status }).ToListAsync(ct);
        var owners = homes.Select(h => h.OwnerId).ToList();
        var verified = await _context.OwnerKycDocuments.AsNoTracking().Where(k => owners.Contains(k.UserId) && k.VerificationStatus == "Verified").Select(k => k.UserId).ToListAsync(ct);
        return new FamilyViewDto(Text.FirstName(user.FullName), now.ToString("yyyy-MM", CultureInfo.InvariantCulture), homes.Select(h => new FamilyHomeDto(h.Title, h.Area, h.City,
            verified.Contains(h.OwnerId), bills.FirstOrDefault(b => b.PropertyId == h.Id) is { } bill ? bill.Status switch
            {
                InvoiceStatus.Paid => "Paid",
                InvoiceStatus.PartiallyPaid => "Partly",
                _ => "Unpaid"
            } : "NoBill")).ToList());
    }

    // ---- The moving plan ----

    public async Task<MovePlanDto?> GetMovePlanAsync(Guid userId, CancellationToken ct = default) =>
        await _context.MovePlans.AsNoTracking().FirstOrDefaultAsync(m => m.UserId == userId, ct) is { } plan
            ? new MovePlanDto(plan.MoveDate, plan.DoneTasks.Split(',', StringSplitOptions.RemoveEmptyEntries).ToList())
            : null;

    public async Task SaveMovePlanAsync(Guid userId, MovePlanDto dto, CancellationToken ct = default)
    {
        var day = LivingDates.Day(dto.MoveDate);
        var tasks = (dto.DoneTasks ?? new()).Where(t => t.Length is > 0 and <= 20 && t.All(char.IsAsciiLetter)).Distinct().Take(20).ToList();
        var plan = await _context.MovePlans.FirstOrDefaultAsync(m => m.UserId == userId, ct);
        if (plan == null)
        {
            plan = new MovePlan { UserId = userId };
            _context.MovePlans.Add(plan);
        }
        // A new date starts the reminders again.
        if (plan.MoveDate != day) plan.RemindedAtDays = 999;
        (plan.MoveDate, plan.DoneTasks, plan.UpdatedAt) = (day, string.Join(',', tasks), DateTime.UtcNow);
        await _context.SaveChangesAsync(ct);
    }

    public async Task<int> RemindMoversAsync(DateTime? at = null, CancellationToken ct = default)
    {
        var today = LivingDates.DhakaDay(at ?? DateTime.UtcNow);
        var plans = await _context.MovePlans.Where(m => m.RemindedAtDays > 1).OrderBy(m => m.MoveDate).Take(1000).ToListAsync(ct);
        var sent = 0;
        foreach (var plan in plans)
        {
            var left = (DateTime.ParseExact(plan.MoveDate, "yyyy-MM-dd", CultureInfo.InvariantCulture) - DateTime.ParseExact(today, "yyyy-MM-dd", CultureInfo.InvariantCulture)).Days;
            if (left < 0)
            {
                plan.RemindedAtDays = 0;
                continue;
            }
            var step = ReminderDays.Where(d => left <= d).DefaultIfEmpty(999).Min();
            if (step >= plan.RemindedAtDays) continue;
            plan.RemindedAtDays = step;
            Notify(plan.UserId, "বাসা বদলের কাজ / Your move", $"আর {left} দিন বাকি। তালিকাটি দেখে নিন। / {left} day(s) left. Please check your list.", "/moving");
            sent++;
        }
        await _context.SaveChangesAsync(ct);
        return sent;
    }

    private static string Required(string? value, int max)
    {
        var text = Text.Clip(value, max);
        return text.Length >= 2 ? text : throw new ValidationException("সব ঘর পূরণ করুন। / Please fill in every field.");
    }

    private void Notify(Guid userId, string title, string message, string url) =>
        _context.Notifications.Add(new Notification { UserId = userId, Title = title, Message = Text.Clip(message, 500), Category = "System", TargetUrl = url });
}
