using System.Net;
using System.Text;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using StaySpace.Application.Common.Exceptions;
using StaySpace.Application.Features.Auth.DTOs;
using StaySpace.Application.Features.Assistant.DTOs;
using StaySpace.Application.Features.Billing.DTOs;
using StaySpace.Application.Features.Bookings.DTOs;
using StaySpace.Application.Features.Messaging.DTOs;
using StaySpace.Application.Features.Safety.DTOs;
using StaySpace.Application.Features.Discovery.DTOs;
using StaySpace.Application.Features.Marketplace.DTOs;
using StaySpace.Application.Features.Properties.DTOs;
using StaySpace.Application.Features.Search.DTOs;
using StaySpace.Application.Features.Verification.DTOs;
using StaySpace.Domain.Entities.Bookings;
using StaySpace.Domain.Entities.Finances;
using StaySpace.Domain.Enums;
using StaySpace.Infrastructure.Persistence;
using StaySpace.Infrastructure.Persistence.Seeders;
using StaySpace.Infrastructure.Services;

var config = new ConfigurationBuilder()
    .AddInMemoryCollection(new Dictionary<string, string?>
    {
        ["Jwt:Key"] = "StaySpace_Test_Signing_Secret_Minimum_32_Chars_Long_2026!",
        ["Jwt:Issuer"] = "StaySpace.Tests",
        ["Jwt:Audience"] = "StaySpace.Tests",
        ["Payments:AllowDemo"] = "true",
        ["PaymentGateway:WebhookSecret"] = "StaySpace_Payment_Test_Webhook_HMAC_Secret_2026!"
    })
    .Build();

await using var conn = new SqliteConnection("Data Source=:memory:");
await conn.OpenAsync();

var options = new DbContextOptionsBuilder<StaySpaceDbContext>()
    .UseSqlite(conn)
    .Options;

await using var db = new StaySpaceDbContext(options);
await db.Database.EnsureCreatedAsync();
await DatabaseSeeder.SeedAsync(db);

var tokenService = new TokenService(config);
var authService = new AuthService(db, tokenService);
var propertyService = new PropertyService(db);
var searchService = new PropertySearchEngineService(db);
var engagementService = new EngagementService(db, tokenService);
var policeService = new PolicePortalService(db);
var gatewayService = new PaymentGatewayService(db, config);
var bookingService = new BookingService(db);
var billingService = new BillingService(db);
var vacateService = new VacateNoticeService(db);
var adminService = new AdminService(db);
var safetyService = new SafetyService(db);
var chatService = new ChatService(db);
var depositService = new DepositService(db);
var complaintService = new ComplaintService(db);
var adService = new AdvertisementService(db);

int passed = 0;
void Assert(bool condition, string name)
{
    if (!condition)
        throw new Exception($"ASSERTION FAILED: {name}");
    passed++;
    Console.WriteLine($"  [PASS] {name}");
}

async Task AssertThrowsAsync<TException>(Func<Task> action, string name) where TException : Exception
{
    try
    {
        await action();
    }
    catch (TException)
    {
        passed++;
        Console.WriteLine($"  [PASS] {name}");
        return;
    }
    throw new Exception($"ASSERTION FAILED: Expected {typeof(TException).Name} for '{name}', but no exception was thrown.");
}

Console.WriteLine("Running StaySpace Automated Security & SRS Verification Suite...\n");

// 1. OWASP Privilege Escalation Guard on Public Registration
var regEscAttempt = await authService.RegisterAsync(new RegisterRequest
{
    FullName = "Malicious Admin Attempt",
    Email = "attacker@example.com",
    Phone = "01700999888",
    Password = "Password123!",
    Role = UserRole.SuperAdmin
});
Assert(regEscAttempt.User.Role == UserRole.Seeker, "Security-01: Registering with SuperAdmin role downgrades cleanly to Seeker");

// 2. Police Self-Registration Blocked, Admin Provisioning & Verification Audit Guard (FR-12)
await AssertThrowsAsync<ValidationException>(() => authService.RegisterAsync(new RegisterRequest
{
    FullName = "Self Signup Police",
    Email = "self.police@dmp.gov.bd",
    Phone = "01711000888",
    Password = "Police@12345",
    Role = UserRole.Police,
    BadgeNumber = "DMP-SELF-1",
    ThanaName = "Mirpur Model Thana"
}), "Security-02a: Public self-registration for Police role is blocked");

var admin = await db.Users.FirstAsync(u => u.Role == UserRole.SuperAdmin);
var policeProvisioned = await policeService.CreatePoliceOfficerAsync(new CreatePoliceOfficerDto
{
    FullName = "Pending Officer",
    Email = "pending.police@dmp.gov.bd",
    Phone = "01711000999",
    Password = "Police@12345",
    BadgeNumber = "DMP-NEW-901",
    ThanaName = "Mirpur Model Thana",
    AutoVerify = false
}, admin.Id, admin.Email);
// The officer's sign-in needs the code from their mailbox; here the code is put in place directly.
db.EmailOtpRecords.Add(new StaySpace.Domain.Entities.Identity.EmailOtpRecord
{
    Email = "pending.police@dmp.gov.bd", Purpose = "PoliceSignIn", ExpiresAt = DateTime.UtcNow.AddMinutes(10),
    OtpHash = Convert.ToHexString(System.Security.Cryptography.SHA256.HashData(System.Text.Encoding.UTF8.GetBytes("pending.police@dmp.gov.bd|PoliceSignIn|123456|STAYSPACE_OTP_2026"))).ToLowerInvariant()
});
await db.SaveChangesAsync();
var policeLogin = await authService.PoliceLoginAsync(new LoginRequest { Email = "pending.police@dmp.gov.bd", Password = "Police@12345", EmailCode = "123456" });
Assert(policeLogin.User.Role == UserRole.Police, "Police-01: SuperAdmin provisions Police Officer and dedicated PoliceLogin succeeds");

await AssertThrowsAsync<ValidationException>(() => policeService.SearchAsync(policeProvisioned.UserId, new PoliceSearchRequestDto
{
    QueryType = "NID",
    SearchQuery = "19992691234001122",
    CaseReferenceNumber = "GD-01",
    Reason = "Check unverified badge denial"
}), "Security-02: Unverified Police Officer is blocked from searching tenant records");

await policeService.ModeratePoliceOfficerAsync(policeProvisioned.Id, new ModerateVerificationDto { Status = "Verified" }, admin.Id, admin.Email);

var searchRes = await policeService.SearchAsync(policeProvisioned.UserId, new PoliceSearchRequestDto
{
    QueryType = "NID",
    SearchQuery = "19992691234001122",
    CaseReferenceNumber = "GD-2026-TEST",
    Reason = "Routine residency NID verification"
});
Assert(searchRes.TotalMatches >= 1 && await db.PoliceAccessLogs.AnyAsync(l => l.Id == searchRes.AccessLogId),
    "Police-02: Verified Officer lookup returns tenant/landlord match & writes immutable PoliceAccessLog");

// 3. Unapproved Property Visibility & Privacy Gating (BOLA)
var owner = await db.Users.FirstAsync(u => u.Email == "karim@stayspace.com");
var unapprovedPropId = await propertyService.CreatePropertyAsync(owner.Id, new CreatePropertyDto
{
    Title = "Unmoderated Secret Building",
    Description = "Pending moderation visibility check",
    PropertyType = PropertyType.Hostel,
    GenderTarget = GenderTarget.Male,
    RentalTarget = RentalTarget.PerSeat,
    Address = "Road 9, Block B",
    Area = "Mirpur",
    City = "Dhaka",
    FlatSizeSqFt = 1200,
    BaseRent = 7000,
    TotalFloors = 2,
    TotalRooms = 4
});
var anonView = await propertyService.GetPropertyByIdAsync(unapprovedPropId, null, false);
var otherView = await propertyService.GetPropertyByIdAsync(unapprovedPropId, policeProvisioned.UserId, false);
var ownerView = await propertyService.GetPropertyByIdAsync(unapprovedPropId, owner.Id, false);
Assert(anonView == null && otherView == null && ownerView != null,
    "Security-03: Unapproved property hidden from anonymous & third parties, visible only to owning Landlord");

// 4. GPS Haversine Search, Related Suggestions Fallback & < 1s NFR Performance (FR-1, FR-2)
var gpsResult = await searchService.ExecuteSearchAsync(new PropertySearchFilter
{
    Latitude = 23.7465,
    Longitude = 90.3760,
    RadiusKm = 15,
    SortBy = "Nearest"
});
Assert(gpsResult.Items.Count >= 1 && gpsResult.Items.All(x => (x.DistanceKm ?? 999) <= 15) && gpsResult.QueryElapsedMs <= 1000,
    $"NFR-Search: GPS Haversine nearby filter returned {gpsResult.Items.Count} properties <= 15km in {gpsResult.QueryElapsedMs}ms (<=1000ms target)");

var fallbackResult = await searchService.ExecuteSearchAsync(new PropertySearchFilter
{
    City = "Dhaka",
    MaxRent = 50,
    IncludeRelatedFallback = true
});
Assert(fallbackResult.Items.Count == 0 && fallbackResult.IsRelatedFallback && fallbackResult.RelatedSuggestions.Count > 0,
    "FR-02: Zero-match search cleanly returns RelatedSuggestions fallback");

// 5. Verified Tenancy Review Guard (FR-7) & Signed Payment HMAC + Pro-Rata Ad Refund (FR-9, FR-10)
var seeker = await db.Users.FirstAsync(u => u.Email == "tanvir@diu.edu.bd");
var shahi = await db.Users.FirstAsync(u => u.Email == "shahi@diu.edu.bd");
var activeProp = await db.Properties
    .FirstAsync(p => p.IsApproved && p.IsActive &&
        db.Bookings.Any(b => b.PropertyId == p.Id && b.SeekerId == shahi.Id && b.Status == BookingStatus.CheckedIn));
await AssertThrowsAsync<ValidationException>(() => engagementService.SubmitReviewAsync(seeker.Id, new CreateReviewDto
{
    PropertyId = activeProp.Id,
    Rating = 1,
    Comment = "Never stayed here"
}), "Security-04: Non-tenant user blocked from submitting fake property rating");

var validReview = await engagementService.SubmitReviewAsync(shahi.Id, new CreateReviewDto
{
    PropertyId = activeProp.Id,
    Rating = 5,
    Comment = "Verified stay audit pass"
});
Assert(validReview.Rating == 5 && validReview.IsVerifiedTenant, "FR-07: Checked-in verified tenant submits valid 5-star review");

var adId = await adService.CreateAdvertisementAsync(owner.Id, new CreateAdvertisementDto
{
    PropertyId = activeProp.Id,
    Title = "Unit Test Campaign",
    Description = "Promo test",
    MonthlyRent = 6500,
    DurationDays = 30
});
var boostId = await adService.CreatePendingBoostAsync(adId, owner.Id, new CreateBoostDto { BoostPlanName = "Featured Banner", BoostDays = 14 });
var session = await gatewayService.InitiatePaymentAsync(owner.Id, new InitiatePaymentDto
{
    Purpose = "AdBoost",
    ReferenceId = boostId,
    Method = PaymentMethod.DigitalPayment
});
await AssertThrowsAsync<UnauthorizedAccessException>(() => gatewayService.ProcessSignedWebhookAsync(new PaymentWebhookPayloadDto
{
    OrderId = session.OrderId,
    Amount = session.Amount,
    Currency = "BDT",
    GatewayTransactionId = "TAMPERED-1",
    Status = "SUCCEEDED"
}, "invalid-hmac-signature"), "Security-05: Tampered webhook HMAC-SHA256 signature rejected cleanly");

var gwOk = await gatewayService.ConfirmSimulatedCheckoutAsync(owner.Id, new ConfirmSimulatedGatewayDto
{
    SessionId = session.SessionId,
    Outcome = "SUCCESS",
    WalletOrCardNumber = "01711112233",
    OtpCode = "1234"
});
Assert(gwOk.Succeeded && gwOk.Amount == 899m, "Payment-01: Signed checkout settles AdBoost order via HMAC-verified callback");

var refund = await adService.RemoveAdvertisementAndCalculateRefundAsync(adId, owner.Id, new RemoveAdvertisementDto { Reason = "Unit rented early" });
Assert(refund != null && refund.RefundAmount > 0 && refund.Status == "Pending",
    $"FR-10: Early ad removal computed pro-rata refund BDT {refund?.RefundAmount} & queued for Admin disbursement");

// 6. Strict Actor Isolation: Owners & Police cannot book ANY property; non-tenants cannot lodge complaints
var otherApprovedProp = await db.Properties.FirstOrDefaultAsync(p => p.IsApproved && p.IsActive && p.OwnerId != owner.Id)
                       ?? activeProp;
await AssertThrowsAsync<ValidationException>(() => bookingService.CreateBookingRequestAsync(owner.Id, new StaySpace.Application.Features.Bookings.DTOs.CreateBookingDto
{
    PropertyId = otherApprovedProp.Id,
    MoveInDate = DateTime.UtcNow.AddDays(5),
    Notes = "Owner cross-actor booking attempt"
}), "Security-06: Property Owner blocked from booking any property");

await AssertThrowsAsync<ValidationException>(() => complaintService.SubmitComplaintAsync(owner.Id, new StaySpace.Application.Features.Complaints.DTOs.CreateComplaintDto
{
    PropertyId = activeProp.Id,
    Category = "Water",
    Title = "Cross-actor complaint",
    Description = "Owner should not submit tenant maintenance ticket"
}), "Security-07: Owner blocked from lodging tenant maintenance complaints");

// 7. End-to-End Public New Account Registration (Seeker + Owner) & Re-Login
var freshSeeker = await authService.RegisterAsync(new RegisterRequest
{
    FullName = "Nadia Rahman",
    Email = "nadia.fresh@example.com",
    Phone = "01799887766",
    Password = "Password@123",
    Role = UserRole.Seeker
});
var freshOwner = await authService.RegisterAsync(new RegisterRequest
{
    FullName = "Salam Mia",
    Email = "salam.owner@example.com",
    Phone = "01888776655",
    Password = "Password@123",
    Role = UserRole.Owner
});
var freshLogin = await authService.LoginAsync(new LoginRequest { Email = "salam.owner@example.com", Password = "Password@123" });
Assert(!string.IsNullOrEmpty(freshSeeker.Token) && freshOwner.User.Role == UserRole.Owner && freshLogin.User.Email == "salam.owner@example.com",
    "Auth-01: Fresh public Seeker & Owner account creation and PBKDF2 login succeed end-to-end");

// 8. Favorites Wishlist Toggle & Retrieval (FR-3) + 299 Vacancy Boost Consistency
var toggledFav = await engagementService.ToggleFavoriteAsync(freshSeeker.User.Id, activeProp.Id);
var loadedFavs = await engagementService.GetFavoritesAsync(freshSeeker.User.Id);
var starterAdId = await adService.CreateAdvertisementAsync(owner.Id, new CreateAdvertisementDto
{
    PropertyId = activeProp.Id,
    Title = "Vacancy Boost 299 Verification",
    Description = "Starter check",
    MonthlyRent = 8000,
    DurationDays = 30
});
var starterBoostId = await adService.CreatePendingBoostAsync(starterAdId, owner.Id, new CreateBoostDto
{
    BoostPlanName = "Vacancy Boost (7 Days)",
    BoostDays = 7
});
var starterSession = await gatewayService.InitiatePaymentAsync(owner.Id, new InitiatePaymentDto
{
    Purpose = "AdBoost",
    ReferenceId = starterBoostId,
    Method = PaymentMethod.DigitalPayment
});
Assert(toggledFav.IsFavorited && loadedFavs.Count == 1 && loadedFavs[0].Id == activeProp.Id && starterSession.Amount == 299m,
    "FR-03 & Boost-299: Favorites load cleanly without 500 error and 7-day Vacancy Boost initializes at BDT 299");

// 9. Optional Hybrid AI Assistant Proxy (Zero-key local fallback + input guard)
var aiService = new AiAssistantService(config);
var aiZeroKey = await aiService.AssistAsync(new AiAssistRequestDto
{
    Question = "Find calm room near Dhanmondi office under 7000tk",
    Lang = "en",
    Role = "Seeker"
});
await AssertThrowsAsync<ValidationException>(() => aiService.AssistAsync(new AiAssistRequestDto { Question = "   " }),
    "AI-01a: Empty question rejected cleanly by Hybrid AI guard");
Assert(!aiZeroKey.Enabled && aiZeroKey.Mode == "local_nlu",
    "AI-01: Hybrid AI endpoint falls back cleanly to zero-cost local_nlu when no external key is set");

// 10. SSLCommerz Sandbox Session Initiation, Server Validation & Open-Redirect Guard
await AssertThrowsAsync<ValidationException>(() => gatewayService.InitiatePaymentAsync(owner.Id, new InitiatePaymentDto
{
    Purpose = "AdBoost",
    ReferenceId = starterBoostId,
    Method = PaymentMethod.SSLCommerz
}), "Payment-02a: SSLCommerz rejects initiation cleanly when sandbox credentials are absent");

var sslConfig = new ConfigurationBuilder()
    .AddInMemoryCollection(new Dictionary<string, string?>
    {
        ["Jwt:Key"] = "StaySpace_Test_Signing_Secret_Minimum_32_Chars_Long_2026!",
        ["PaymentGateway:WebhookSecret"] = "StaySpace_Payment_Test_Webhook_HMAC_Secret_2026!",
        ["CorsOrigins:0"] = "https://staysafe-bd.vercel.app",
        ["SslCommerz:Enabled"] = "true",
        ["SslCommerz:StoreId"] = "stays6b119e0c9b6a3",
        ["SslCommerz:StorePassword"] = "test-store-password",
        ["SslCommerz:GatewayUrl"] = "https://sandbox.sslcommerz.com/gwprocess/v4/api.php",
        ["SslCommerz:ValidationUrl"] = "https://sandbox.sslcommerz.com/validator/api/validationserverAPI.php",
        ["SslCommerz:DefaultFrontendUrl"] = "https://staysafe-bd.vercel.app"
    })
    .Build();

string capturedOrderId = string.Empty;
var stubHandler = new StubHttpMessageHandler(req =>
{
    if (req.RequestUri!.AbsoluteUri.Contains("gwprocess/v4/api.php", StringComparison.OrdinalIgnoreCase))
    {
        return new HttpResponseMessage(HttpStatusCode.OK)
        {
            Content = new StringContent(
                "{\"status\":\"SUCCESS\",\"GatewayPageURL\":\"https://sandbox.sslcommerz.com/EasyCheckOut/test123\"}",
                Encoding.UTF8,
                "application/json")
        };
    }

    return new HttpResponseMessage(HttpStatusCode.OK)
    {
        Content = new StringContent(
            $"{{\"status\":\"VALID\",\"tran_id\":\"{capturedOrderId}\",\"currency_type\":\"BDT\",\"currency_amount\":\"299.00\",\"bank_tran_id\":\"BANK-SSL-9988\"}}",
            Encoding.UTF8,
            "application/json")
    };
});

using var stubHttpClient = new HttpClient(stubHandler);
var sslGatewayService = new PaymentGatewayService(db, sslConfig, stubHttpClient);

var sslSession = await sslGatewayService.InitiatePaymentAsync(
    owner.Id,
    new InitiatePaymentDto
    {
        Purpose = "AdBoost",
        ReferenceId = starterBoostId,
        Method = PaymentMethod.SSLCommerz,
        FrontendBaseUrl = "https://staysafe-bd.vercel.app",
        ReturnPath = "/portal/owner/ads"
    },
    "http://localhost:5000");

capturedOrderId = sslSession.OrderId;

var sslCallback = await sslGatewayService.HandleSslCommerzCallbackAsync(new SslCommerzCallbackDto
{
    Status = "VALID",
    TranId = sslSession.OrderId,
    ValId = "VAL-TEST-001",
    Amount = 299m,
    Currency = "BDT",
    ValueA = "https://evil-redirect.example",
    ValueB = "/portal/owner/ads",
    OutcomeHint = "success"
});

var sslIdempotentCallback = await sslGatewayService.HandleSslCommerzCallbackAsync(new SslCommerzCallbackDto
{
    Status = "VALID",
    TranId = sslSession.OrderId,
    ValId = "VAL-TEST-001",
    ValueA = "https://staysafe-bd.vercel.app",
    ValueB = "/portal/owner/ads",
    OutcomeHint = "success"
});

var settledBoost = await db.AdvertisementBoosts.AsNoTracking().FirstAsync(b => b.Id == starterBoostId);
Assert(sslSession.IsExternalRedirect &&
       sslSession.GatewayUrl == "https://sandbox.sslcommerz.com/EasyCheckOut/test123" &&
       sslCallback.Verification.Succeeded &&
       sslCallback.Verification.GatewayTransactionId == "BANK-SSL-9988" &&
       sslCallback.RedirectUrl.StartsWith("https://staysafe-bd.vercel.app/payment/result?", StringComparison.Ordinal) &&
       !sslCallback.RedirectUrl.Contains("evil-redirect.example", StringComparison.OrdinalIgnoreCase) &&
       sslIdempotentCallback.Verification.ReceiptNumber == sslCallback.Verification.ReceiptNumber &&
       settledBoost.IsPaid,
    "Payment-02b: SSLCommerz v4 session init, server validation, idempotency, and open-redirect guard succeed end-to-end");

// 11. 1st-5th Monthly Rent Notifications, Idempotency & Overdue Transition
var day3Cycle = new DateTime(2028, 3, 3, 10, 0, 0, DateTimeKind.Utc);
var rentRun1 = await billingService.EnsureMonthlyRentCycleAndAlertsAsync(shahi.Id, null, false, day3Cycle);
var rentRun2 = await billingService.EnsureMonthlyRentCycleAndAlertsAsync(shahi.Id, null, false, day3Cycle);
var alertDay3 = await billingService.GetTenantRentAlertStatusAsync(shahi.Id, day3Cycle);

var day10Cycle = new DateTime(2028, 3, 10, 10, 0, 0, DateTimeKind.Utc);
var overdueRun = await billingService.EnsureMonthlyRentCycleAndAlertsAsync(shahi.Id, null, false, day10Cycle);
var alertDay10 = await billingService.GetTenantRentAlertStatusAsync(shahi.Id, day10Cycle);

Assert(rentRun1.InvoicesGenerated >= 1 &&
       rentRun1.NotificationsSent == 1 &&
       rentRun2.NotificationsSent == 0 &&
       alertDay3.IsInDueWindow &&
       alertDay3.DaysRemainingInWindow == 2 &&
       overdueRun.MarkedOverdue >= 1 &&
       overdueRun.NotificationsSent == 1 &&
       alertDay10.IsOverdueWindow,
    "RentAlert-01: 1st-5th due alerts are idempotent, track countdown days, and escalate cleanly after the 5th");

// 12. 1-Month Prior Leave Form, Owner/Admin Alerts & Admin 1-Click Re-Listing Ad
await AssertThrowsAsync<ValidationException>(() => vacateService.SubmitVacateNoticeAsync(freshSeeker.User.Id, new CreateVacateNoticeDto
{
    RequestedMoveOutDate = DateTime.UtcNow.AddDays(35),
    Reason = "Relocation"
}), "Vacate-01a: Non-tenant cannot submit a move-out leave notice");

await AssertThrowsAsync<ValidationException>(() => vacateService.SubmitVacateNoticeAsync(shahi.Id, new CreateVacateNoticeDto
{
    RequestedMoveOutDate = DateTime.UtcNow.AddDays(10),
    Reason = "Relocation",
    IsEarlyLeaveException = false
}), "Vacate-01b: Standard leave notice under 30 days is rejected unless Emergency Early Leave is specified");

var vacateNotice = await vacateService.SubmitVacateNoticeAsync(shahi.Id, new CreateVacateNoticeDto
{
    RequestedMoveOutDate = DateTime.UtcNow.AddHours(6).Date.AddDays(35),
    Reason = "JobTransfer",
    Comments = "Moving near office next month, room handover ready.",
    ForwardingPhone = "01711223344"
});

var ackedNotice = await vacateService.AcknowledgeByOwnerAsync(activeProp.OwnerId, vacateNotice.Id, new AcknowledgeVacateNoticeDto
{
    OwnerNote = "Acknowledged cleanly"
});

var listedNotice = await vacateService.PublishVacateAdByAdminAsync(
    admin.Id,
    admin.Email,
    vacateNotice.Id,
    new PublishVacateAdDto { DurationDays = 30 });

var createdAd = await db.Advertisements.AsNoTracking().FirstOrDefaultAsync(a => a.Id == listedNotice.LinkedAdvertisementId);
var ownerVacateAlertExists = await db.Notifications.AnyAsync(n => n.UserId == activeProp.OwnerId && n.Title.Contains("Move-Out Notice"));
var adminVacateAlertExists = await db.Notifications.AnyAsync(n => n.UserId == admin.Id && n.TargetUrl == "/admin/vacate-notices");

await AssertThrowsAsync<ValidationException>(() => vacateService.WithdrawVacateNoticeAsync(shahi.Id, vacateNotice.Id),
    "Vacate-01c: Tenant cannot withdraw leave notice after Admin publishes the vacancy ad");

await AssertThrowsAsync<UnauthorizedAccessException>(() => vacateService.MarkCompletedAsync(freshOwner.User.Id, vacateNotice.Id),
    "Vacate-01d: Non-owning landlord blocked from finalizing another owner's vacate handover");

Assert(vacateNotice.IsOneMonthCompliant &&
       ownerVacateAlertExists &&
       adminVacateAlertExists &&
       ackedNotice.Status == "Acknowledged" &&
       listedNotice.Status == "AdListed" &&
       createdAd != null &&
       createdAd.IsApprovedByAdmin &&
       createdAd.Status == "Active" &&
       createdAd.PackageFee == 0m,
    "Vacate-01e: 1-month leave notice alerts Owner & Admin and enables Admin 1-click free vacancy re-listing");

// 13. Email OTP Security, Fake-Domain Blocker & Forgot Password
var otpConfig = new ConfigurationBuilder()
    .AddInMemoryCollection(new Dictionary<string, string?>
    {
        ["Jwt:Key"] = "StaySpace_Test_Signing_Secret_Minimum_32_Chars_Long_2026!",
        ["Auth:RequireEmailOtpVerification"] = "true",
        ["Email:CheckDnsMxRecord"] = "false",
        ["Email:AllowSandboxOtpPreview"] = "true"
    })
    .Build();
var otpEmailService = new BrevoEmailDeliveryService(otpConfig);
var otpAuthService = new AuthService(db, tokenService, otpEmailService, otpConfig);

await AssertThrowsAsync<ValidationException>(() => otpAuthService.RegisterAsync(new RegisterRequest
{
    FullName = "Fake User",
    Email = "attacker@mailinator.com",
    Phone = "01700001122",
    Password = "Password@123",
    Role = UserRole.Seeker
}), "Auth-02a: Disposable/fake email domains are blocked at registration");

var pendingReg = await otpAuthService.RegisterAsync(new RegisterRequest
{
    FullName = "OTP Tester",
    Email = "otp.tester@diu.edu.bd",
    Phone = "01711889900",
    Password = "Password@123",
    Role = UserRole.Seeker
});

await AssertThrowsAsync<ValidationException>(() => otpAuthService.LoginAsync(new LoginRequest
{
    Email = "otp.tester@diu.edu.bd",
    Password = "Password@123"
}), "Auth-02b: Unverified account cannot sign in before completing Email OTP");

await AssertThrowsAsync<ValidationException>(() => otpAuthService.VerifyEmailOtpAsync(new VerifyEmailOtpRequest
{
    Email = "otp.tester@diu.edu.bd",
    OtpCode = "000000"
}), "Auth-02c: Wrong 6-digit Email OTP rejected cleanly");

var verifiedAuth = await otpAuthService.VerifyEmailOtpAsync(new VerifyEmailOtpRequest
{
    Email = "otp.tester@diu.edu.bd",
    OtpCode = pendingReg.DevOtpPreview!
});

var forgotDispatch = await otpAuthService.ForgotPasswordAsync(new ForgotPasswordRequest { Email = "otp.tester@diu.edu.bd" });
var resetDone = await otpAuthService.ResetPasswordAsync(new ResetPasswordRequest
{
    Email = "otp.tester@diu.edu.bd",
    OtpCode = forgotDispatch.DevOtpPreview!,
    NewPassword = "NewPassword@456"
});
var resetLogin = await otpAuthService.LoginAsync(new LoginRequest
{
    Email = "otp.tester@diu.edu.bd",
    Password = "NewPassword@456"
});

Assert(pendingReg.RequiresEmailVerification &&
       string.IsNullOrEmpty(pendingReg.Token) &&
       !string.IsNullOrEmpty(verifiedAuth.Token) &&
       verifiedAuth.User.IsEmailVerified &&
       resetDone &&
       !string.IsNullOrEmpty(resetLogin.Token),
    "Auth-02d: Full Email OTP signup activation and Forgot/Reset Password flow succeed end-to-end");

// 14. Digital Agreement QR Verification Code, SHA-256 Hash & IP/OTP Audit
var agreementDto = await billingService.GetActiveTenantAgreementAsync(shahi.Id);
var signedWithOtp = agreementDto != null && await billingService.SignAgreementWithAuditAsync(
    agreementDto.Id,
    shahi.Id,
    false,
    null,
    "103.10.20.30",
    true);
var qrVerify = agreementDto != null ? await billingService.VerifyAgreementByCodeAsync(agreementDto.VerificationCode!) : null;
Assert(signedWithOtp && qrVerify != null && qrVerify.Found && qrVerify.IsAuthentic && qrVerify.TenantSignedIp == "103.10.20.30",
    "Agreement-01: QR verification confirms SHA-256 integrity, Email OTP sign status, and captured IP audit");

// 15. Non-PII Police Verified Property Badge
var badgeSet = await adminService.SetPoliceVerifiedBadgeAsync(activeProp.Id, true, 12, admin.Id, admin.Email);
var propWithBadge = await propertyService.GetPropertyByIdAsync(activeProp.Id, null, false);
Assert(badgeSet && propWithBadge != null && propWithBadge.IsPoliceVerified && propWithBadge.PoliceVerificationExpiresAt > DateTime.UtcNow,
    "PoliceBadge-01: Public property displays non-PII Police Verified badge with verification date & expiry");

// 16. Women & Solo Safety Mode (Expired Check-in Timer + One-Tap SOS)
await safetyService.UpsertSafetyProfileAsync(shahi.Id, new SafetyProfileDto
{
    TrustedContact1Name = "Amma",
    TrustedContact1Phone = "01711002233",
    ShareLocationWithConsent = true,
    DefaultCheckInMinutes = 30
});
var timer = await safetyService.StartCheckInTimerAsync(shahi.Id, new StartSafetyCheckInDto
{
    DestinationLabel = "Night Commute",
    DurationMinutes = 15,
    LocationConsentGranted = true,
    Latitude = 23.7510,
    Longitude = 90.3910
});
var dbTimer = await db.SafetyCheckIns.FirstAsync(c => c.Id == timer.Id);
dbTimer.ExpectedCheckInAt = DateTime.UtcNow.AddMinutes(-2);
await db.SaveChangesAsync();

var escalatedCount = await safetyService.ProcessOverdueCheckInsAsync(shahi.Id);
var oneTapSos = await safetyService.TriggerOneTapSosAsync(shahi.Id, new TriggerSosDto
{
    LocationConsentGranted = true,
    Latitude = 23.7510,
    Longitude = 90.3910,
    Note = "Need urgent callback"
});
Assert(escalatedCount == 1 &&
       !string.IsNullOrEmpty(oneTapSos.WhatsAppShareUrl) &&
       oneTapSos.WhatsAppShareUrl.Contains("maps.google.com"),
    "Safety-01: Expired check-in auto-escalates and One-Tap SOS logs location with WhatsApp share link");

// 17. Semi-Real-Time Chat & Phone Privacy Masking
var conv = await chatService.StartOrGetConversationAsync(freshSeeker.User.Id, new StartConversationDto
{
    PropertyId = activeProp.Id,
    InitialMessage = "Hello owner, call me on 01755667788 for room tour."
});
var convMsgs = await chatService.GetMessagesAsync(freshSeeker.User.Id, conv.Id);
Assert(convMsgs.Count == 1 &&
       convMsgs[0].ContainsMaskedContact &&
       !convMsgs[0].Body.Contains("01755667788") &&
       conv.OtherUserMaskedPhone.Contains("XX"),
    "Chat-01: Semi-real-time chat masks phone numbers before booking approval");

// 18. Security Deposit Tracker & Admin Dispute Mediation
var deposit = await depositService.EnsureOrCreateDepositAsync(shahi.Id, new CreateDepositRecordDto
{
    PropertyId = activeProp.Id,
    TenantId = shahi.Id,
    InitialAmount = 6500m
});
await depositService.ProposeDeductionOrRefundAsync(activeProp.OwnerId, deposit.Id, new ProposeDepositDeductionDto
{
    DeductionAmount = 1500m,
    Reason = "Wall repaint deduction",
    ProofImages = new List<string> { "/uploads/deposits/wall.jpg" }
});
var disputed = await depositService.TenantRespondAsync(shahi.Id, deposit.Id, false, new OpenDepositDisputeDto
{
    Reason = "Paint was already worn on move-in"
});
var mediated = await depositService.ResolveDisputeByAdminAsync(admin.Id, admin.Email, deposit.Id, new ResolveDepositDisputeDto
{
    AwardedRefundAmount = 6000m,
    DecisionNote = "Minor cleaning only, refund BDT 6000"
});
Assert(disputed.Status == "Disputed" &&
       mediated.Status == "ResolvedByAdmin" &&
       mediated.RefundedAmount == 6000m,
    "Deposit-01: Deposit deduction proposal, tenant dispute, and Admin mediation work end-to-end");

Console.WriteLine($"\nALL {passed} AUTOMATED SECURITY & SRS VERIFICATION CHECKS PASSED.");

class StubHttpMessageHandler(Func<HttpRequestMessage, HttpResponseMessage> responder) : HttpMessageHandler
{
    protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
        => Task.FromResult(responder(request));
}
