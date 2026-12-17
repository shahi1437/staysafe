using System.Globalization;
using System.Security.Cryptography;
using Microsoft.EntityFrameworkCore;
using StaySpace.Application.Common.Exceptions;
using StaySpace.Application.Features.Household.DTOs;
using StaySpace.Domain.Entities.Community;
using StaySpace.Infrastructure.Persistence;

namespace StaySpace.Infrastructure.Services;

/// <summary>Meals, shopping and the month-end settlement of a shared mess.</summary>
public class MessService
{
    private const int MaxMessesPerUser = 5;
    private const int MaxMembers = 60;
    private const string CodeLetters = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
    private static readonly string[] Kinds = { "Bazar", "Shared", "Deposit" };
    private readonly StaySpaceDbContext _context;

    public MessService(StaySpaceDbContext context) => _context = context;

    public async Task<List<MessListItemDto>> GetMineAsync(Guid userId, CancellationToken ct = default)
    {
        var ids = await _context.MessMembers.AsNoTracking().Where(m => m.UserId == userId && m.IsActive).Select(m => m.MessId).ToListAsync(ct);
        var messes = await _context.Messes.AsNoTracking().Where(m => ids.Contains(m.Id) && !m.IsDeleted).OrderBy(m => m.CreatedAt).ToListAsync(ct);
        var counts = (await _context.MessMembers.AsNoTracking().Where(m => ids.Contains(m.MessId) && m.IsActive).Select(m => m.MessId).ToListAsync(ct))
            .GroupBy(x => x).ToDictionary(g => g.Key, g => g.Count());
        return messes.Select(m => new MessListItemDto
        {
            Id = m.Id, Name = m.Name, IsManager = m.ManagerUserId == userId, MemberCount = counts.GetValueOrDefault(m.Id)
        }).ToList();
    }

    public async Task<Guid> CreateAsync(Guid userId, CreateMessDto dto, CancellationToken ct = default)
    {
        var name = Required(dto.Name, 80);
        if (await _context.Messes.CountAsync(m => m.ManagerUserId == userId && !m.IsDeleted, ct) >= MaxMessesPerUser)
            throw new ValidationException($"একজন সর্বোচ্চ {MaxMessesPerUser}টি মেস চালাতে পারেন। / You can manage up to {MaxMessesPerUser} messes.");

        var mess = new Mess { Name = name, ManagerUserId = userId, JoinCode = NewCode() };
        _context.Messes.Add(mess);
        _context.MessMembers.Add(new MessMember { MessId = mess.Id, UserId = userId, Name = await NameOfAsync(userId, ct) });
        await _context.SaveChangesAsync(ct);
        return mess.Id;
    }

    public async Task<Guid> JoinAsync(Guid userId, JoinMessDto dto, CancellationToken ct = default)
    {
        var code = (dto.Code ?? string.Empty).Trim().ToUpperInvariant();
        var mess = await _context.Messes.AsNoTracking().FirstOrDefaultAsync(m => m.JoinCode == code && !m.IsDeleted, ct)
                   ?? throw new ValidationException("কোডটি মেলেনি। মেস ম্যানেজারের কাছে আবার জেনে নিন। / This code does not match a mess.");

        var members = await _context.MessMembers.Where(m => m.MessId == mess.Id).ToListAsync(ct);
        var me = members.FirstOrDefault(m => m.UserId == userId);
        if (me != null)
        {
            me.IsActive = true;
        }
        else
        {
            if (members.Count(m => m.IsActive) >= MaxMembers) throw new ValidationException("This mess is full.");
            _context.MessMembers.Add(new MessMember { MessId = mess.Id, UserId = userId, Name = await NameOfAsync(userId, ct) });
        }
        await _context.SaveChangesAsync(ct);
        return mess.Id;
    }

    public async Task AddMemberAsync(Guid userId, Guid messId, AddMessMemberDto dto, CancellationToken ct = default)
    {
        await RequireManagerAsync(userId, messId, ct);
        if (await _context.MessMembers.CountAsync(m => m.MessId == messId && m.IsActive, ct) >= MaxMembers)
            throw new ValidationException("This mess is full.");
        _context.MessMembers.Add(new MessMember { MessId = messId, Name = Required(dto.Name, 80) });
        await _context.SaveChangesAsync(ct);
    }

    /// <summary>The person leaves, but earlier months keep their meals and payments.</summary>
    public async Task RemoveMemberAsync(Guid userId, Guid messId, Guid memberId, CancellationToken ct = default)
    {
        var mess = await RequireMemberAsync(userId, messId, ct);
        var member = await _context.MessMembers.FirstOrDefaultAsync(m => m.Id == memberId && m.MessId == messId, ct)
                     ?? throw new NotFoundException("Member not found.");
        if (mess.ManagerUserId != userId && member.UserId != userId)
            throw new ValidationException("Only the manager can remove another member.");
        if (member.UserId == mess.ManagerUserId)
            throw new ValidationException("ম্যানেজার নিজেকে বাদ দিতে পারেন না। / The manager cannot leave the mess.");
        member.IsActive = false;
        await _context.SaveChangesAsync(ct);
    }

    public async Task<string> RenewCodeAsync(Guid userId, Guid messId, CancellationToken ct = default)
    {
        var mess = await RequireManagerAsync(userId, messId, ct);
        mess.JoinCode = NewCode();
        await _context.SaveChangesAsync(ct);
        return mess.JoinCode;
    }

    public async Task SetMealAsync(Guid userId, Guid messId, SetMessMealDto dto, CancellationToken ct = default)
    {
        var mess = await RequireMemberAsync(userId, messId, ct);
        var day = ReadDay(dto.Day);
        if (dto.Meals is < 0 or > 20 || dto.Meals * 2 != Math.Floor(dto.Meals * 2))
            throw new ValidationException("মিল ০ থেকে ২০ এর মধ্যে দিন, আধা মিলও চলবে। / Enter 0 to 20 meals, halves are fine.");
        var member = await _context.MessMembers.AsNoTracking().FirstOrDefaultAsync(m => m.Id == dto.MemberId && m.MessId == messId, ct)
                     ?? throw new NotFoundException("Member not found.");
        if (mess.ManagerUserId != userId && member.UserId != userId)
            throw new ValidationException("অন্যের মিল শুধু ম্যানেজার বদলাতে পারেন। / Only the manager can change another person's meals.");
        var dhaka = DateTime.UtcNow.AddHours(6);
        if (mess.ManagerUserId != userId && mess.MealCutoffHour is { } hour && string.CompareOrdinal(day, LivingDates.DhakaDay(DateTime.UtcNow)) <= 0
            && (dhaka.Hour >= hour || string.CompareOrdinal(day, LivingDates.DhakaDay(DateTime.UtcNow)) < 0))
            throw new ValidationException($"মিল বদলের সময় শেষ (রাত-দিন {hour}:00)। ম্যানেজারকে বলুন। / Meals are closed since {hour}:00. Ask the manager.");

        var meal = await _context.MessMeals.FirstOrDefaultAsync(m => m.MemberId == member.Id && m.Day == day, ct);
        if (meal == null)
            _context.MessMeals.Add(new MessMeal { MessId = messId, MemberId = member.Id, Day = day, Meals = dto.Meals });
        else
            (meal.Meals, meal.UpdatedAt) = (dto.Meals, DateTime.UtcNow);
        await _context.SaveChangesAsync(ct);
    }

    public async Task AddEntryAsync(Guid userId, Guid messId, AddMessEntryDto dto, CancellationToken ct = default)
    {
        var mess = await RequireMemberAsync(userId, messId, ct);
        var kind = Kinds.FirstOrDefault(k => k == dto.Kind) ?? throw new ValidationException("Unknown kind of entry.");
        if (dto.Amount is <= 0 or > 1_000_000)
            throw new ValidationException("টাকার পরিমাণ ঠিকভাবে দিন। / Please enter a valid amount.");
        if (kind == "Deposit" && dto.MemberId == null)
            throw new ValidationException("কে টাকা দিয়েছেন বেছে নিন। / Choose who gave the money.");
        if (mess.ManagerUserId != userId)
        {
            // A member may write down their own shopping. Money handed to the manager is written by the manager.
            var isMine = dto.MemberId != null && await _context.MessMembers.AnyAsync(m => m.Id == dto.MemberId && m.MessId == messId && m.UserId == userId, ct);
            if (!isMine || kind == "Deposit")
                throw new ValidationException("এটি শুধু ম্যানেজার যোগ করতে পারেন। / Only the manager can add this.");
        }
        else if (dto.MemberId != null && !await _context.MessMembers.AnyAsync(m => m.Id == dto.MemberId && m.MessId == messId, ct))
        {
            throw new NotFoundException("Member not found.");
        }

        _context.MessEntries.Add(new MessEntry
        {
            MessId = messId, MemberId = dto.MemberId, Day = ReadDay(dto.Day), Kind = kind,
            Amount = Math.Round(dto.Amount, 2), Note = Text.Clip(dto.Note, 200), AddedByUserId = userId
        });
        await _context.SaveChangesAsync(ct);
    }

    public async Task DeleteEntryAsync(Guid userId, Guid messId, Guid entryId, CancellationToken ct = default)
    {
        var mess = await RequireMemberAsync(userId, messId, ct);
        var entry = await _context.MessEntries.FirstOrDefaultAsync(e => e.Id == entryId && e.MessId == messId && !e.IsDeleted, ct)
                    ?? throw new NotFoundException("Entry not found.");
        if (mess.ManagerUserId != userId && entry.AddedByUserId != userId)
            throw new ValidationException("Only the manager can delete this.");
        entry.IsDeleted = true;
        await _context.SaveChangesAsync(ct);
    }

    public async Task DeleteMessAsync(Guid userId, Guid messId, CancellationToken ct = default)
    {
        (await RequireManagerAsync(userId, messId, ct)).IsDeleted = true;
        await _context.SaveChangesAsync(ct);
    }

    public async Task<MessMonthDto> GetMonthAsync(Guid userId, Guid messId, string? month, CancellationToken ct = default)
    {
        var mess = await RequireMemberAsync(userId, messId, ct);
        var key = string.IsNullOrWhiteSpace(month) ? DateTime.UtcNow.AddHours(6).ToString("yyyy-MM", CultureInfo.InvariantCulture) : month.Trim();
        if (!DateTime.TryParseExact(key, "yyyy-MM", CultureInfo.InvariantCulture, DateTimeStyles.None, out _))
            throw new ValidationException("Unknown month.");

        var members = await _context.MessMembers.AsNoTracking().Where(m => m.MessId == messId).OrderBy(m => m.CreatedAt).ToListAsync(ct);
        var meals = await _context.MessMeals.AsNoTracking().Where(m => m.MessId == messId && m.Day.StartsWith(key)).ToListAsync(ct);
        var entries = await _context.MessEntries.AsNoTracking().Where(e => e.MessId == messId && !e.IsDeleted && e.Day.StartsWith(key)).ToListAsync(ct);

        var isManager = mess.ManagerUserId == userId;
        var result = Settle(members, meals, entries);
        result.Id = mess.Id;
        result.Name = mess.Name;
        result.Month = key;
        result.IsManager = isManager;
        result.JoinCode = isManager ? mess.JoinCode : null;
        result.MyMemberId = members.FirstOrDefault(m => m.UserId == userId)?.Id;
        result.MealCutoffHour = mess.MealCutoffHour;
        result.Duties = (await _context.MessDuties.AsNoTracking().Where(d => d.MessId == messId && d.Day.StartsWith(key)).OrderBy(d => d.Day).ToListAsync(ct))
            .Select(d => new MessDutyDto(d.Day, d.MemberId)).ToList();
        result.Entries = entries.OrderByDescending(e => e.Day).ThenByDescending(e => e.CreatedAt).Select(e => new MessEntryDto
        {
            Id = e.Id, MemberId = e.MemberId, Day = e.Day, Kind = e.Kind, Amount = e.Amount, Note = e.Note,
            CanDelete = isManager || e.AddedByUserId == userId
        }).ToList();
        return result;
    }

    /// <summary>
    /// Meal rate = shopping / all meals. Everyone owes their meals times the rate plus an equal part of the shared costs,
    /// and has paid their deposits and whatever they bought themselves.
    /// </summary>
    public static MessMonthDto Settle(List<MessMember> members, List<MessMeal> meals, List<MessEntry> entries)
    {
        decimal Total(string kind) => entries.Where(e => e.Kind == kind).Sum(e => e.Amount);
        var mealsOf = meals.GroupBy(m => m.MemberId).ToDictionary(g => g.Key, g => g.Sum(m => m.Meals));
        var paidBy = entries.Where(e => e.MemberId != null).GroupBy(e => e.MemberId!.Value).ToDictionary(g => g.Key, g => g.Sum(e => e.Amount));
        // Somebody who left counts only in months in which they ate or paid.
        var present = members.Where(m => m.IsActive || mealsOf.GetValueOrDefault(m.Id) > 0 || paidBy.ContainsKey(m.Id)).ToList();

        var (bazar, shared, deposits, totalMeals) = (Total("Bazar"), Total("Shared"), Total("Deposit"), mealsOf.Values.Sum());
        var rate = totalMeals > 0 ? bazar / totalMeals : 0m;
        var sharePerPerson = present.Count > 0 ? shared / present.Count : 0m;

        return new MessMonthDto
        {
            TotalMeals = totalMeals,
            BazarTotal = bazar,
            SharedTotal = shared,
            DepositTotal = deposits,
            MealRate = Math.Round(rate, 2),
            CashInHand = deposits - entries.Where(e => e.MemberId == null).Sum(e => e.Amount),
            Meals = meals.Where(m => m.Meals > 0).Select(m => new MessMealDto { MemberId = m.MemberId, Day = m.Day, Meals = m.Meals }).ToList(),
            Members = present.Select(m =>
            {
                var count = mealsOf.GetValueOrDefault(m.Id);
                var paid = paidBy.GetValueOrDefault(m.Id);
                return new MessMemberMonthDto
                {
                    Id = m.Id, Name = m.Name, IsActive = m.IsActive, HasAccount = m.UserId != null, Meals = count,
                    MealCost = Math.Round(count * rate, 2), SharedCost = Math.Round(sharePerPerson, 2), Paid = paid,
                    Balance = Math.Round(paid - count * rate - sharePerPerson, 2)
                };
            }).ToList()
        };
    }

    /// <summary>Who does the shopping on a day. An empty member clears the day.</summary>
    public async Task SetDutyAsync(Guid userId, Guid messId, MessDutyInput dto, CancellationToken ct = default)
    {
        await RequireManagerAsync(userId, messId, ct);
        var day = LivingDates.Day(dto.Day);
        var duty = await _context.MessDuties.FirstOrDefaultAsync(d => d.MessId == messId && d.Day == day, ct);
        if (dto.MemberId is not { } memberId)
        {
            if (duty != null) _context.MessDuties.Remove(duty);
        }
        else
        {
            if (!await _context.MessMembers.AnyAsync(m => m.Id == memberId && m.MessId == messId && m.IsActive, ct)) throw new NotFoundException("Member not found.");
            if (duty == null) _context.MessDuties.Add(new MessDuty { MessId = messId, MemberId = memberId, Day = day });
            else duty.MemberId = memberId;
        }
        await _context.SaveChangesAsync(ct);
    }

    public async Task SetCutoffAsync(Guid userId, Guid messId, int? hour, CancellationToken ct = default)
    {
        var mess = await RequireManagerAsync(userId, messId, ct);
        if (hour is < 0 or > 23) throw new ValidationException("Unknown hour.");
        mess.MealCutoffHour = hour;
        await _context.SaveChangesAsync(ct);
    }

    private async Task<Mess> RequireMemberAsync(Guid userId, Guid messId, CancellationToken ct)
    {
        var mess = await _context.Messes.FirstOrDefaultAsync(m => m.Id == messId && !m.IsDeleted, ct);
        // The same answer for "does not exist" and "not yours", so ids cannot be tried out.
        if (mess == null || !await _context.MessMembers.AnyAsync(m => m.MessId == messId && m.UserId == userId && m.IsActive, ct))
            throw new NotFoundException("Mess not found.");
        return mess;
    }

    private async Task<Mess> RequireManagerAsync(Guid userId, Guid messId, CancellationToken ct)
    {
        var mess = await RequireMemberAsync(userId, messId, ct);
        return mess.ManagerUserId == userId ? mess : throw new ValidationException("এটি শুধু ম্যানেজার করতে পারেন। / Only the manager can do this.");
    }

    private async Task<string> NameOfAsync(Guid userId, CancellationToken ct) =>
        Text.Clip(await _context.Users.AsNoTracking().Where(u => u.Id == userId).Select(u => u.FullName).FirstOrDefaultAsync(ct) ?? "Member", 80);

    private static string Required(string? value, int max)
    {
        var text = Text.Clip(value, max);
        return text.Length >= 2 ? text : throw new ValidationException("নাম লিখুন। / Please enter a name.");
    }

    private static string ReadDay(string? value) =>
        DateTime.TryParseExact(value, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var day)
        && day.Year >= 2020 && day <= DateTime.UtcNow.AddDays(40)
            ? value!
            : throw new ValidationException("তারিখ ঠিকভাবে দিন। / Please choose a valid date.");

    private static string NewCode() => string.Concat(Enumerable.Range(0, 8).Select(_ => CodeLetters[RandomNumberGenerator.GetInt32(CodeLetters.Length)]));
}
