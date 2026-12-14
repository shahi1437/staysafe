using Microsoft.EntityFrameworkCore;
using StaySpace.Application.Common.Exceptions;
using StaySpace.Application.Features.Community.DTOs;
using StaySpace.Application.Features.Community.Services;
using StaySpace.Domain.Entities.Community;
using StaySpace.Domain.Entities.Discovery;
using StaySpace.Infrastructure.Persistence;

namespace StaySpace.Infrastructure.Services;

public class RoommateService : IRoommateService
{
    /// <summary>From this score on, two people are told about each other.</summary>
    public const int GoodMatchScore = 70;
    private const int MaxPeopleToTell = 50;
    private const string SavedTitle = "রুমমেট তথ্য সেভ হয়েছে / Roommate habits saved";

    private readonly StaySpaceDbContext _context;

    public RoommateService(StaySpaceDbContext context) => _context = context;

    public async Task<RoommateProfileDto?> GetMyProfileAsync(Guid userId, CancellationToken ct = default)
    {
        var profile = await _context.RoommateProfiles.AsNoTracking().FirstOrDefaultAsync(p => p.UserId == userId, ct);
        return profile == null ? null : Map(profile);
    }

    public async Task<RoommateProfileDto> SaveMyProfileAsync(Guid userId, RoommateProfileDto dto, CancellationToken ct = default)
    {
        if (dto.Gender is not ("Male" or "Female"))
            throw new ValidationException("Please choose a gender, so matches stay within the same gender.");
        if (dto.SleepSchedule is < 1 or > 3 || dto.FoodHabit is < 1 or > 3 || dto.StudyHabit is < 1 or > 3 || dto.Cleanliness is < 1 or > 5)
            throw new ValidationException("Please answer every lifestyle question.");
        if (dto.MaxBudget is < 0 or > 1_000_000)
            throw new ValidationException("Please enter a valid monthly budget.");

        var profile = await _context.RoommateProfiles.FirstOrDefaultAsync(p => p.UserId == userId, ct);
        var before = profile == null ? null : Copy(profile);
        if (profile == null)
        {
            profile = new RoommateProfile { UserId = userId };
            _context.RoommateProfiles.Add(profile);
        }

        profile.Gender = dto.Gender;
        profile.SleepSchedule = dto.SleepSchedule;
        profile.FoodHabit = dto.FoodHabit;
        profile.Smokes = dto.Smokes;
        profile.AcceptsSmoker = dto.AcceptsSmoker;
        profile.StudyHabit = dto.StudyHabit;
        profile.Cleanliness = dto.Cleanliness;
        profile.PreferredArea = Text.Clip(dto.PreferredArea, 120);
        profile.MaxBudget = dto.MaxBudget;
        // Contact details are only shared after both sides agree, so numbers typed here are hidden.
        profile.Bio = Text.Clip(ChatService.MaskPhonesInText(dto.Bio ?? string.Empty), 400);
        profile.IsVisible = dto.IsVisible;
        profile.UpdatedAt = DateTime.UtcNow;
        await AddSaveAndMatchNoticesAsync(profile, before, ct);
        await _context.SaveChangesAsync(ct);
        return Map(profile);
    }

    /// <summary>Confirms the save to the member, and tells people who fit well that someone new matches them.</summary>
    private async Task AddSaveAndMatchNoticesAsync(RoommateProfile profile, RoommateProfile? before, CancellationToken ct)
    {
        var others = await (from p in _context.RoommateProfiles.AsNoTracking()
                            join u in _context.Users.AsNoTracking() on p.UserId equals u.Id
                            where p.UserId != profile.UserId && p.Gender == profile.Gender && u.IsActive && !u.IsDeleted
                            select p).Take(500).ToListAsync(ct);
        var good = others.Where(o => Score(profile, o) >= GoodMatchScore).ToList();

        // Saving again replaces the old confirmation, so the list does not fill up with copies.
        _context.Notifications.RemoveRange(await _context.Notifications
            .Where(n => n.UserId == profile.UserId && n.Title == SavedTitle).ToListAsync(ct));
        var visible = good.Count(o => o.IsVisible);
        Notify(profile.UserId, SavedTitle, visible > 0
            ? $"{visible} জনের সাথে আপনার ভালো মিল আছে, দেখে নিন। / {visible} good match(es) found. Open to see them."
            : "মিল আছে এমন কেউ যোগ দিলে আপনাকে জানানো হবে। / We will tell you when someone who fits you joins.");

        if (!profile.IsVisible) return;

        // Someone who already matched before this change has nothing new to hear.
        bool MatchedBefore(RoommateProfile o) =>
            before is { IsVisible: true } && before.Gender == o.Gender && Score(before, o) >= GoodMatchScore;
        var url = $"/roommates?match={profile.UserId}";
        var alreadyTold = await _context.Notifications.AsNoTracking()
            .Where(n => n.TargetUrl == url).Select(n => n.UserId).ToListAsync(ct);
        var name = Text.FirstName(await _context.Users.Where(u => u.Id == profile.UserId).Select(u => u.FullName).FirstOrDefaultAsync(ct));

        foreach (var (person, score) in good
                     .Where(o => !MatchedBefore(o) && !alreadyTold.Contains(o.UserId))
                     .Select(o => (o, Score(profile, o)))
                     .OrderByDescending(x => x.Item2)
                     .Take(MaxPeopleToTell))
        {
            Notify(person.UserId, "রুমমেট মিলেছে / New roommate match",
                $"{name}-এর সাথে আপনার মিল {score}/100। দেখে অনুরোধ পাঠান। / {name} matches you {score}/100. Open to send a request.", url);
        }
    }

    public async Task<bool> DeleteMyProfileAsync(Guid userId, CancellationToken ct = default) =>
        await _context.RoommateProfiles.Where(p => p.UserId == userId).ExecuteDeleteAsync(ct) > 0;

    public async Task<List<RoommateMatchDto>> GetMatchesAsync(Guid userId, string? area, CancellationToken ct = default)
    {
        var mine = await _context.RoommateProfiles.AsNoTracking().FirstOrDefaultAsync(p => p.UserId == userId, ct)
                   ?? throw new ValidationException("Please fill in your roommate profile first.");

        var query = from p in _context.RoommateProfiles.AsNoTracking()
                    join u in _context.Users.AsNoTracking() on p.UserId equals u.Id
                    where p.UserId != userId && p.IsVisible && p.Gender == mine.Gender && u.IsActive && !u.IsDeleted
                    select new { Profile = p, u.FullName };

        if (!string.IsNullOrWhiteSpace(area))
        {
            var needle = area.Trim().ToLower();
            query = query.Where(x => x.Profile.PreferredArea.ToLower().Contains(needle));
        }

        var candidates = await query.Take(500).ToListAsync(ct);
        var requests = await _context.RoommateRequests.AsNoTracking()
            .Where(r => r.FromUserId == userId || r.ToUserId == userId)
            .ToListAsync(ct);

        return candidates
            .Select(c =>
            {
                var request = requests.FirstOrDefault(r => r.FromUserId == c.Profile.UserId || r.ToUserId == c.Profile.UserId);
                return new RoommateMatchDto
                {
                    UserId = c.Profile.UserId,
                    FirstName = Text.FirstName(c.FullName),
                    Score = Score(mine, c.Profile),
                    Profile = Map(c.Profile),
                    RequestStatus = request switch
                    {
                        null => "None",
                        { Status: "Pending" } => request.FromUserId == userId ? "Sent" : "Received",
                        _ => request.Status
                    }
                };
            })
            .OrderByDescending(m => m.Score)
            .Take(50)
            .ToList();
    }

    public async Task<List<RoommateRequestDto>> GetRequestsAsync(Guid userId, CancellationToken ct = default)
    {
        var requests = await _context.RoommateRequests.AsNoTracking()
            .Where(r => r.FromUserId == userId || r.ToUserId == userId)
            .OrderByDescending(r => r.CreatedAt)
            .Take(100)
            .ToListAsync(ct);

        var otherIds = requests.Select(r => r.FromUserId == userId ? r.ToUserId : r.FromUserId).Distinct().ToList();
        var users = await _context.Users.AsNoTracking()
            .Where(u => otherIds.Contains(u.Id) && !u.IsDeleted)
            .ToDictionaryAsync(u => u.Id, ct);

        return requests.Select(r =>
        {
            var incoming = r.ToUserId == userId;
            users.TryGetValue(incoming ? r.FromUserId : r.ToUserId, out var other);
            var agreed = r.Status == "Accepted";
            return new RoommateRequestDto
            {
                Id = r.Id,
                IsIncoming = incoming,
                OtherName = agreed ? other?.FullName ?? "Member" : Text.FirstName(other?.FullName),
                OtherPhone = agreed ? other?.Phone : null,
                OtherEmail = agreed ? other?.Email : null,
                Message = r.Message,
                Status = r.Status,
                CreatedAt = Text.AsUtc(r.CreatedAt)
            };
        }).ToList();
    }

    public async Task SendRequestAsync(Guid userId, SendRoommateRequestDto dto, CancellationToken ct = default)
    {
        var profiles = await _context.RoommateProfiles.AsNoTracking()
            .Where(p => p.UserId == userId || p.UserId == dto.ToUserId)
            .ToListAsync(ct);
        var mine = profiles.FirstOrDefault(p => p.UserId == userId)
                   ?? throw new ValidationException("Please fill in your roommate profile first.");
        var target = profiles.FirstOrDefault(p => p.UserId == dto.ToUserId && p.UserId != userId && p.IsVisible && p.Gender == mine.Gender)
                     ?? throw new NotFoundException("This roommate profile is not available.");

        var exists = await _context.RoommateRequests.AnyAsync(r =>
            (r.FromUserId == userId && r.ToUserId == target.UserId) ||
            (r.FromUserId == target.UserId && r.ToUserId == userId), ct);
        if (exists)
            throw new ValidationException("A request between you two already exists.");

        var senderName = await _context.Users.Where(u => u.Id == userId).Select(u => u.FullName).FirstOrDefaultAsync(ct);
        _context.RoommateRequests.Add(new RoommateRequest
        {
            FromUserId = userId,
            ToUserId = target.UserId,
            Message = Text.Clip(ChatService.MaskPhonesInText(dto.Message ?? string.Empty), 300)
        });
        Notify(target.UserId, "রুমমেট অনুরোধ / Roommate request", $"{Text.FirstName(senderName)} wants to be your roommate.");
        await _context.SaveChangesAsync(ct);
    }

    public async Task RespondAsync(Guid userId, Guid requestId, bool accept, CancellationToken ct = default)
    {
        var request = await _context.RoommateRequests
            .FirstOrDefaultAsync(r => r.Id == requestId && r.ToUserId == userId && r.Status == "Pending", ct)
            ?? throw new NotFoundException("This request is no longer waiting for an answer.");

        request.Status = accept ? "Accepted" : "Declined";
        request.UpdatedAt = DateTime.UtcNow;
        if (accept)
            Notify(request.FromUserId, "রুমমেট অনুরোধ গৃহীত / Request accepted", "You can now see each other's phone and email.");
        await _context.SaveChangesAsync(ct);
    }

    /// <summary>0-100. Sleep 25, smoking 25, cleanliness 20, food 15, study habits 15.</summary>
    public static int Score(RoommateProfile a, RoommateProfile b)
    {
        var sleep = 1 - Math.Abs(a.SleepSchedule - b.SleepSchedule) / 2.0;
        var smokingConflict = (a.Smokes && !b.Smokes && !b.AcceptsSmoker) || (b.Smokes && !a.Smokes && !a.AcceptsSmoker);
        var tidy = 1 - Math.Abs(a.Cleanliness - b.Cleanliness) / 4.0;
        var food = a.FoodHabit == b.FoodHabit || a.FoodHabit == 3 || b.FoodHabit == 3 ? 1 : 0.3;
        var study = 1 - Math.Abs(a.StudyHabit - b.StudyHabit) / 2.0;
        return (int)Math.Round(sleep * 25 + (smokingConflict ? 0 : 25) + tidy * 20 + food * 15 + study * 15);
    }

    private void Notify(Guid userId, string title, string message, string url = "/roommates") =>
        _context.Notifications.Add(new Notification
        {
            UserId = userId,
            Title = title,
            Message = message,
            Category = "System",
            TargetUrl = url
        });

    private static RoommateProfile Copy(RoommateProfile p) => new()
    {
        Gender = p.Gender,
        SleepSchedule = p.SleepSchedule,
        FoodHabit = p.FoodHabit,
        Smokes = p.Smokes,
        AcceptsSmoker = p.AcceptsSmoker,
        StudyHabit = p.StudyHabit,
        Cleanliness = p.Cleanliness,
        IsVisible = p.IsVisible
    };

    private static RoommateProfileDto Map(RoommateProfile p) => new()
    {
        Gender = p.Gender,
        SleepSchedule = p.SleepSchedule,
        FoodHabit = p.FoodHabit,
        Smokes = p.Smokes,
        AcceptsSmoker = p.AcceptsSmoker,
        StudyHabit = p.StudyHabit,
        Cleanliness = p.Cleanliness,
        PreferredArea = p.PreferredArea,
        MaxBudget = p.MaxBudget,
        Bio = p.Bio,
        IsVisible = p.IsVisible
    };
}
