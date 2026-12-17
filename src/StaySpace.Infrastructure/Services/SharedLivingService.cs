using Microsoft.EntityFrameworkCore;
using StaySpace.Application.Common.Exceptions;
using StaySpace.Application.Features.Household.DTOs;
using StaySpace.Domain.Entities.Community;
using StaySpace.Domain.Entities.Discovery;
using StaySpace.Infrastructure.Persistence;

namespace StaySpace.Infrastructure.Services;

/// <summary>Things people do together: rent as a group, swap seats, and look at a home for somebody far away.</summary>
public class SharedLivingService
{
    private static readonly TimeSpan Lifetime = TimeSpan.FromDays(60);
    private readonly StaySpaceDbContext _context;

    public SharedLivingService(StaySpaceDbContext context) => _context = context;

    // ---- Groups ----

    public async Task<List<HomeGroupDto>> GetGroupsAsync(Guid? viewerId, CancellationToken ct = default)
    {
        var since = DateTime.UtcNow - Lifetime;
        var mine = await _context.HomeGroupMembers.AsNoTracking().Where(m => m.UserId == viewerId).Select(m => m.GroupId).ToListAsync(ct);
        var groups = await _context.HomeGroups.AsNoTracking()
            .Where(g => !g.IsDeleted && ((g.Status == "Open" && g.CreatedAt > since) || (mine.Contains(g.Id) && g.Status != "Closed")))
            .OrderByDescending(g => g.CreatedAt).Take(100).ToListAsync(ct);
        var ids = groups.Select(g => g.Id).ToList();
        var members = await (from m in _context.HomeGroupMembers.AsNoTracking()
                             join u in _context.Users.AsNoTracking() on m.UserId equals u.Id
                             where ids.Contains(m.GroupId)
                             orderby m.CreatedAt
                             select new { m.GroupId, m.UserId, m.AgreedPropertyId, u.FullName }).ToListAsync(ct);
        var homeIds = groups.Where(g => g.PropertyId != null).Select(g => g.PropertyId!.Value).ToList();
        var homes = await _context.Properties.AsNoTracking().Where(p => homeIds.Contains(p.Id)).Select(p => new { p.Id, p.Title, p.BaseRent }).ToListAsync(ct);

        return groups.Select(g =>
        {
            var home = homes.FirstOrDefault(h => h.Id == g.PropertyId);
            return new HomeGroupDto(g.Id, g.Title, g.Area, g.City, g.ForWhom, g.Size, g.MaxShare, g.MoveInMonth, g.Status, home?.Id, home?.Title, home?.BaseRent,
                mine.Contains(g.Id), g.CreatorId == viewerId,
                members.Where(m => m.GroupId == g.Id)
                    .Select(m => new HomeGroupMemberDto(Text.FirstName(m.FullName), g.PropertyId != null && m.AgreedPropertyId == g.PropertyId, m.UserId == viewerId)).ToList());
        }).ToList();
    }

    public async Task<Guid> CreateGroupAsync(Guid userId, HomeGroupInput dto, CancellationToken ct = default)
    {
        await RefuseDemoAsync(userId, ct);
        if (dto.Size is < 2 or > 8) throw new ValidationException("দলে ২ থেকে ৮ জন হতে পারে। / A group has 2 to 8 people.");
        if (dto.MaxShare is < 500 or > 200_000) throw new ValidationException("জনপ্রতি ভাড়া ঠিকভাবে দিন। / Please enter a valid amount per person.");
        if (await _context.HomeGroups.CountAsync(g => g.CreatorId == userId && g.Status == "Open" && !g.IsDeleted, ct) >= 2)
            throw new ValidationException("একসঙ্গে ২টির বেশি দল খোলা যায় না। / You can have two open groups.");
        var group = new HomeGroup
        {
            CreatorId = userId, Title = Required(dto.Title, 120), Area = Required(dto.Area, 120), City = Required(dto.City, 80), Size = dto.Size, MaxShare = dto.MaxShare,
            ForWhom = dto.ForWhom is "Female" or "Family" ? dto.ForWhom : "Male", MoveInMonth = LivingDates.Month(dto.MoveInMonth)
        };
        _context.HomeGroups.Add(group);
        _context.HomeGroupMembers.Add(new HomeGroupMember { GroupId = group.Id, UserId = userId });
        await _context.SaveChangesAsync(ct);
        return group.Id;
    }

    public async Task JoinGroupAsync(Guid userId, Guid groupId, CancellationToken ct = default)
    {
        await RefuseDemoAsync(userId, ct);
        var group = await OpenGroupAsync(groupId, ct);
        var members = await _context.HomeGroupMembers.AsNoTracking().Where(m => m.GroupId == groupId).ToListAsync(ct);
        if (members.Any(m => m.UserId == userId)) return;
        if (members.Count >= group.Size) throw new ValidationException("দলটি পূর্ণ হয়ে গেছে। / This group is full.");
        _context.HomeGroupMembers.Add(new HomeGroupMember { GroupId = groupId, UserId = userId });
        Notify(group.CreatorId, "দলে নতুন একজন / New group member", $"{await FirstNameAsync(userId, ct)}: {group.Title}", "/together");
        await _context.SaveChangesAsync(ct);
    }

    public async Task LeaveGroupAsync(Guid userId, Guid groupId, CancellationToken ct = default)
    {
        var group = await _context.HomeGroups.FirstOrDefaultAsync(g => g.Id == groupId && !g.IsDeleted, ct) ?? throw new NotFoundException("Group not found.");
        var member = await _context.HomeGroupMembers.FirstOrDefaultAsync(m => m.GroupId == groupId && m.UserId == userId, ct) ?? throw new NotFoundException("Group not found.");
        _context.HomeGroupMembers.Remove(member);
        // Without its creator nobody could choose a home.
        if (group.CreatorId == userId) group.Status = "Closed";
        await _context.SaveChangesAsync(ct);
    }

    public async Task ChooseHomeAsync(Guid userId, Guid groupId, Guid propertyId, CancellationToken ct = default)
    {
        var group = await OpenGroupAsync(groupId, ct);
        if (group.CreatorId != userId) throw new ValidationException("বাসা বেছে দেন দলের উদ্যোক্তা। / The person who started the group chooses the home.");
        var home = await _context.Properties.AsNoTracking().FirstOrDefaultAsync(p => p.Id == propertyId && p.IsApproved && p.IsActive && !p.IsDeleted, ct)
                   ?? throw new NotFoundException("Home not found.");
        group.PropertyId = home.Id;
        foreach (var member in await _context.HomeGroupMembers.Where(m => m.GroupId == groupId).ToListAsync(ct))
        {
            member.AgreedPropertyId = member.UserId == userId ? home.Id : null;
            if (member.UserId != userId) Notify(member.UserId, "দলের বাসা দেখুন / Look at the home", $"{group.Title}: {home.Title}", "/together");
        }
        await _context.SaveChangesAsync(ct);
    }

    /// <summary>The owner hears from the group only when it is complete and everybody has said yes to the same home.</summary>
    public async Task<bool> AgreeAsync(Guid userId, Guid groupId, CancellationToken ct = default)
    {
        var group = await OpenGroupAsync(groupId, ct);
        if (group.PropertyId is not { } propertyId) throw new ValidationException("এখনো কোনো বাসা বেছে নেওয়া হয়নি। / No home has been chosen yet.");
        var members = await _context.HomeGroupMembers.Where(m => m.GroupId == groupId).ToListAsync(ct);
        var me = members.FirstOrDefault(m => m.UserId == userId) ?? throw new NotFoundException("Group not found.");
        me.AgreedPropertyId = propertyId;
        var complete = members.Count == group.Size && members.All(m => m.AgreedPropertyId == propertyId);
        if (complete)
        {
            var home = await _context.Properties.AsNoTracking().FirstAsync(p => p.Id == propertyId, ct);
            var contact = await _context.Users.AsNoTracking().FirstAsync(u => u.Id == group.CreatorId, ct);
            group.Status = "Sent";
            Notify(home.OwnerId, "একটি দল বাসা নিতে চায় / A group wants your home",
                $"{home.Title}: {group.Size} জন, {group.MoveInMonth} থেকে। যোগাযোগ: {contact.FullName}, {contact.Phone}", "/portal/owner/properties");
            foreach (var member in members.Where(m => m.UserId != userId))
                Notify(member.UserId, "সবাই রাজি / Everybody agreed", $"{home.Title}: মালিককে জানানো হয়েছে। / The owner has been told.", "/together");
        }
        await _context.SaveChangesAsync(ct);
        return complete;
    }

    private async Task<HomeGroup> OpenGroupAsync(Guid id, CancellationToken ct) =>
        await _context.HomeGroups.FirstOrDefaultAsync(g => g.Id == id && g.Status == "Open" && !g.IsDeleted, ct) ?? throw new NotFoundException("This group is closed.");

    // ---- Seat swap ----

    public async Task<List<SeatSwapDto>> GetSwapsAsync(Guid? viewerId, CancellationToken ct = default)
    {
        var since = DateTime.UtcNow - Lifetime;
        var rows = await (from s in _context.SeatSwaps.AsNoTracking()
                          join p in _context.Properties.AsNoTracking() on s.PropertyId equals p.Id
                          join u in _context.Users.AsNoTracking() on s.UserId equals u.Id
                          where !s.IsDeleted && s.CreatedAt > since && (s.Status == "Open" || (s.UserId == viewerId && s.Status == "Agreed"))
                          orderby s.CreatedAt descending
                          select new { Swap = s, p.Title, p.Area, p.BaseRent, u.FullName }).Take(100).ToListAsync(ct);
        var mine = rows.Where(r => r.Swap.UserId == viewerId).Select(r => r.Swap.Id).ToList();
        var asks = await _context.SeatSwapRequests.AsNoTracking().Where(q => mine.Contains(q.ToSwapId) || mine.Contains(q.FromSwapId)).ToListAsync(ct);
        return rows.Select(r => new SeatSwapDto(r.Swap.Id, Text.FirstName(r.FullName), r.Swap.PropertyId, r.Title, r.Area, r.BaseRent, r.Swap.WantArea, r.Swap.Note, r.Swap.Status,
            r.Swap.UserId == viewerId, asks.Any(q => q.ToSwapId == r.Swap.Id && mine.Contains(q.FromSwapId)),
            !mine.Contains(r.Swap.Id) ? new() : (from q in asks
                                                where q.ToSwapId == r.Swap.Id
                                                join other in rows on q.FromSwapId equals other.Swap.Id
                                                select new SeatSwapAskDto(q.Id, Text.FirstName(other.FullName), other.Swap.PropertyId, other.Title, other.Area, other.BaseRent, q.Status)).ToList())).ToList();
    }

    public async Task CreateSwapAsync(Guid userId, SeatSwapInput dto, CancellationToken ct = default)
    {
        if (!(await HomeRecordService.LivedInAsync(_context, userId, ct)).Contains(dto.PropertyId))
            throw new ValidationException("আপনি এখন যে বাসায় থাকেন, শুধু সেটিই বদলাতে পারেন। / You can only swap the home you live in.");
        if (await _context.SeatSwaps.AnyAsync(s => s.UserId == userId && s.Status == "Open" && !s.IsDeleted, ct))
            throw new ValidationException("আপনার একটি বদলের পোস্ট খোলা আছে। / You already have an open swap.");
        _context.SeatSwaps.Add(new SeatSwap { UserId = userId, PropertyId = dto.PropertyId, WantArea = Required(dto.WantArea, 120), Note = Text.Clip(dto.Note, 300) });
        await _context.SaveChangesAsync(ct);
    }

    public async Task CloseSwapAsync(Guid userId, Guid swapId, CancellationToken ct = default)
    {
        var swap = await _context.SeatSwaps.FirstOrDefaultAsync(s => s.Id == swapId && s.UserId == userId, ct) ?? throw new NotFoundException("Swap not found.");
        swap.Status = "Closed";
        await _context.SaveChangesAsync(ct);
    }

    public async Task AskSwapAsync(Guid userId, Guid toSwapId, CancellationToken ct = default)
    {
        var from = await _context.SeatSwaps.AsNoTracking().FirstOrDefaultAsync(s => s.UserId == userId && s.Status == "Open" && !s.IsDeleted, ct)
                   ?? throw new ValidationException("আগে নিজের সিটের পোস্ট দিন। / Post your own seat first.");
        var to = await _context.SeatSwaps.AsNoTracking().FirstOrDefaultAsync(s => s.Id == toSwapId && s.UserId != userId && s.Status == "Open" && !s.IsDeleted, ct)
                 ?? throw new NotFoundException("This swap is closed.");
        if (await _context.SeatSwapRequests.AnyAsync(q => q.FromSwapId == from.Id && q.ToSwapId == to.Id, ct)) return;
        _context.SeatSwapRequests.Add(new SeatSwapRequest { FromSwapId = from.Id, ToSwapId = to.Id });
        Notify(to.UserId, "সিট বদলের অনুরোধ / Seat swap request", await FirstNameAsync(userId, ct), "/seat-swap");
        await _context.SaveChangesAsync(ct);
    }

    /// <summary>A yes tells both tenants and both owners. The owners make the change; no booking is moved here.</summary>
    public async Task AnswerSwapAsync(Guid userId, Guid requestId, bool accept, CancellationToken ct = default)
    {
        var request = await _context.SeatSwapRequests.FirstOrDefaultAsync(q => q.Id == requestId && q.Status == "Pending", ct) ?? throw new NotFoundException("Request not found.");
        var to = await _context.SeatSwaps.FirstOrDefaultAsync(s => s.Id == request.ToSwapId && s.UserId == userId, ct) ?? throw new NotFoundException("Request not found.");
        var from = await _context.SeatSwaps.FirstAsync(s => s.Id == request.FromSwapId, ct);
        if (!accept)
        {
            request.Status = "Declined";
            await _context.SaveChangesAsync(ct);
            return;
        }
        if (to.Status != "Open" || from.Status != "Open") throw new ValidationException("একজন এর মধ্যে অন্য কারও সঙ্গে রাজি হয়েছেন। / One of you has already agreed with somebody else.");
        (request.Status, to.Status, from.Status) = ("Accepted", "Agreed", "Agreed");
        var people = await _context.Users.AsNoTracking().Where(u => u.Id == to.UserId || u.Id == from.UserId).Select(u => new { u.Id, u.FullName, u.Phone }).ToListAsync(ct);
        var homes = await _context.Properties.AsNoTracking().Where(p => p.Id == to.PropertyId || p.Id == from.PropertyId).Select(p => new { p.Id, p.Title, p.OwnerId }).ToListAsync(ct);
        foreach (var (mine, other) in new[] { (to, from), (from, to) })
        {
            var partner = people.First(u => u.Id == other.UserId);
            var me = people.First(u => u.Id == mine.UserId);
            var home = homes.First(h => h.Id == mine.PropertyId);
            Notify(mine.UserId, "সিট বদলে দুজনই রাজি / You both agreed", $"{partner.FullName}, {partner.Phone}. এখন মালিকের অনুমতি নিন। / Now ask the owner.", "/seat-swap");
            Notify(home.OwnerId, "ভাড়াটিয়া সিট বদলাতে চান / A tenant wants to swap", $"{home.Title}: {me.FullName} ও {partner.FullName} ({partner.Phone})", "/portal/owner/tenants");
        }
        await _context.SaveChangesAsync(ct);
    }

    // ---- Visit buddy ----

    public async Task<BuddyBoardDto> GetBuddyBoardAsync(Guid userId, CancellationToken ct = default)
    {
        var since = DateTime.UtcNow - Lifetime;
        var rows = await (from b in _context.VisitBuddyRequests.AsNoTracking()
                          join p in _context.Properties.AsNoTracking() on b.PropertyId equals p.Id
                          join u in _context.Users.AsNoTracking() on b.UserId equals u.Id
                          where !b.IsDeleted && b.CreatedAt > since && b.Status != "Closed" && (b.Status == "Open" || b.UserId == userId || b.BuddyId == userId)
                          orderby b.CreatedAt descending
                          select new { Request = b, p.Title, p.Area, u.FullName }).Take(100).ToListAsync(ct);
        var buddyIds = rows.Where(r => r.Request.BuddyId != null).Select(r => r.Request.BuddyId!.Value).ToList();
        var buddies = await _context.Users.AsNoTracking().Where(u => buddyIds.Contains(u.Id)).Select(u => new { u.Id, u.FullName }).ToListAsync(ct);
        return new BuddyBoardDto(await HomeRecordService.IdentityCheckedAsync(_context, userId, ct), rows.Select(r => new BuddyDto(r.Request.Id, r.Request.PropertyId, r.Title, r.Area,
            r.Request.Reward, r.Request.Note, Text.FirstName(r.FullName), r.Request.Status, buddies.Where(u => u.Id == r.Request.BuddyId).Select(u => Text.FirstName(u.FullName)).FirstOrDefault(),
            r.Request.VideoUrl, r.Request.Report, r.Request.UserId == userId, r.Request.BuddyId == userId)).ToList());
    }

    public async Task AskBuddyAsync(Guid userId, BuddyInput dto, CancellationToken ct = default)
    {
        await RefuseDemoAsync(userId, ct);
        if (dto.Reward is < 0 or > 5000) throw new ValidationException("সম্মানী ০ থেকে ৫০০০ টাকার মধ্যে দিন। / Offer between ৳0 and ৳5000.");
        if (!await _context.Properties.AnyAsync(p => p.Id == dto.PropertyId && p.IsApproved && p.IsActive && !p.IsDeleted, ct)) throw new NotFoundException("Home not found.");
        if (await _context.VisitBuddyRequests.CountAsync(b => b.UserId == userId && (b.Status == "Open" || b.Status == "Taken") && !b.IsDeleted, ct) >= 3)
            throw new ValidationException("একসঙ্গে সর্বোচ্চ ৩টি অনুরোধ রাখা যায়। / You can have three open requests.");
        _context.VisitBuddyRequests.Add(new VisitBuddyRequest { UserId = userId, PropertyId = dto.PropertyId, Reward = dto.Reward, Note = Text.Clip(dto.Note, 300) });
        await _context.SaveChangesAsync(ct);
    }

    public async Task TakeBuddyAsync(Guid userId, Guid id, CancellationToken ct = default)
    {
        if (!await HomeRecordService.IdentityCheckedAsync(_context, userId, ct))
            throw new ValidationException("আগে নিজের NID যাচাই করান। / Have your own NID checked first.");
        // One statement, so two people cannot take the same request.
        var taken = await _context.VisitBuddyRequests.Where(b => b.Id == id && b.Status == "Open" && b.UserId != userId)
            .ExecuteUpdateAsync(set => set.SetProperty(b => b.Status, "Taken").SetProperty(b => b.BuddyId, (Guid?)userId), ct);
        if (taken == 0) throw new ValidationException("কেউ আগেই রাজি হয়েছেন। / Somebody has already taken this.");
        var request = await _context.VisitBuddyRequests.AsNoTracking().FirstAsync(b => b.Id == id, ct);
        var me = await _context.Users.AsNoTracking().FirstAsync(u => u.Id == userId, ct);
        Notify(request.UserId, "একজন বাসা দেখতে যাবেন / Somebody will visit", $"{me.FullName}, {me.Phone}", "/visit-buddy");
        await _context.SaveChangesAsync(ct);
    }

    public async Task ReportBuddyAsync(Guid userId, Guid id, BuddyReportInput dto, CancellationToken ct = default)
    {
        var request = await _context.VisitBuddyRequests.FirstOrDefaultAsync(b => b.Id == id && b.BuddyId == userId && b.Status == "Taken", ct) ?? throw new NotFoundException("Request not found.");
        var video = Text.Clip(dto.VideoUrl, 500);
        if (video.Length > 0) video = VideoLink.Require(video);
        (request.VideoUrl, request.Report, request.Status) = (video, Required(dto.Report, 1000), "Done");
        Notify(request.UserId, "বাসার খবর এসেছে / The visit report is here", request.Report, "/visit-buddy");
        await _context.SaveChangesAsync(ct);
    }

    public async Task CloseBuddyAsync(Guid userId, Guid id, CancellationToken ct = default)
    {
        var request = await _context.VisitBuddyRequests.FirstOrDefaultAsync(b => b.Id == id && b.UserId == userId, ct) ?? throw new NotFoundException("Request not found.");
        request.Status = "Closed";
        await _context.SaveChangesAsync(ct);
    }

    // ---- Shared ----

    private async Task<string> FirstNameAsync(Guid userId, CancellationToken ct) =>
        Text.FirstName(await _context.Users.Where(u => u.Id == userId).Select(u => u.FullName).FirstAsync(ct));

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

    private void Notify(Guid userId, string title, string message, string url) =>
        _context.Notifications.Add(new Notification { UserId = userId, Title = title, Message = Text.Clip(message, 500), Category = "System", TargetUrl = url });
}
