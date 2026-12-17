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

/// <summary>Records both sides can rely on: rent history, what a home is like, its condition, the meter and the owner's money.</summary>
public class HomeRecordService
{
    /// <summary>With fewer answers the owner would know who said what.</summary>
    private const int MinPeople = 2;
    private const int MaxPhotosPerStage = 20;
    private readonly StaySpaceDbContext _context;

    public HomeRecordService(StaySpaceDbContext context) => _context = context;

    internal static async Task<List<Guid>> LivedInAsync(StaySpaceDbContext db, Guid userId, CancellationToken ct)
    {
        var booked = await Tenancies.ActiveBookings(db).Where(b => b.SeekerId == userId).Select(b => b.PropertyId).ToListAsync(ct);
        var recorded = await Tenancies.ActiveHistories(db).Where(h => h.TenantUserId == userId).Select(h => h.PropertyId).ToListAsync(ct);
        return booked.Concat(recorded).Distinct().ToList();
    }

    internal static async Task<bool> IdentityCheckedAsync(StaySpaceDbContext db, Guid userId, CancellationToken ct) =>
        await db.OwnerKycDocuments.AnyAsync(k => k.UserId == userId && k.VerificationStatus == "Verified", ct)
        || await db.TenantDocuments.AnyAsync(d => d.UserId == userId && !d.IsDeleted && (d.VerificationStatus == "Verified" || d.VerificationStatus == "Approved"), ct);

    // ---- The tenant's own card ----

    public async Task<TenantCardStateDto> GetMyCardAsync(Guid userId, CancellationToken ct = default) =>
        new(await BuildCardAsync(userId, ct), (await _context.TenantCards.AsNoTracking().FirstOrDefaultAsync(c => c.UserId == userId, ct))?.Token);

    public async Task<string> ShareCardAsync(Guid userId, CancellationToken ct = default)
    {
        var card = await _context.TenantCards.FirstOrDefaultAsync(c => c.UserId == userId, ct);
        if (card == null)
        {
            card = new TenantCard { UserId = userId };
            _context.TenantCards.Add(card);
        }
        card.Token = Convert.ToHexString(RandomNumberGenerator.GetBytes(20)).ToLowerInvariant();
        await _context.SaveChangesAsync(ct);
        return card.Token;
    }

    public async Task StopCardAsync(Guid userId, CancellationToken ct = default)
    {
        if (await _context.TenantCards.FirstOrDefaultAsync(c => c.UserId == userId, ct) is not { } card) return;
        _context.TenantCards.Remove(card);
        await _context.SaveChangesAsync(ct);
    }

    public async Task<TenantCardDto> GetCardAsync(string token, CancellationToken ct = default)
    {
        var card = await _context.TenantCards.AsNoTracking().FirstOrDefaultAsync(c => c.Token == token, ct) ?? throw new NotFoundException("This link no longer works.");
        return await BuildCardAsync(card.UserId, ct);
    }

    /// <summary>Counts only. No amounts, addresses or owners, and nothing is turned into a score.</summary>
    private async Task<TenantCardDto> BuildCardAsync(Guid userId, CancellationToken ct)
    {
        var user = await _context.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == userId && u.IsActive && !u.IsDeleted, ct) ?? throw new NotFoundException("This link no longer works.");
        var bills = await _context.Invoices.AsNoTracking().Where(i => i.TenantId == userId && !i.IsDeleted).Select(i => new { i.PropertyId, i.Status, i.DueDate, i.PaidAt }).ToListAsync(ct);
        var paid = bills.Where(b => b.Status == InvoiceStatus.Paid).ToList();
        // A payment on the due day itself is on time.
        var onTime = paid.Count(b => b.PaidAt == null || b.PaidAt.Value.Date <= b.DueDate.Date);
        var homes = bills.Select(b => b.PropertyId).Concat(await LivedInAsync(_context, userId, ct)).Distinct().Count();
        return new TenantCardDto(Text.FirstName(user.FullName), await IdentityCheckedAsync(_context, userId, ct), Text.AsUtc(user.CreatedAt), homes,
            paid.Count, onTime, paid.Count - onTime, bills.Count(b => b.Status != InvoiceStatus.Paid && b.DueDate < DateTime.UtcNow));
    }

    // ---- What the home is really like ----

    public async Task<HomeRealityDto> GetRealityAsync(Guid propertyId, CancellationToken ct = default)
    {
        var rows = await _context.HomeRealities.AsNoTracking().Where(r => r.PropertyId == propertyId && !r.IsDeleted).ToListAsync(ct);
        if (rows.Count < MinPeople) return new HomeRealityDto(rows.Count, null, null, null, null, null);
        double Mean(Func<HomeReality, int> pick) => Math.Round(rows.Average(pick), 1);
        return new HomeRealityDto(rows.Count, Mean(r => r.Water), Mean(r => r.Power), Mean(r => r.Rain), Mean(r => r.Quiet), Mean(r => r.Network));
    }

    public async Task<HomeRealityInput?> GetMyRealityAsync(Guid userId, Guid propertyId, CancellationToken ct = default) =>
        await _context.HomeRealities.AsNoTracking().FirstOrDefaultAsync(r => r.PropertyId == propertyId && r.UserId == userId, ct) is { } r
            ? new HomeRealityInput(r.Water, r.Power, r.Rain, r.Quiet, r.Network)
            : null;

    public async Task SaveRealityAsync(Guid userId, Guid propertyId, HomeRealityInput dto, CancellationToken ct = default)
    {
        if (!(await LivedInAsync(_context, userId, ct)).Contains(propertyId))
            throw new ValidationException("শুধু এই বাসার ভাড়াটিয়া জানাতে পারেন। / Only people who live here can answer.");
        if (new[] { dto.Water, dto.Power, dto.Rain, dto.Quiet, dto.Network }.Any(v => v is < 1 or > 3)) throw new ValidationException("Please answer every question.");
        var row = await _context.HomeRealities.FirstOrDefaultAsync(r => r.PropertyId == propertyId && r.UserId == userId, ct);
        if (row == null)
        {
            row = new HomeReality { PropertyId = propertyId, UserId = userId };
            _context.HomeRealities.Add(row);
        }
        (row.Water, row.Power, row.Rain, row.Quiet, row.Network, row.UpdatedAt) = (dto.Water, dto.Power, dto.Rain, dto.Quiet, dto.Network, DateTime.UtcNow);
        await _context.SaveChangesAsync(ct);
    }

    // ---- Photos of moving in and out ----

    /// <summary>The owner sees everybody's photos, a tenant only the ones of their own stay.</summary>
    public async Task<List<HandoverPhotoDto>> GetPhotosAsync(Guid userId, Guid propertyId, CancellationToken ct = default)
    {
        var isOwner = await IsOwnerAsync(userId, propertyId, ct);
        return await (from h in _context.HandoverPhotos.AsNoTracking()
                      join u in _context.Users.AsNoTracking() on h.AuthorId equals u.Id
                      where h.PropertyId == propertyId && !h.IsDeleted && (isOwner || h.TenantId == userId)
                      orderby h.CreatedAt
                      select new HandoverPhotoDto
                      {
                          Id = h.Id, TenantId = h.TenantId, Stage = h.Stage, Room = h.Room, Url = h.Url, AuthorName = u.FullName, CreatedAt = h.CreatedAt, CanDelete = h.AuthorId == userId
                      }).Take(400).ToListAsync(ct);
    }

    public async Task AddPhotoAsync(Guid userId, Guid propertyId, HandoverPhotoInput dto, string storedPath, CancellationToken ct = default)
    {
        var isOwner = await IsOwnerAsync(userId, propertyId, ct);
        var tenantId = isOwner ? dto.TenantId ?? throw new ValidationException("কোন ভাড়াটিয়া, বেছে নিন। / Choose the tenant.") : userId;
        if (!(await LivedInAsync(_context, tenantId, ct)).Contains(propertyId)) throw new NotFoundException("Home not found.");
        var stage = dto.Stage == "Out" ? "Out" : "In";
        if (await _context.HandoverPhotos.CountAsync(h => h.PropertyId == propertyId && h.TenantId == tenantId && h.Stage == stage && !h.IsDeleted, ct) >= MaxPhotosPerStage)
            throw new ValidationException($"সর্বোচ্চ {MaxPhotosPerStage}টি ছবি রাখা যায়। / You can keep {MaxPhotosPerStage} photos.");
        _context.HandoverPhotos.Add(new HandoverPhoto { PropertyId = propertyId, TenantId = tenantId, AuthorId = userId, Stage = stage, Room = Required(dto.Room, 80), Url = storedPath });
        await _context.SaveChangesAsync(ct);
    }

    public async Task RemovePhotoAsync(Guid userId, Guid photoId, CancellationToken ct = default)
    {
        var photo = await _context.HandoverPhotos.FirstOrDefaultAsync(h => h.Id == photoId && h.AuthorId == userId && !h.IsDeleted, ct) ?? throw new NotFoundException("Photo not found.");
        // After a day a photo is evidence for both sides.
        if (photo.CreatedAt < DateTime.UtcNow.AddDays(-1)) throw new ValidationException("২৪ ঘণ্টা পর ছবি মোছা যায় না। / A photo cannot be deleted after 24 hours.");
        photo.IsDeleted = true;
        await _context.SaveChangesAsync(ct);
    }

    // ---- Sub-meter ----

    public async Task<MeterBoardDto> GetMeterAsync(Guid userId, Guid propertyId, CancellationToken ct = default)
    {
        var isOwner = await IsOwnerAsync(userId, propertyId, ct);
        var residents = isOwner ? await ResidentsAsync(propertyId, ct) : new List<ResidentDto>();
        var rows = await (from m in _context.MeterReadings.AsNoTracking()
                          join u in _context.Users.AsNoTracking() on m.TenantId equals u.Id
                          where m.PropertyId == propertyId && !m.IsDeleted && (isOwner || m.TenantId == userId)
                          orderby m.Month descending, u.FullName
                          select new { Reading = m, u.FullName }).Take(200).ToListAsync(ct);
        return new MeterBoardDto(residents, rows.Select(r => new MeterDto(r.Reading.Id, r.Reading.TenantId, r.FullName, r.Reading.Month, r.Reading.Previous, r.Reading.Current,
            r.Reading.UnitPrice, Amount(r.Reading), r.Reading.InvoiceId != null)).ToList());
    }

    /// <summary>Saves the reading and, when this month's bill is still untouched, puts the amount into it. Saving again later tries again.</summary>
    public async Task<bool> SaveMeterAsync(Guid ownerId, Guid propertyId, MeterInput dto, CancellationToken ct = default)
    {
        if (!await IsOwnerAsync(ownerId, propertyId, ct)) throw new ValidationException("Only the owner can write meter readings.");
        if (!(await LivedInAsync(_context, dto.TenantId, ct)).Contains(propertyId)) throw new NotFoundException("Tenant not found.");
        var month = LivingDates.Month(dto.Month);
        if (dto.Previous < 0 || dto.Current < dto.Previous || dto.Current - dto.Previous > 5000)
            throw new ValidationException("রিডিং ঠিকভাবে দিন, এখনকারটা আগের চেয়ে কম হবে না। / Check the readings.");
        if (dto.UnitPrice is <= 0 or > 50) throw new ValidationException("ইউনিটের দাম ঠিকভাবে দিন। / Check the price per unit.");

        var reading = await _context.MeterReadings.FirstOrDefaultAsync(m => m.PropertyId == propertyId && m.TenantId == dto.TenantId && m.Month == month, ct);
        if (reading?.InvoiceId != null) throw new ValidationException("এ মাসের বিদ্যুৎ বিলে যোগ হয়ে গেছে। / This month is already in the bill.");
        if (reading == null)
        {
            reading = new MeterReading { PropertyId = propertyId, TenantId = dto.TenantId, Month = month };
            _context.MeterReadings.Add(reading);
        }
        (reading.Previous, reading.Current, reading.UnitPrice) = (dto.Previous, dto.Current, dto.UnitPrice);

        var (year, number) = (int.Parse(month[..4], CultureInfo.InvariantCulture), int.Parse(month[5..], CultureInfo.InvariantCulture));
        var invoice = await _context.Invoices.Include(i => i.Payments)
            .FirstOrDefaultAsync(i => i.TenantId == dto.TenantId && i.PropertyId == propertyId && i.Year == year && i.Month == number && !i.IsDeleted, ct);
        var amount = Amount(reading);
        if (invoice != null && invoice.Status != InvoiceStatus.Paid && invoice.Payments.Count == 0)
        {
            invoice.UtilityAmount += amount;
            invoice.TotalAmount += amount;
            reading.InvoiceId = invoice.Id;
            _context.Notifications.Add(new Notification
            {
                UserId = dto.TenantId, Title = "বিদ্যুৎ বিল যোগ হয়েছে / Electricity added", Category = "System", TargetUrl = "/portal/tenant/home",
                Message = $"{month}: {dto.Previous:0.##} → {dto.Current:0.##}, ৳{amount:N0}"
            });
        }
        await _context.SaveChangesAsync(ct);
        return reading.InvoiceId != null;
    }

    private static decimal Amount(MeterReading m) => Math.Round((m.Current - m.Previous) * m.UnitPrice, 0, MidpointRounding.AwayFromZero);

    private async Task<List<ResidentDto>> ResidentsAsync(Guid propertyId, CancellationToken ct)
    {
        var booked = await Tenancies.ActiveBookings(_context).Where(b => b.PropertyId == propertyId).Select(b => b.SeekerId).ToListAsync(ct);
        var recorded = await Tenancies.ActiveHistories(_context).Where(h => h.PropertyId == propertyId && h.TenantUserId != null).Select(h => h.TenantUserId!.Value).ToListAsync(ct);
        var ids = booked.Concat(recorded).Distinct().ToList();
        return await _context.Users.AsNoTracking().Where(u => ids.Contains(u.Id)).OrderBy(u => u.FullName).Select(u => new ResidentDto(u.Id, u.FullName)).ToListAsync(ct);
    }

    // ---- The owner's year ----

    public async Task<OwnerMoneyDto> GetMoneyAsync(Guid ownerId, int year, CancellationToken ct = default)
    {
        if (year is < 2020 or > 2100) throw new ValidationException("Unknown year.");
        var homes = await _context.Properties.AsNoTracking().Where(p => p.OwnerId == ownerId).Select(p => p.Id).ToListAsync(ct);
        var bills = await _context.Invoices.AsNoTracking().Include(i => i.Payments).Where(i => homes.Contains(i.PropertyId) && !i.IsDeleted).ToListAsync(ct);
        var prefix = year.ToString(CultureInfo.InvariantCulture) + "-";
        var costs = await _context.HomeLogEntries.AsNoTracking().Where(l => homes.Contains(l.PropertyId) && l.PaidBy == "Owner" && !l.IsDeleted && l.Day.StartsWith(prefix))
            .Select(l => new { l.Day, l.Cost }).ToListAsync(ct);
        var payments = bills.SelectMany(b => b.Payments).Select(p => new { At = Text.AsUtc(p.PaidAt).AddHours(6), p.Amount }).Where(p => p.At.Year == year).ToList();
        return new OwnerMoneyDto(year, Enumerable.Range(1, 12).Select(m => new MoneyMonthDto(m,
            // An unpaid earlier month is carried into the next bill; count it only once.
            bills.Where(b => b.Year == year && b.Month == m).Sum(b => b.RentAmount + b.UtilityAmount),
            payments.Where(p => p.At.Month == m).Sum(p => p.Amount),
            costs.Where(c => c.Day.StartsWith($"{prefix}{m:00}", StringComparison.Ordinal)).Sum(c => c.Cost))).ToList());
    }

    private async Task<bool> IsOwnerAsync(Guid userId, Guid propertyId, CancellationToken ct)
    {
        if (await _context.Properties.AnyAsync(p => p.Id == propertyId && p.OwnerId == userId && !p.IsDeleted, ct)) return true;
        return (await LivedInAsync(_context, userId, ct)).Contains(propertyId) ? false : throw new NotFoundException("Home not found.");
    }

    private static string Required(string? value, int max)
    {
        var text = Text.Clip(value, max);
        return text.Length >= 2 ? text : throw new ValidationException("সব ঘর পূরণ করুন। / Please fill in every field.");
    }
}
