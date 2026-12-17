using Microsoft.EntityFrameworkCore;
using StaySpace.Application.Common.Exceptions;
using StaySpace.Application.Features.Household.DTOs;
using StaySpace.Domain.Entities.Community;
using StaySpace.Domain.Entities.Discovery;
using StaySpace.Domain.Enums;
using StaySpace.Infrastructure.Persistence;

namespace StaySpace.Infrastructure.Services;

/// <summary>Finding a home the other way round: requests that owners answer, homes that become free soon, and things for moving day.</summary>
public class HomeMarketService
{
    private const int MaxOpenRequests = 3;
    private const int MaxOpenPosts = 5;
    private const int MaxOffersPerDay = 20;
    private static readonly TimeSpan PostLifetime = TimeSpan.FromDays(60);
    private static readonly string[] ConfirmedNotices = { "Acknowledged", "AdListed" };
    private readonly StaySpaceDbContext _context;

    public HomeMarketService(StaySpaceDbContext context) => _context = context;

    public async Task<List<HomeRequestDto>> GetRequestsAsync(Guid? viewerId, string? area, bool mineOnly, CancellationToken ct = default)
    {
        var since = DateTime.UtcNow - PostLifetime;
        var query = _context.HomeRequests.AsNoTracking().Where(r => !r.IsDeleted);
        query = mineOnly ? query.Where(r => r.UserId == viewerId) : query.Where(r => r.Status == "Open" && r.CreatedAt > since);
        if (!string.IsNullOrWhiteSpace(area))
        {
            var wanted = area.Trim().ToLower();
            query = query.Where(r => r.Area.ToLower().Contains(wanted) || r.City.ToLower().Contains(wanted));
        }
        var rows = await (from r in query
                          join u in _context.Users.AsNoTracking() on r.UserId equals u.Id
                          where !u.IsDeleted
                          orderby r.CreatedAt descending
                          select new { Request = r, u.FullName }).Take(100).ToListAsync(ct);

        var ids = rows.Select(r => r.Request.Id).ToList();
        var offers = await (from o in _context.HomeOffers.AsNoTracking()
                            join p in _context.Properties.AsNoTracking() on o.PropertyId equals p.Id
                            join u in _context.Users.AsNoTracking() on o.OwnerId equals u.Id
                            where ids.Contains(o.RequestId) && !p.IsDeleted && p.IsApproved && p.IsActive
                            orderby o.CreatedAt descending
                            select new { o.RequestId, o.PropertyId, p.Title, p.Area, p.BaseRent, p.CoverImageUrl, u.FullName, o.Message, o.CreatedAt }).ToListAsync(ct);

        return rows.Select(r =>
        {
            var mine = r.Request.UserId == viewerId;
            var its = offers.Where(o => o.RequestId == r.Request.Id).ToList();
            return new HomeRequestDto(r.Request.Id, Text.FirstName(r.FullName), r.Request.Area, r.Request.City, r.Request.Kind, r.Request.ForWhom,
                r.Request.MaxRent, r.Request.MoveInMonth, r.Request.Note, r.Request.Status, Text.AsUtc(r.Request.CreatedAt), mine, its.Count,
                // Offers are between the owner and the person who asked.
                mine ? its.Select(o => new HomeOfferDto(o.PropertyId, o.Title, o.Area, o.BaseRent, o.CoverImageUrl, o.FullName, o.Message, Text.AsUtc(o.CreatedAt))).ToList() : new());
        }).ToList();
    }

    public async Task<Guid> CreateRequestAsync(Guid userId, HomeRequestInput dto, CancellationToken ct = default)
    {
        await RefuseDemoAsync(userId, ct);
        if (await _context.HomeRequests.CountAsync(r => r.UserId == userId && r.Status == "Open" && !r.IsDeleted, ct) >= MaxOpenRequests)
            throw new ValidationException($"একসঙ্গে সর্বোচ্চ {MaxOpenRequests}টি চাহিদা দেওয়া যায়। / You can have {MaxOpenRequests} open requests.");
        if (dto.MaxRent is < 500 or > 1_000_000)
            throw new ValidationException("সর্বোচ্চ ভাড়া ঠিকভাবে দিন। / Please enter a valid rent.");

        var request = new HomeRequest
        {
            UserId = userId, Area = Required(dto.Area, 120), City = Required(dto.City, 80), Kind = OneOf(dto.Kind, "Seat", "Room", "Flat"),
            ForWhom = OneOf(dto.ForWhom, "Male", "Female", "Family"), MaxRent = dto.MaxRent, MoveInMonth = LivingDates.Month(dto.MoveInMonth), Note = Text.Clip(dto.Note, 300)
        };
        _context.HomeRequests.Add(request);
        await _context.SaveChangesAsync(ct);
        return request.Id;
    }

    public async Task CloseRequestAsync(Guid userId, bool isAdmin, Guid requestId, CancellationToken ct = default)
    {
        var request = await _context.HomeRequests.FirstOrDefaultAsync(r => r.Id == requestId && (isAdmin || r.UserId == userId) && !r.IsDeleted, ct)
                      ?? throw new NotFoundException("Request not found.");
        (request.Status, request.UpdatedAt) = ("Closed", DateTime.UtcNow);
        await _context.SaveChangesAsync(ct);
    }

    public async Task OfferAsync(Guid ownerId, Guid requestId, HomeOfferInput dto, CancellationToken ct = default)
    {
        var request = await _context.HomeRequests.AsNoTracking().FirstOrDefaultAsync(r => r.Id == requestId && r.Status == "Open" && !r.IsDeleted, ct)
                      ?? throw new NotFoundException("This request is closed.");
        var home = await _context.Properties.AsNoTracking().FirstOrDefaultAsync(p => p.Id == dto.PropertyId && p.OwnerId == ownerId && !p.IsDeleted, ct)
                   ?? throw new NotFoundException("Property not found in your listings.");
        if (request.UserId == ownerId) throw new ValidationException("This is your own request.");
        if (!home.IsApproved || !home.IsActive)
            throw new ValidationException("শুধু অনুমোদিত ও চালু বাসা প্রস্তাব করা যায়। / Only an approved, active home can be offered.");
        if (await _context.HomeOffers.AnyAsync(o => o.RequestId == requestId && o.PropertyId == home.Id, ct))
            throw new ValidationException("এই বাসাটি আগেই প্রস্তাব করেছেন। / You already offered this home.");
        var dayAgo = DateTime.UtcNow.AddDays(-1);
        if (await _context.HomeOffers.CountAsync(o => o.OwnerId == ownerId && o.CreatedAt > dayAgo, ct) >= MaxOffersPerDay)
            throw new ValidationException("আজ আর প্রস্তাব পাঠানো যাবে না। / You have reached today's limit of offers.");

        _context.HomeOffers.Add(new HomeOffer { RequestId = requestId, OwnerId = ownerId, PropertyId = home.Id, Message = Text.Clip(dto.Message, 300) });
        Notify(request.UserId, "নতুন বাসার প্রস্তাব / New home offer", $"{home.Title}, {home.Area}: ৳{home.BaseRent:N0}", "/wanted?tab=mine");
        await _context.SaveChangesAsync(ct);
    }

    /// <summary>Homes whose tenant has given notice and whose owner has confirmed it. Says nothing about the tenant.</summary>
    public async Task<List<ComingHomeDto>> GetComingAsync(Guid? viewerId, CancellationToken ct = default)
    {
        var today = DateTime.UtcNow.Date;
        var until = today.AddDays(120);
        var rows = await (from v in _context.VacateNotices.AsNoTracking()
                          join p in _context.Properties.AsNoTracking() on v.PropertyId equals p.Id
                          where !v.IsDeleted && ConfirmedNotices.Contains(v.Status) && v.RequestedMoveOutDate >= today && v.RequestedMoveOutDate <= until
                                && p.IsApproved && !p.IsDeleted
                          orderby v.RequestedMoveOutDate
                          select new { v.PropertyId, v.RequestedMoveOutDate, v.MonthlyRent, p.Title, p.Area, p.City, p.PropertyType, p.GenderTarget, p.BaseRent, p.CoverImageUrl })
            .Take(200).ToListAsync(ct);
        var homes = rows.GroupBy(r => r.PropertyId).Select(g => g.First()).ToList();
        var ids = homes.Select(h => h.PropertyId).ToList();
        var waits = await _context.VacancyWaits.AsNoTracking().Where(w => ids.Contains(w.PropertyId) && w.NotifiedAt == null)
            .Select(w => new { w.PropertyId, w.UserId }).ToListAsync(ct);
        var free = await FreeHomesAsync(ids, ct);

        return homes.Select(h => new ComingHomeDto(h.PropertyId, h.Title, h.Area, h.City, h.PropertyType.ToString(), h.GenderTarget.ToString(),
            h.MonthlyRent > 0 ? h.MonthlyRent : h.BaseRent, h.CoverImageUrl, LivingDates.DhakaDay(h.RequestedMoveOutDate.AddDays(1)), free.Contains(h.PropertyId),
            waits.Count(w => w.PropertyId == h.PropertyId), waits.Any(w => w.PropertyId == h.PropertyId && w.UserId == viewerId))).ToList();
    }

    public async Task<bool> ToggleWaitAsync(Guid userId, Guid propertyId, CancellationToken ct = default)
    {
        var wait = await _context.VacancyWaits.FirstOrDefaultAsync(w => w.PropertyId == propertyId && w.UserId == userId, ct);
        if (wait is { NotifiedAt: null })
        {
            _context.VacancyWaits.Remove(wait);
            await _context.SaveChangesAsync(ct);
            return false;
        }
        if (!await _context.Properties.AnyAsync(p => p.Id == propertyId && p.IsApproved && !p.IsDeleted && p.OwnerId != userId, ct))
            throw new NotFoundException("Home not found.");
        if ((await FreeHomesAsync(new() { propertyId }, ct)).Count > 0)
            throw new ValidationException("এখানে এখনই জায়গা খালি আছে, সরাসরি বুক করুন। / There is a free place here now. You can book it.");
        if (wait == null) _context.VacancyWaits.Add(new VacancyWait { PropertyId = propertyId, UserId = userId });
        else (wait.NotifiedAt, wait.CreatedAt) = (null, DateTime.UtcNow);
        await _context.SaveChangesAsync(ct);
        return true;
    }

    /// <summary>Tells everybody in the line at the same moment, so nobody has to check the site every day.</summary>
    public async Task<int> NotifyWaitingAsync(CancellationToken ct = default)
    {
        var waits = await _context.VacancyWaits.Where(w => w.NotifiedAt == null).OrderBy(w => w.CreatedAt).Take(500).ToListAsync(ct);
        if (waits.Count == 0) return 0;
        var ids = waits.Select(w => w.PropertyId).Distinct().ToList();
        var free = await FreeHomesAsync(ids, ct);
        var homes = await _context.Properties.AsNoTracking().Where(p => ids.Contains(p.Id) && p.IsActive && p.IsApproved && !p.IsDeleted)
            .Select(p => new { p.Id, p.Title }).ToListAsync(ct);
        var told = 0;
        foreach (var wait in waits)
        {
            var home = homes.FirstOrDefault(h => h.Id == wait.PropertyId);
            if (home == null || !free.Contains(wait.PropertyId)) continue;
            wait.NotifiedAt = DateTime.UtcNow;
            Notify(wait.UserId, "বাসাটি খালি হয়েছে / The home is free", $"{home.Title}: এখন বুক করা যাবে। / You can book it now.", $"/property/{home.Id}");
            told++;
        }
        await _context.SaveChangesAsync(ct);
        return told;
    }

    private async Task<HashSet<Guid>> FreeHomesAsync(List<Guid> ids, CancellationToken ct) =>
        (await _context.Properties.AsNoTracking()
            .Where(p => ids.Contains(p.Id) && p.IsActive && !p.IsDeleted && p.Rooms.Any(r => r.Seats.Any(s => s.Status == SeatStatus.Available && !s.IsDeleted)))
            .Select(p => p.Id).ToListAsync(ct)).ToHashSet();

    public async Task<List<MovePostDto>> GetPostsAsync(Guid? viewerId, string? kind, CancellationToken ct = default)
    {
        var since = DateTime.UtcNow - PostLifetime;
        var today = LivingDates.DhakaDay(DateTime.UtcNow);
        var rows = await (from m in _context.MovePosts.AsNoTracking()
                          join u in _context.Users.AsNoTracking() on m.UserId equals u.Id
                          where !m.IsDeleted && m.Status == "Open" && m.CreatedAt > since && !u.IsDeleted && (kind == null || m.Kind == kind)
                          orderby m.CreatedAt descending
                          select new { Post = m, u.FullName }).Take(200).ToListAsync(ct);
        var ids = rows.Select(r => r.Post.Id).ToList();
        var asked = await _context.MoveInterests.AsNoTracking().Where(i => i.UserId == viewerId && ids.Contains(i.PostId)).Select(i => i.PostId).ToListAsync(ct);
        return rows.Where(r => r.Post.Kind != "Pickup" || string.CompareOrdinal(r.Post.Day, today) >= 0)
            .Select(r => new MovePostDto(r.Post.Id, r.Post.Kind, r.Post.Title, r.Post.Area, r.Post.ToArea, r.Post.Day, r.Post.Price,
                Text.FirstName(r.FullName), Text.AsUtc(r.Post.CreatedAt), r.Post.UserId == viewerId, asked.Contains(r.Post.Id))).ToList();
    }

    public async Task<Guid> CreatePostAsync(Guid userId, MovePostInput dto, CancellationToken ct = default)
    {
        await RefuseDemoAsync(userId, ct);
        if (await _context.MovePosts.CountAsync(m => m.UserId == userId && m.Status == "Open" && !m.IsDeleted, ct) >= MaxOpenPosts)
            throw new ValidationException($"একসঙ্গে সর্বোচ্চ {MaxOpenPosts}টি পোস্ট রাখা যায়। / You can have {MaxOpenPosts} open posts.");
        if (dto.Price is < 0 or > 1_000_000) throw new ValidationException("টাকার পরিমাণ ঠিকভাবে দিন। / Please enter a valid amount.");

        var post = new MovePost { UserId = userId, Kind = OneOf(dto.Kind, "Pickup", "Item"), Title = Required(dto.Title, 120), Area = Required(dto.Area, 120), Price = dto.Price };
        if (post.Kind == "Pickup")
        {
            post.ToArea = Required(dto.ToArea, 120);
            post.Day = LivingDates.Day(dto.Day);
            if (string.CompareOrdinal(post.Day, LivingDates.DhakaDay(DateTime.UtcNow)) < 0)
                throw new ValidationException("তারিখটি পার হয়ে গেছে। / This date has passed.");
        }
        _context.MovePosts.Add(post);
        await _context.SaveChangesAsync(ct);
        return post.Id;
    }

    public async Task ClosePostAsync(Guid userId, bool isAdmin, Guid postId, CancellationToken ct = default)
    {
        var post = await _context.MovePosts.FirstOrDefaultAsync(m => m.Id == postId && (isAdmin || m.UserId == userId) && !m.IsDeleted, ct)
                   ?? throw new NotFoundException("Post not found.");
        (post.Status, post.UpdatedAt) = ("Closed", DateTime.UtcNow);
        await _context.SaveChangesAsync(ct);
    }

    /// <summary>Gives the interested person's own number to the poster. The poster's number is never shown.</summary>
    public async Task ShowInterestAsync(Guid userId, Guid postId, CancellationToken ct = default)
    {
        await RefuseDemoAsync(userId, ct);
        var post = await _context.MovePosts.AsNoTracking().FirstOrDefaultAsync(m => m.Id == postId && m.Status == "Open" && !m.IsDeleted, ct)
                   ?? throw new NotFoundException("This post is closed.");
        if (post.UserId == userId) throw new ValidationException("This is your own post.");
        if (await _context.MoveInterests.AnyAsync(i => i.PostId == postId && i.UserId == userId, ct)) return;
        var me = await _context.Users.AsNoTracking().FirstAsync(u => u.Id == userId, ct);
        _context.MoveInterests.Add(new MoveInterest { PostId = postId, UserId = userId });
        Notify(post.UserId, "একজন আগ্রহী / Somebody is interested", $"{post.Title}: {me.FullName}, {me.Phone}", "/moving?tab=" + (post.Kind == "Pickup" ? "pickup" : "items"));
        await _context.SaveChangesAsync(ct);
    }

    private async Task RefuseDemoAsync(Guid userId, CancellationToken ct)
    {
        if (await _context.Users.AnyAsync(u => u.Id == userId && u.Email.EndsWith(DemoAccountService.EmailDomain), ct))
            throw new ValidationException("ডেমো অ্যাকাউন্ট দিয়ে পোস্ট করা যায় না। / Demo accounts cannot post here.");
    }

    private static string Required(string? value, int max)
    {
        var text = Text.Clip(value, max);
        return text.Length >= 2 ? text : throw new ValidationException("সব ঘর পূরণ করুন। / Please fill in every field.");
    }

    private static string OneOf(string? value, params string[] allowed) =>
        allowed.FirstOrDefault(a => a == value) ?? throw new ValidationException("Please choose one of the options.");

    private void Notify(Guid userId, string title, string message, string url) =>
        _context.Notifications.Add(new Notification { UserId = userId, Title = title, Message = Text.Clip(message, 500), Category = "System", TargetUrl = url });
}
