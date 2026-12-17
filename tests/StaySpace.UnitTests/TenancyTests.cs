using Microsoft.EntityFrameworkCore;
using StaySpace.Application.Common.Exceptions;
using StaySpace.Application.Features.Properties.DTOs;
using StaySpace.Domain.Entities.Bookings;
using StaySpace.Domain.Entities.Finances;
using StaySpace.Domain.Entities.Identity;
using StaySpace.Domain.Entities.Properties;
using StaySpace.Domain.Enums;
using StaySpace.Infrastructure.Services;

namespace StaySpace.UnitTests;

public sealed class TenancyTests : IDisposable
{
    private readonly TestDatabase _t = new();
    private readonly ApplicationUser _owner, _tenant;
    public TenancyTests() => (_owner, _tenant) = (_t.AddUser("Omar Owner", UserRole.Owner), _t.AddUser("Asha Rahman"));
    public void Dispose() => _t.Dispose();

    private static CreatePropertyDto Listing(RentalTarget target, int rooms, decimal rent = 5000, string city = "Dhaka", params string[] amenities) => new()
    {
        Title = "Green Home", Description = "Nice home", Address = "Road 1", Area = "Mirpur", City = city,
        RentalTarget = target, BaseRent = rent, TotalFloors = 1, TotalRooms = rooms, Amenities = amenities.ToList()
    };

    private async Task<Guid> AddHomeAsync(CreatePropertyDto dto)
    {
        var id = await new PropertyService(_t.Db).CreatePropertyAsync(_owner.Id, dto);
        (await _t.Db.Properties.SingleAsync(p => p.Id == id)).IsApproved = true;
        await _t.Db.SaveChangesAsync();
        return id;
    }

    private async Task<Guid> MoveInAsync(Guid homeId, ApplicationUser user, Guid? seatId = null)
    {
        var service = new BookingService(_t.Db);
        var id = await service.CreateBookingRequestAsync(user.Id, new() { PropertyId = homeId, SeatId = seatId, MoveInDate = DateTime.UtcNow });
        await service.UpdateBookingStatusAsync(id, _owner.Id, BookingStatus.Approved);
        await service.CheckInTenantAsync(id, _owner.Id);
        return id;
    }

    private Task<Guid> FirstSeatAsync(Guid homeId) =>
        _t.Db.Seats.Where(s => s.Room.PropertyId == homeId && s.Status == SeatStatus.Available).Select(s => s.Id).FirstAsync();

    private static DateTime NextMonth => new DateTime(DateTime.UtcNow.Year, DateTime.UtcNow.Month, 10).AddMonths(1);

    [Theory]
    [InlineData("notice")]
    [InlineData("checkout")]
    [InlineData("seat")]
    public async Task No_rent_is_billed_after_moving_out(string way)
    {
        var home = await AddHomeAsync(Listing(RentalTarget.PerSeat, 1));
        var seat = await FirstSeatAsync(home);
        var booking = await MoveInAsync(home, _tenant, seat);

        if (way == "notice")
        {
            var notices = new VacateNoticeService(_t.Db);
            var notice = await notices.SubmitVacateNoticeAsync(_tenant.Id, new() { RequestedMoveOutDate = DateTime.UtcNow.AddDays(40), Reason = "Relocation" });
            await notices.MarkCompletedAsync(_owner.Id, notice.Id);
        }
        else if (way == "checkout")
        {
            var history = await _t.Db.TenantOccupancyHistories.SingleAsync();
            await new TenantComplianceService(_t.Db).OwnerCheckOutTenantAsync(_owner.Id, history.Id, new());
        }
        else
        {
            await new PropertyService(_t.Db).UpdateSeatStatusAsync(seat, _owner.Id, SeatStatus.Available);
        }

        var run = await new BillingService(_t.Db).EnsureMonthlyRentCycleAndAlertsAsync(asOfDhakaTime: NextMonth);
        Assert.Equal(0, run.InvoicesGenerated);
        Assert.Equal("CheckedOut", (await _t.Db.TenantOccupancyHistories.SingleAsync()).Status);
        Assert.Equal(BookingStatus.Completed, (await _t.Db.Bookings.SingleAsync(b => b.Id == booking)).Status);
        Assert.Equal(SeatStatus.Available, (await _t.Db.Seats.SingleAsync(s => s.Id == seat)).Status);
    }

    [Fact]
    public async Task A_move_out_from_before_the_fix_also_stops_the_rent_but_coming_back_starts_it_again()
    {
        var home = await AddHomeAsync(Listing(RentalTarget.PerSeat, 1));
        var seat = await FirstSeatAsync(home);
        await MoveInAsync(home, _tenant, seat);

        // What the old code left behind: a free seat and a completed notice, but an active booking and history.
        var row = await _t.Db.Seats.SingleAsync(s => s.Id == seat);
        (row.Status, row.CurrentTenantId) = (SeatStatus.Available, null);
        _t.Db.VacateNotices.Add(new VacateNotice
        {
            TenantId = _tenant.Id, PropertyId = home, OwnerId = _owner.Id, SeatId = seat, Status = "Completed",
            Reason = "Relocation", UpdatedAt = DateTime.UtcNow
        });
        await _t.Db.SaveChangesAsync();
        var billing = new BillingService(_t.Db);
        Assert.Equal(0, (await billing.EnsureMonthlyRentCycleAndAlertsAsync(asOfDhakaTime: NextMonth)).InvoicesGenerated);

        await Task.Delay(20);
        await MoveInAsync(home, _tenant, seat);
        Assert.Equal(1, (await billing.EnsureMonthlyRentCycleAndAlertsAsync(asOfDhakaTime: NextMonth)).InvoicesGenerated);
    }

    [Fact]
    public async Task Three_unpaid_months_are_three_rents()
    {
        var home = await AddHomeAsync(Listing(RentalTarget.PerSeat, 1));
        await MoveInAsync(home, _tenant, await FirstSeatAsync(home));
        var billing = new BillingService(_t.Db);
        await billing.EnsureMonthlyRentCycleAndAlertsAsync(asOfDhakaTime: NextMonth);
        var later = NextMonth.AddMonths(1);
        Assert.Equal(15000, (await billing.GetTenantRentAlertStatusAsync(_tenant.Id, later)).TotalDueAmount);
    }

    [Fact]
    public async Task Bills_made_before_the_fix_are_not_counted_twice_either()
    {
        var home = await AddHomeAsync(Listing(RentalTarget.PerSeat, 1));
        var now = DateTime.UtcNow;
        Invoice Old(int monthsAgo, decimal carried) => new()
        {
            TenantId = _tenant.Id, PropertyId = home, Month = now.AddMonths(-monthsAgo).Month, Year = now.AddMonths(-monthsAgo).Year,
            RentAmount = 5000, PreviousDue = carried, TotalAmount = 5000 + carried, DueDate = now.AddMonths(-monthsAgo)
        };
        var latest = Old(1, 15000);
        _t.Db.Invoices.AddRange(Old(3, 0), Old(2, 5000), latest);
        await _t.Db.SaveChangesAsync();

        var billing = new BillingService(_t.Db);
        Assert.Equal(15000, (await billing.GetTenantRentAlertStatusAsync(_tenant.Id)).TotalDueAmount);
        var shown = (await billing.GetTenantInvoicesAsync(_tenant.Id))[0];
        Assert.Equal((5000m, 10000m), (shown.TotalAmount, shown.PreviousDue));

        await billing.RecordCashPaymentAsync(_owner.Id, new() { InvoiceId = latest.Id, Amount = 5000 });
        Assert.Equal(InvoiceStatus.Paid, latest.Status);
        Assert.Equal(10000, (await billing.GetTenantRentAlertStatusAsync(_tenant.Id)).TotalDueAmount);
    }

    [Fact]
    public async Task Utility_reaches_a_bill_that_already_exists_but_only_once()
    {
        var home = await AddHomeAsync(Listing(RentalTarget.PerSeat, 1));
        await MoveInAsync(home, _tenant, await FirstSeatAsync(home));
        var billing = new BillingService(_t.Db);
        await billing.GenerateMonthlyInvoicesAsync(_owner.Id, 800);
        await billing.GenerateMonthlyInvoicesAsync(_owner.Id, 800);
        Assert.Equal(5800, (await billing.GetTenantInvoicesAsync(_tenant.Id)).Sum(i => i.TotalAmount));
    }

    [Fact]
    public async Task A_new_tenant_is_not_overdue_on_the_first_day_but_is_after_five()
    {
        var home = await AddHomeAsync(Listing(RentalTarget.PerSeat, 1));
        _tenant.Phone = "01799999999";
        await _t.Db.SaveChangesAsync();
        var movedIn = new DateTime(2026, 3, 13, 0, 0, 0, DateTimeKind.Utc);
        await new TenantComplianceService(_t.Db).OwnerManualCheckInAsync(_owner.Id, new()
        {
            PropertyId = home, SeatId = await FirstSeatAsync(home), TenantFullName = "Asha", TenantPhone = _tenant.Phone,
            TenantNidNumber = "1234567890", MonthlyRent = 9000, MoveInDate = movedIn
        });
        // The tenant has to agree before bills appear.
        var trust = new ListingTrustService(_t.Db);
        Assert.Null((await _t.Db.TenantOccupancyHistories.SingleAsync()).TenantUserId);
        await trust.AnswerInviteAsync(_tenant.Id, (await trust.GetInvitesAsync(_tenant.Id)).Single().Id, true);

        var billing = new BillingService(_t.Db);
        Assert.False((await billing.GetTenantRentAlertStatusAsync(_tenant.Id, movedIn)).IsOverdueWindow);
        var bill = await _t.Db.Invoices.SingleAsync();
        Assert.Equal((9000m, InvoiceStatus.Pending), (bill.TotalAmount, bill.Status));

        Assert.True((await billing.GetTenantRentAlertStatusAsync(_tenant.Id, movedIn.AddDays(6))).IsOverdueWindow);
        Assert.Equal(InvoiceStatus.Overdue, bill.Status);
    }

    [Fact]
    public async Task A_whole_flat_goes_to_one_person_and_is_free_again_when_rejected_or_left()
    {
        var home = await AddHomeAsync(Listing(RentalTarget.WholeFlat, 3));
        var other = _t.AddUser("Bina Akter");
        var service = new BookingService(_t.Db);
        Task<int> Free() => _t.Db.Seats.CountAsync(s => s.Room.PropertyId == home && s.Status == SeatStatus.Available);

        var first = await service.CreateBookingRequestAsync(_tenant.Id, new() { PropertyId = home, MoveInDate = DateTime.UtcNow });
        Assert.Equal(0, await Free());
        await Assert.ThrowsAsync<ValidationException>(() => service.CreateBookingRequestAsync(other.Id, new() { PropertyId = home, MoveInDate = DateTime.UtcNow }));

        await service.UpdateBookingStatusAsync(first, _owner.Id, BookingStatus.Rejected);
        Assert.Equal(3, await Free());

        await MoveInAsync(home, other);
        await Assert.ThrowsAsync<ValidationException>(() => service.CreateBookingRequestAsync(_tenant.Id, new() { PropertyId = home, MoveInDate = DateTime.UtcNow }));
        var history = await _t.Db.TenantOccupancyHistories.SingleAsync();
        await new TenantComplianceService(_t.Db).OwnerCheckOutTenantAsync(_owner.Id, history.Id, new());
        Assert.Equal(3, await Free());
    }

    [Fact]
    public async Task Editing_a_listing_keeps_amenities_and_moves_pin_and_seat_rent()
    {
        var home = await AddHomeAsync(Listing(RentalTarget.PerSeat, 1, 5000, "Dhaka", "Sauna", "Garden"));
        await MoveInAsync(home, _tenant, await FirstSeatAsync(home));
        var edited = Listing(RentalTarget.PerSeat, 1, 7000, "Sylhet", "Garden", "Pool");
        edited.Area = "Zindabazar";

        await using (var db = _t.NewContext())
            Assert.True(await new PropertyService(db).UpdatePropertyAsync(home, _owner.Id, edited));

        await using var check = _t.NewContext();
        var saved = await check.Properties.Include(p => p.PropertyAmenities).ThenInclude(a => a.Amenity)
            .Include(p => p.Rooms).ThenInclude(r => r.Seats).SingleAsync(p => p.Id == home);
        Assert.Equal(new[] { "Garden", "Pool" }, saved.PropertyAmenities.Select(a => a.Amenity.Name).Order());
        Assert.Equal(24.9182, saved.Latitude);
        Assert.All(saved.Rooms.SelectMany(r => r.Seats), s => Assert.Equal(7000, s.SeatRent));

        // The tenant who already lives there keeps the agreed rent.
        await new BillingService(check).EnsureMonthlyRentCycleAndAlertsAsync(asOfDhakaTime: NextMonth);
        Assert.All(await check.Invoices.ToListAsync(), i => Assert.Equal(5000, i.TotalAmount));
    }

    [Fact]
    public async Task Deposit_needs_a_tenancy_and_an_offer_before_it_can_be_accepted()
    {
        var home = await AddHomeAsync(Listing(RentalTarget.PerSeat, 1));
        var service = new DepositService(_t.Db);
        await Assert.ThrowsAsync<ValidationException>(() => service.EnsureOrCreateDepositAsync(_tenant.Id, new() { PropertyId = home, InitialAmount = 9000 }));

        await MoveInAsync(home, _tenant, await FirstSeatAsync(home));
        var deposit = (await service.GetTenantDepositsAsync(_tenant.Id)).Single();
        await Assert.ThrowsAsync<ValidationException>(() => service.TenantRespondAsync(_tenant.Id, deposit.Id, true));

        await service.ProposeDeductionOrRefundAsync(_owner.Id, deposit.Id, new() { DeductionAmount = 0 });
        Assert.Equal("Refunded", (await service.TenantRespondAsync(_tenant.Id, deposit.Id, true)).Status);
        await Assert.ThrowsAsync<ValidationException>(() => service.TenantRespondAsync(_tenant.Id, deposit.Id, false, new() { Reason = "Changed my mind" }));
    }

    [Theory]
    [InlineData("Mirpur, Dhaka", null, 1)]
    [InlineData("mirpur green", null, 1)]
    [InlineData("মিরপুর", "Mirpur", 1)]
    [InlineData("মিরপুর", null, 0)]
    [InlineData("Mirpur Sylhet", null, 0)]
    public async Task Search_understands_words_and_bangla_places(string query, string? place, int found)
    {
        await AddHomeAsync(Listing(RentalTarget.PerSeat, 1));
        var result = await new PropertySearchEngineService(_t.Db).ExecuteSearchAsync(new() { Query = query, QueryPlace = place, IncludeRelatedFallback = false });
        Assert.Equal(found, result.TotalCount);
    }
}
