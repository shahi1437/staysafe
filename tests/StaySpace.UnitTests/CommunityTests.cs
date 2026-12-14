using Microsoft.EntityFrameworkCore;
using StaySpace.Application.Common.Exceptions;
using StaySpace.Application.Common.Interfaces;
using StaySpace.Application.Features.Community.DTOs;
using StaySpace.Application.Features.Safety.DTOs;
using StaySpace.Domain.Entities.Community;
using StaySpace.Domain.Entities.Messaging;
using StaySpace.Domain.Enums;
using StaySpace.Infrastructure.Persistence.Seeders;
using StaySpace.Infrastructure.Services;

namespace StaySpace.UnitTests;

public sealed class CommunityTests : IDisposable
{
    private readonly TestDatabase _t = new();
    public void Dispose() => _t.Dispose();

    [Fact]
    public void Identical_roommates_score_100_and_opposites_score_low()
    {
        var a = new RoommateProfile { SleepSchedule = 1, FoodHabit = 1, StudyHabit = 1, Cleanliness = 5 };
        var b = new RoommateProfile { SleepSchedule = 3, FoodHabit = 2, StudyHabit = 3, Cleanliness = 1, Smokes = true };
        Assert.Equal(100, RoommateService.Score(a, a));
        Assert.InRange(RoommateService.Score(a, b), 0, 10);
        Assert.Equal(RoommateService.Score(a, b), RoommateService.Score(b, a));
    }

    [Fact]
    public async Task Roommate_contact_details_appear_only_after_acceptance()
    {
        var service = new RoommateService(_t.Db);
        var (a, b, c) = (_t.AddUser("Asha Rahman"), _t.AddUser("Bina Akter"), _t.AddUser("Kamal Hossain"));
        await service.SaveMyProfileAsync(a.Id, new() { Gender = "Female" });
        await service.SaveMyProfileAsync(b.Id, new() { Gender = "Female", Bio = "Call 01712345678" });
        await service.SaveMyProfileAsync(c.Id, new() { Gender = "Male" });

        var match = Assert.Single(await service.GetMatchesAsync(a.Id, null));
        Assert.Equal("Bina", match.FirstName);
        Assert.DoesNotContain("01712345678", match.Profile.Bio);
        await Assert.ThrowsAsync<NotFoundException>(() => service.SendRequestAsync(a.Id, new() { ToUserId = c.Id }));

        await service.SendRequestAsync(a.Id, new() { ToUserId = b.Id });
        var incoming = Assert.Single(await service.GetRequestsAsync(b.Id));
        Assert.Null(incoming.OtherPhone);
        await Assert.ThrowsAsync<NotFoundException>(() => service.RespondAsync(a.Id, incoming.Id, true));

        await service.RespondAsync(b.Id, incoming.Id, true);
        Assert.Equal("01712345678", Assert.Single(await service.GetRequestsAsync(a.Id)).OtherPhone);
    }

    [Fact]
    public async Task Saving_roommate_habits_confirms_once_and_tells_good_matches_once()
    {
        var service = new RoommateService(_t.Db);
        var (a, b, far, man, hidden) = (_t.AddUser("Asha Rahman"), _t.AddUser("Bina Akter"), _t.AddUser("Far Away"), _t.AddUser("Kamal Hossain"), _t.AddUser("Hidden One"));
        Task<List<string>> Urls(Guid id) => _t.Db.Notifications.AsNoTracking().Where(n => n.UserId == id).OrderBy(n => n.TargetUrl).Select(n => n.TargetUrl!).ToListAsync();
        RoommateProfileDto Near() => new() { Gender = "Female", SleepSchedule = 1, FoodHabit = 1, StudyHabit = 1, Cleanliness = 5 };
        RoommateProfileDto Opposite() => new() { Gender = "Female", SleepSchedule = 3, FoodHabit = 2, StudyHabit = 3, Cleanliness = 1, Smokes = true };

        await service.SaveMyProfileAsync(a.Id, Near());
        await service.SaveMyProfileAsync(a.Id, Near());
        Assert.Equal(new[] { "/roommates" }, await Urls(a.Id));

        await service.SaveMyProfileAsync(far.Id, Opposite());
        await service.SaveMyProfileAsync(man.Id, new() { Gender = "Male", SleepSchedule = 1, FoodHabit = 1, StudyHabit = 1, Cleanliness = 5 });
        var unseen = Near();
        unseen.IsVisible = false;
        await service.SaveMyProfileAsync(hidden.Id, unseen);
        Assert.Equal(new[] { "/roommates" }, await Urls(a.Id));

        await service.SaveMyProfileAsync(b.Id, Near());
        await service.SaveMyProfileAsync(b.Id, Opposite());
        await service.SaveMyProfileAsync(b.Id, Near());
        Assert.Equal(new[] { "/roommates", $"/roommates?match={b.Id}" }, await Urls(a.Id));
        Assert.Contains("1 good match", (await _t.Db.Notifications.AsNoTracking().SingleAsync(n => n.UserId == b.Id && n.TargetUrl == "/roommates")).Message);

        // Bina has seen Asha already, so an edit by Asha is not news to her.
        await service.SaveMyProfileAsync(a.Id, Near());
        Assert.DoesNotContain($"/roommates?match={a.Id}", await Urls(b.Id));
    }

    [Fact]
    public async Task Rent_index_hides_averages_for_small_samples_and_keeps_seats_apart()
    {
        var owner = _t.AddUser("Owner", UserRole.Owner);
        foreach (var rent in new[] { 10000, 12000, 14000, 16000, 18000 }) _t.AddListing(owner, rent);
        _t.AddListing(owner, 3000, target: RentalTarget.PerSeat);

        var rows = await new RentInsightService(_t.Db).GetRentIndexAsync(null, "mirpur");
        var flats = rows.Single(r => r.RentalTarget == "WholeFlat");
        Assert.Equal(14000, flats.AverageRent);
        Assert.Equal(6, flats.Trend.Count);
        var seats = rows.Single(r => r.RentalTarget == "PerSeat");
        Assert.False(seats.HasEnoughData);
        Assert.Null(seats.AverageRent);
    }

    [Fact]
    public async Task Owner_reply_time_needs_three_replies_and_uses_the_median()
    {
        var owner = _t.AddUser("Owner", UserRole.Owner);
        var listing = _t.AddListing(owner, 10000);
        var service = new RentInsightService(_t.Db);
        var start = DateTime.UtcNow.AddDays(-2);
        foreach (var (minutes, index) in new[] { 10, 20, 600 }.Select((m, i) => (m, i)))
        {
            Assert.Null((await service.GetListingInsightAsync(listing.Id)).OwnerReplyMinutes);
            var visitor = _t.AddUser($"Visitor {index}");
            var chat = new ChatConversation { PropertyId = listing.Id, OwnerId = owner.Id, ParticipantUserId = visitor.Id };
            _t.Db.Add(chat);
            _t.Db.Add(new ChatMessage { ConversationId = chat.Id, SenderId = visitor.Id, Body = "?", SentAt = start });
            _t.Db.Add(new ChatMessage { ConversationId = chat.Id, SenderId = owner.Id, Body = "!", SentAt = start.AddMinutes(minutes) });
            await _t.Db.SaveChangesAsync();
        }
        Assert.Equal(20, (await service.GetListingInsightAsync(listing.Id)).OwnerReplyMinutes);
    }

    [Fact]
    public async Task Scam_scan_finds_shared_photo_low_price_and_advance_wording_only()
    {
        var (honest, other) = (_t.AddUser("Honest", UserRole.Owner), _t.AddUser("Other", UserRole.Owner));
        for (var i = 0; i < 5; i++) _t.AddListing(honest, 15000, photo: $"https://example.com/{i}.jpg");
        var copied = _t.AddListing(other, 5000, photo: "https://example.com/0.jpg", description: "Send money before visit");

        var flags = await new ScamDetectionService(_t.Db).ScanAsync(Path.GetTempPath());
        var worst = flags[0];
        Assert.Equal(copied.Id, worst.PropertyId);
        Assert.Equal(new[] { "PHOTO_OTHER_OWNER", "PRICE_LOW", "ADVANCE_PAYMENT" }, worst.Reasons.Select(r => r.Code));
        Assert.Equal(2, flags.Count);
    }

    [Fact]
    public async Task Listings_without_a_picture_share_the_stock_photo_without_being_flagged()
    {
        const string stock = "https://images.unsplash.com/photo-1555854877-bab0e564b8d5?w=800&q=70";
        _t.AddListing(_t.AddUser("One", UserRole.Owner), 15000, photo: stock);
        _t.AddListing(_t.AddUser("Two", UserRole.Owner), 15000, photo: stock);
        Assert.Empty(await new ScamDetectionService(_t.Db).ScanAsync(Path.GetTempPath()));
    }

    [Theory]
    [InlineData("আগে বিকাশে টাকা পাঠান, না দেখে বুকিং", true)]
    [InlineData("Pay in advance to hold the room", true)]
    [InlineData("Two months advance, refundable. ২ মাসের অগ্রিম।", false)]
    [InlineData("bKash accepted for monthly rent", false)]
    public void Advance_wording_is_recognised_without_flagging_normal_deposits(string text, bool expected) =>
        Assert.Equal(expected, ScamDetectionService.FindPressurePhrase(text) != null);

    [Fact]
    public async Task A_visit_slot_can_be_taken_only_once_and_reopens_after_cancelling()
    {
        var service = new VisitService(_t.Db);
        var owner = _t.AddUser("Owner", UserRole.Owner);
        var listing = _t.AddListing(owner, 10000);
        var (a, b) = (_t.AddUser("First"), _t.AddUser("Second"));
        var start = DateTime.UtcNow.AddDays(1);

        await Assert.ThrowsAsync<NotFoundException>(() => service.CreateSlotAsync(a.Id, new() { PropertyId = listing.Id, StartsAt = start }));
        var slot = await service.CreateSlotAsync(owner.Id, new() { PropertyId = listing.Id, StartsAt = start });
        Assert.Equal(DateTimeKind.Utc, slot.StartsAt.Kind);
        await Assert.ThrowsAsync<ValidationException>(() => service.CreateSlotAsync(owner.Id, new() { PropertyId = listing.Id, StartsAt = start.AddMinutes(10) }));

        await service.BookAsync(a.Id, slot.Id);
        await Assert.ThrowsAsync<ValidationException>(() => service.BookAsync(b.Id, slot.Id));
        Assert.Empty(await service.GetOpenSlotsAsync(listing.Id, b.Id));
        await Assert.ThrowsAsync<NotFoundException>(() => service.CancelAsync(b.Id, slot.Id));

        _t.Db.ChangeTracker.Clear();
        await service.CancelAsync(a.Id, slot.Id);
        await service.BookAsync(b.Id, slot.Id);
        Assert.Equal("Second", Assert.Single(await service.GetOwnerSlotsAsync(owner.Id)).VisitorName);
    }

    [Fact]
    public async Task Only_verified_members_can_post_and_only_the_author_can_delete()
    {
        var service = new NeighborhoodService(_t.Db);
        var (author, stranger) = (_t.AddUser("Author One"), _t.AddUser("Stranger"));
        var unverified = _t.AddUser("New");
        unverified.IsEmailVerified = false;
        await _t.Db.SaveChangesAsync();
        var question = new CreateQuestionDto { Area = "Mirpur", City = "Dhaka", Body = "Is the water supply good here?" };

        await Assert.ThrowsAsync<ValidationException>(() => service.AskAsync(unverified.Id, question));
        var id = await service.AskAsync(author.Id, question);
        await service.AnswerAsync(stranger.Id, id, new() { Body = "Yes, call 01812345678" });
        var shown = Assert.Single(await service.GetQuestionsAsync(null, false, "mirpur"));
        Assert.DoesNotContain("01812345678", shown.Answers.Single().Body);
        await Assert.ThrowsAsync<NotFoundException>(() => service.DeleteQuestionAsync(stranger.Id, false, id));
        await service.DeleteQuestionAsync(author.Id, false, id);
        Assert.Empty(await service.GetQuestionsAsync(null, false, null));
    }

    [Fact]
    public async Task Deleting_an_account_needs_the_password_and_removes_personal_data()
    {
        var service = new PrivacyService(_t.Db);
        var user = _t.AddUser("Private Person");
        var email = user.Email;
        await new SafetyService(_t.Db).UpsertSafetyProfileAsync(user.Id, new() { TrustedContact1Name = "Ma", TrustedContact1Phone = "01711111111" });
        Assert.Contains("Private Person", System.Text.Json.JsonSerializer.Serialize(await service.ExportAsync(user.Id)));

        await Assert.ThrowsAsync<ValidationException>(() => service.DeleteAccountAsync(user.Id, "wrong"));
        await service.DeleteAccountAsync(user.Id, TestDatabase.Password);

        await using var fresh = _t.NewContext();
        Assert.False(await fresh.Users.AnyAsync(u => u.Email == email || u.FullName == "Private Person"));
        Assert.False(await fresh.SafetyProfiles.AnyAsync(p => p.UserId == user.Id));
    }

    private sealed class FakeEmail : IEmailDeliveryService
    {
        public List<(string To, string Body)> Sent { get; } = new();
        public Task<(bool IsValid, string? Error)> ValidateEmailDeliverabilityAsync(string email, CancellationToken ct = default) => Task.FromResult<(bool, string?)>((true, null));
        public Task<EmailSendResult> SendOtpEmailAsync(string a, string b, string c, string d, CancellationToken ct = default) => throw new NotSupportedException();
        public Task<bool> SendNotificationEmailAsync(string to, string name, string subject, string html, CancellationToken ct = default)
        {
            Sent.Add((to, html));
            return Task.FromResult(true);
        }
    }

    [Fact]
    public async Task An_expired_safety_timer_emails_the_trusted_contacts_once()
    {
        var user = _t.AddUser("Solo Traveller");
        var email = new FakeEmail();
        var service = new SafetyService(_t.Db, email);
        await service.UpsertSafetyProfileAsync(user.Id, new()
        {
            TrustedContact1Name = "Ma", TrustedContact1Phone = "01711111111", TrustedContact1Email = "ma@example.com",
            TrustedContact2Name = "Bhai", TrustedContact2Phone = "01722222222", TrustedContact2Email = "bhai@example.com"
        });
        await service.StartCheckInTimerAsync(user.Id, new() { DurationMinutes = 30, LocationConsentGranted = true, Latitude = 23.8, Longitude = 90.4 });
        Assert.Equal(0, await service.ProcessOverdueCheckInsAsync());
        Assert.Empty(email.Sent);

        await _t.Db.SafetyCheckIns.ExecuteUpdateAsync(s => s.SetProperty(c => c.ExpectedCheckInAt, DateTime.UtcNow.AddMinutes(-1)));
        Assert.Equal(1, await service.ProcessOverdueCheckInsAsync());
        Assert.Equal(0, await service.ProcessOverdueCheckInsAsync());
        Assert.Equal(new[] { "ma@example.com", "bhai@example.com" }, email.Sent.Select(s => s.To));
        Assert.All(email.Sent, s => Assert.Contains("23.800000", s.Body));
        Assert.Equal(2, (await _t.Db.SosAlerts.AsNoTracking().SingleAsync()).ContactsNotified);
    }

    [Theory]
    [InlineData("https://fcm.googleapis.com/fcm/send/x", true)]
    [InlineData("https://updates.push.services.mozilla.com/wpush/v2/x", true)]
    [InlineData("http://fcm.googleapis.com/x", false)]
    [InlineData("https://127.0.0.1/x", false)]
    [InlineData("https://evilpush.apple.com.example.com/x", false)]
    public void Push_addresses_must_belong_to_a_browser_vendor(string endpoint, bool allowed) =>
        Assert.Equal(allowed, PushNotificationService.IsAllowedEndpoint(endpoint));

    [Fact]
    public async Task Schema_update_can_run_again_without_errors()
    {
        await CommunitySchema.EnsureAsync(_t.Db);
        await CommunitySchema.EnsureAsync(_t.Db);
    }
}
