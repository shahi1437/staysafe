using Microsoft.EntityFrameworkCore;
using StaySpace.Application.Common.Exceptions;
using StaySpace.Domain.Entities.Bookings;
using StaySpace.Domain.Entities.Identity;
using StaySpace.Domain.Entities.Properties;
using StaySpace.Domain.Enums;
using StaySpace.Infrastructure.Persistence;
using StaySpace.Infrastructure.Services;

namespace StaySpace.UnitTests;

public sealed class LivingTests : IDisposable
{
    private readonly TestDatabase _t = new();
    public void Dispose() => _t.Dispose();

    private void MoveIn(ApplicationUser tenant, Property home)
    {
        _t.Db.TenantOccupancyHistories.Add(new TenantOccupancyHistory
        {
            PropertyId = home.Id, TenantUserId = tenant.Id, TenantFullName = tenant.FullName, TenantPhone = "01712345678",
            TenantNidNumber = "1234567890", MonthlyRent = home.BaseRent, MoveInDate = DateTime.UtcNow, Status = "Active"
        });
        _t.Db.SaveChanges();
    }

    [Fact]
    public async Task Owners_answer_a_request_and_only_the_person_who_asked_sees_the_offers()
    {
        var owner = _t.AddUser("Omar Faruk", UserRole.Owner);
        var asha = _t.AddUser("Asha Khan");
        var home = _t.AddListing(owner, 5000);
        var market = new HomeMarketService(_t.Db);
        var id = await market.CreateRequestAsync(asha.Id, new("Mirpur", "Dhaka", "Seat", "Female", 6000, "2027-01", "Quiet place"));

        await market.OfferAsync(owner.Id, id, new(home.Id, "Two minutes from the bus"));
        await Assert.ThrowsAsync<ValidationException>(() => market.OfferAsync(owner.Id, id, new(home.Id, "Again")));
        await Assert.ThrowsAsync<NotFoundException>(() => market.OfferAsync(asha.Id, id, new(home.Id, "Not mine")));

        var seenByAsha = (await market.GetRequestsAsync(asha.Id, null, true)).Single();
        Assert.Equal(home.Id, seenByAsha.Offers.Single().PropertyId);
        var seenByOthers = (await market.GetRequestsAsync(null, "mirpur", false)).Single();
        Assert.Equal("Asha", seenByOthers.FirstName);
        Assert.Equal(1, seenByOthers.OfferCount);
        Assert.Empty(seenByOthers.Offers);

        await Assert.ThrowsAsync<NotFoundException>(() => market.CloseRequestAsync(owner.Id, false, id));
        await market.CloseRequestAsync(asha.Id, false, id);
        Assert.Empty(await market.GetRequestsAsync(null, null, false));
    }

    [Fact]
    public async Task People_in_line_are_told_once_when_the_home_becomes_free()
    {
        var owner = _t.AddUser("Omar", UserRole.Owner);
        var tenant = _t.AddUser("Tarek", UserRole.Tenant);
        var asha = _t.AddUser("Asha");
        var home = _t.AddListing(owner, 5000);
        var room = new Room { PropertyId = home.Id, RoomNumber = "1", BaseRent = 5000 };
        var seat = new Seat { RoomId = room.Id, Room = room, SeatLabel = "A", SeatRent = 5000, Status = SeatStatus.Occupied };
        room.Seats.Add(seat);
        home.Rooms.Add(room);
        _t.Db.Rooms.Add(room);
        _t.Db.VacateNotices.Add(new VacateNotice { TenantId = tenant.Id, PropertyId = home.Id, OwnerId = owner.Id, MonthlyRent = 5000, Status = "Acknowledged", RequestedMoveOutDate = DateTime.UtcNow.AddDays(20) });
        await _t.Db.SaveChangesAsync();
        var market = new HomeMarketService(_t.Db);

        Assert.True(await market.ToggleWaitAsync(asha.Id, home.Id));
        var coming = (await market.GetComingAsync(asha.Id)).Single();
        Assert.True(coming.IWait);
        Assert.False(coming.FreeNow);
        Assert.Equal(0, await market.NotifyWaitingAsync());

        seat.Status = SeatStatus.Available;
        await _t.Db.SaveChangesAsync();
        Assert.Equal(1, await market.NotifyWaitingAsync());
        Assert.Equal(0, await market.NotifyWaitingAsync());
        await Assert.ThrowsAsync<ValidationException>(() => market.ToggleWaitAsync(asha.Id, home.Id));
    }

    [Fact]
    public async Task The_home_book_is_only_for_the_owner_and_the_residents()
    {
        var owner = _t.AddUser("Omar", UserRole.Owner);
        var tenant = _t.AddUser("Tarek", UserRole.Tenant);
        var stranger = _t.AddUser("Stranger");
        var home = _t.AddListing(owner, 5000);
        MoveIn(tenant, home);
        var life = new HomeLifeService(_t.Db);

        await life.AddNoticeAsync(owner.Id, home.Id, new("No water from 3 pm", "", 1));
        await life.AddLogAsync(tenant.Id, home.Id, new("2026-12-01", "Motor repaired", 1200, "Shared"));
        await life.SaveRulesAsync(owner.Id, home.Id, new("Yes", "No", "anything", "No", "No", "23:00", null));
        Assert.Equal(1, await _t.Db.Notifications.CountAsync(n => n.UserId == tenant.Id));

        var board = await life.GetBoardAsync(tenant.Id, home.Id);
        Assert.Equal("No water from 3 pm", board.Notices.Single().Title);
        Assert.Equal(1200m, board.Log.Single().Cost);
        Assert.Equal("Ask", board.Rules!.Cooking);

        await Assert.ThrowsAsync<NotFoundException>(() => life.GetBoardAsync(stranger.Id, home.Id));
        await Assert.ThrowsAsync<ValidationException>(() => life.AddNoticeAsync(tenant.Id, home.Id, new("Fake notice", "", 1)));
        await Assert.ThrowsAsync<NotFoundException>(() => life.RemoveLogAsync(owner.Id, board.Log.Single().Id));
        await Assert.ThrowsAsync<ValidationException>(() => life.SaveRulesAsync(owner.Id, home.Id, new("Yes", "No", "No", "No", "No", "25:00", null)));
    }

    [Fact]
    public async Task A_family_link_shows_little_and_stops_when_the_tenant_says_so()
    {
        var owner = _t.AddUser("Omar", UserRole.Owner);
        var tenant = _t.AddUser("Tarek Aziz", UserRole.Tenant);
        MoveIn(tenant, _t.AddListing(owner, 5000));
        var life = new HomeLifeService(_t.Db);

        var first = await life.RenewFamilyLinkAsync(tenant.Id);
        var view = await life.GetFamilyViewAsync(first);
        Assert.Equal("Tarek", view.FirstName);
        Assert.Equal("NoBill", view.Homes.Single().RentStatus);
        Assert.False(view.Homes.Single().OwnerVerified);

        var second = await life.RenewFamilyLinkAsync(tenant.Id);
        await Assert.ThrowsAsync<NotFoundException>(() => life.GetFamilyViewAsync(first));
        await life.StopFamilyLinkAsync(tenant.Id);
        await Assert.ThrowsAsync<NotFoundException>(() => life.GetFamilyViewAsync(second));
    }

    [Fact]
    public async Task Moving_reminders_come_once_per_step_and_posts_hide_the_phone_number()
    {
        var asha = _t.AddUser("Asha");
        var bina = _t.AddUser("Bina");
        var life = new HomeLifeService(_t.Db);
        var start = new DateTime(2027, 1, 1, 6, 0, 0, DateTimeKind.Utc);
        await life.SaveMovePlanAsync(asha.Id, new("2027-01-11", new() { "agreement", "<b>" }));
        Assert.Equal(1, (await life.GetMovePlanAsync(asha.Id))!.DoneTasks.Count);
        Assert.Equal(1, await life.RemindMoversAsync(start));
        Assert.Equal(0, await life.RemindMoversAsync(start.AddDays(1)));
        Assert.Equal(1, await life.RemindMoversAsync(start.AddDays(4)));

        var market = new HomeMarketService(_t.Db);
        var id = await market.CreatePostAsync(asha.Id, new("Item", "Ceiling fan", "Mirpur", null, null, 800));
        await market.ShowInterestAsync(bina.Id, id);
        await market.ShowInterestAsync(bina.Id, id);
        Assert.Equal(1, await _t.Db.MoveInterests.CountAsync());
        Assert.True((await market.GetPostsAsync(bina.Id, "Item")).Single().IAsked);
    }

    [Fact]
    public async Task Only_the_two_people_of_a_visit_see_its_code_and_a_new_rent_is_remembered()
    {
        var owner = _t.AddUser("Omar", UserRole.Owner);
        var asha = _t.AddUser("Asha");
        var home = _t.AddListing(owner, 5000);
        var visits = new VisitService(_t.Db);
        await visits.CreateSlotAsync(owner.Id, new() { PropertyId = home.Id, StartsAt = DateTime.UtcNow.AddDays(2) });
        var slot = (await visits.GetOwnerSlotsAsync(owner.Id)).Single();
        Assert.Null(slot.MeetCode);
        await visits.BookAsync(asha.Id, slot.Id);
        var code = (await visits.GetMyVisitsAsync(asha.Id)).Single().MeetCode;
        Assert.NotNull(code);
        Assert.Equal(code, (await visits.GetOwnerSlotsAsync(owner.Id)).Single().MeetCode);

        await new PropertyService(_t.Db).UpdatePropertyAsync(home.Id, owner.Id, new()
        {
            Title = home.Title, Description = home.Description, Address = home.Address, Area = home.Area, City = home.City, BaseRent = 5500
        });
        var change = (await new HomeLifeService(_t.Db).GetFactsAsync(home.Id)).RentChanges;
        Assert.Equal(5500m, change.Single().NewRent);
    }
}
