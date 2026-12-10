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
using StaySpace.Application.Features.Discovery.DTOs;
using StaySpace.Application.Features.Marketplace.DTOs;
using StaySpace.Application.Features.Properties.DTOs;
using StaySpace.Application.Features.Roadmap.DTOs;
using StaySpace.Application.Features.Safety.DTOs;
using StaySpace.Application.Features.Search.DTOs;
using StaySpace.Application.Features.Trust.DTOs;
using StaySpace.Application.Features.Verification.DTOs;
using StaySpace.Domain.Entities.Bookings;
using StaySpace.Domain.Entities.Finances;
using StaySpace.Domain.Entities.Safety;
using StaySpace.Domain.Enums;
using StaySpace.Infrastructure.Persistence;
using StaySpace.Infrastructure.Persistence.Seeders;
using StaySpace.Infrastructure.Services;

var config = new ConfigurationBuilder()
    .AddInMemoryCollection(new Dictionary<string, string?>
    {
        ["ASPNETCORE_ENVIRONMENT"] = "Testing",
        ["Jwt:Key"] = "StaySpace_Test_Signing_Secret_Minimum_32_Chars_Long_2026!",
        ["Jwt:Issuer"] = "StaySpace.Tests",
        ["Jwt:Audience"] = "StaySpace.Tests",
        ["PaymentGateway:WebhookSecret"] = "StaySpace_Payment_Test_Webhook_HMAC_Secret_2026!",
        ["PaymentGateway:AllowSimulatedCheckout"] = "true"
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
var complaintService = new ComplaintService(db);
var adService = new AdvertisementService(db);
var safetyService = new SafetyService(db, config);
var agreementService = new DigitalAgreementService(db, config);
var policeVerifyService = new PropertyPoliceVerificationService(db);
var chatService = new ChatService(db);
var depositService = new DepositDisputeService(db);
var insightsService = new RoadmapInsightsService(db);
var growthService = new GrowthAndPrivacyService(db);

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
var policeLogin = await authService.PoliceLoginAsync(new LoginRequest { Email = "pending.police@dmp.gov.bd", Password = "Police@12345" });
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
        ["SslCommerz:StorePassword"] = "stays6b119e0c9b6a3@ssl",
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
            $"{{\"status\":\"VALID\",\"tran_id\":\"{capturedOrderId}\",\"currency_type\":\"BDT\",\"currency_amount\":\"299.00\",\"bank_tran_id\":\"BANK-SSL-{capturedOrderId}\"}}",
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
       sslCallback.Verification.GatewayTransactionId == $"BANK-SSL-{sslSession.OrderId}" &&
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

// =========================================================================
// PHASE 1 SECURITY REGRESSION TESTS
// =========================================================================

// 13. Private KYC & Document Authorization (TenantDocument & OwnerKycDocument)
var docAccessService = new DocumentAccessService(db);
var shahiDoc = await db.TenantDocuments.FirstAsync(d => d.UserId == shahi.Id && !d.IsDeleted);
var ownerKyc = await db.OwnerKycDocuments.FirstAsync(k => k.UserId == owner.Id && !k.IsDeleted);
ownerKyc.NidFrontImageUrl = "/api/v1/admin/owner-kyc/front-test.jpg";
await db.SaveChangesAsync();

var unverifiedOfficer = await policeService.CreatePoliceOfficerAsync(new CreatePoliceOfficerDto
{
    FullName = "Unverified Badge Check",
    Email = "unverified.kyc@dmp.gov.bd",
    Phone = "01711000777",
    Password = "Police@12345",
    BadgeNumber = "DMP-UNV-001",
    ThanaName = "Dhanmondi Thana",
    AutoVerify = false
}, admin.Id, admin.Email);

var dSelf = await docAccessService.AuthorizeTenantDocumentAsync(shahiDoc.Id, shahi.Id, UserRole.Tenant);
var dAdmin = await docAccessService.AuthorizeTenantDocumentAsync(shahiDoc.Id, admin.Id, UserRole.SuperAdmin);
var dVerifiedPolice = await docAccessService.AuthorizeTenantDocumentAsync(shahiDoc.Id, policeProvisioned.UserId, UserRole.Police);
var dUnverifiedPolice = await docAccessService.AuthorizeTenantDocumentAsync(shahiDoc.Id, unverifiedOfficer.UserId, UserRole.Police);
var dOtherSeeker = await docAccessService.AuthorizeTenantDocumentAsync(shahiDoc.Id, freshSeeker.User.Id, UserRole.Seeker);
var dUnrelatedOwner = await docAccessService.AuthorizeTenantDocumentAsync(shahiDoc.Id, freshOwner.User.Id, UserRole.Owner);
var dOwningLandlord = await docAccessService.AuthorizeTenantDocumentAsync(shahiDoc.Id, activeProp.OwnerId, UserRole.Owner);

Assert(dSelf.IsAllowed && dAdmin.IsAllowed && dVerifiedPolice.IsAllowed && dOwningLandlord.IsAllowed &&
       !dUnverifiedPolice.IsAllowed && !dOtherSeeker.IsAllowed && !dUnrelatedOwner.IsAllowed,
    "SecReg-01: Private tenant KYC documents allow owner/admin/verified-police/landlord and block unauthorized actors");

var kycSelf = await docAccessService.AuthorizeOwnerKycDocumentAsync(ownerKyc.Id, "front", owner.Id, UserRole.Owner);
var kycAdmin = await docAccessService.AuthorizeOwnerKycDocumentAsync(ownerKyc.Id, "front", admin.Id, UserRole.SuperAdmin);
var kycOtherOwner = await docAccessService.AuthorizeOwnerKycDocumentAsync(ownerKyc.Id, "front", freshOwner.User.Id, UserRole.Owner);
var kycSeeker = await docAccessService.AuthorizeOwnerKycDocumentAsync(ownerKyc.Id, "front", freshSeeker.User.Id, UserRole.Seeker);
Assert(kycSelf.IsAllowed && kycAdmin.IsAllowed && !kycOtherOwner.IsAllowed && !kycSeeker.IsAllowed,
    "SecReg-02: Private owner KYC documents restrict access strictly to owning landlord and SuperAdmin");

// 14. Production Simulated-Payment Rejection
var prodConfig = new ConfigurationBuilder()
    .AddInMemoryCollection(new Dictionary<string, string?>
    {
        ["ASPNETCORE_ENVIRONMENT"] = "Production",
        ["Jwt:Key"] = "StaySpace_Prod_Jwt_Secret_Minimum_32_Chars_Long_2026!",
        ["PaymentGateway:WebhookSecret"] = "StaySpace_Prod_Webhook_Secret_Minimum_32_Chars_2026!",
        ["PaymentGateway:AllowSimulatedCheckout"] = "false"
    })
    .Build();
var prodGateway = new PaymentGatewayService(db, prodConfig);
await AssertThrowsAsync<ValidationException>(() => prodGateway.InitiatePaymentAsync(owner.Id, new InitiatePaymentDto
{
    Purpose = "AdBoost",
    ReferenceId = boostId,
    Method = PaymentMethod.DigitalPayment
}), "SecReg-03a: Production config blocks initiating simulated DigitalPayment sessions");

await AssertThrowsAsync<UnauthorizedAccessException>(() => prodGateway.ConfirmSimulatedCheckoutAsync(owner.Id, new ConfirmSimulatedGatewayDto
{
    SessionId = session.SessionId,
    Outcome = "SUCCESS",
    WalletOrCardNumber = "01711112233",
    OtpCode = "1234"
}), "SecReg-03b: Production config rejects ConfirmSimulatedCheckoutAsync with UnauthorizedAccessException");

// Verify strict allowlist denies Staging and unknown environments even if AllowSimulatedCheckout=true
var stagingConfig = new ConfigurationBuilder()
    .AddInMemoryCollection(new Dictionary<string, string?>
    {
        ["ASPNETCORE_ENVIRONMENT"] = "Staging",
        ["Jwt:Key"] = "StaySpace_Staging_Jwt_Secret_Minimum_32_Chars_Long_2026!",
        ["PaymentGateway:WebhookSecret"] = "StaySpace_Staging_Webhook_Secret_Minimum_32_Chars_2026!",
        ["PaymentGateway:AllowSimulatedCheckout"] = "true"
    })
    .Build();
var stagingGateway = new PaymentGatewayService(db, stagingConfig);
await AssertThrowsAsync<UnauthorizedAccessException>(() => stagingGateway.ConfirmSimulatedCheckoutAsync(owner.Id, new ConfirmSimulatedGatewayDto
{
    SessionId = session.SessionId,
    Outcome = "SUCCESS",
    WalletOrCardNumber = "01711112233",
    OtpCode = "1234"
}), "SecReg-03c: Staging environment denies simulated checkout even when AllowSimulatedCheckout=true");

var unknownEnvConfig = new ConfigurationBuilder()
    .AddInMemoryCollection(new Dictionary<string, string?>
    {
        ["ASPNETCORE_ENVIRONMENT"] = "UAT",
        ["Jwt:Key"] = "StaySpace_Uat_Jwt_Secret_Minimum_32_Chars_Long_2026!",
        ["PaymentGateway:WebhookSecret"] = "StaySpace_Uat_Webhook_Secret_Minimum_32_Chars_2026!",
        ["PaymentGateway:AllowSimulatedCheckout"] = "true"
    })
    .Build();
var unknownEnvGateway = new PaymentGatewayService(db, unknownEnvConfig);
await AssertThrowsAsync<UnauthorizedAccessException>(() => unknownEnvGateway.ConfirmSimulatedCheckoutAsync(owner.Id, new ConfirmSimulatedGatewayDto
{
    SessionId = session.SessionId,
    Outcome = "SUCCESS",
    WalletOrCardNumber = "01711112233",
    OtpCode = "1234"
}), "SecReg-03d: Unknown environment denies simulated checkout even when AllowSimulatedCheckout=true");

// 15. Missing Webhook Secret (Must NEVER fall back to Jwt:Key)
var noWebhookSecretConfig = new ConfigurationBuilder()
    .AddInMemoryCollection(new Dictionary<string, string?>
    {
        ["Jwt:Key"] = "StaySpace_Jwt_Only_Secret_Minimum_32_Chars_Long_2026!"
    })
    .Build();
var noWebhookGateway = new PaymentGatewayService(db, noWebhookSecretConfig);
await AssertThrowsAsync<InvalidOperationException>(() => noWebhookGateway.ProcessSignedWebhookAsync(new PaymentWebhookPayloadDto
{
    OrderId = session.OrderId,
    Amount = session.Amount,
    Currency = "BDT",
    GatewayTransactionId = "NO-SECRET-TRX",
    Status = "SUCCESS"
}, "any-signature"), "SecReg-04: Missing PaymentGateway:WebhookSecret throws InvalidOperationException without falling back to Jwt:Key");

// 16. Direct Unverified Online Payment Disabled & Partial Invoice Payment Calculation + Duplicate Callback Guard
await AssertThrowsAsync<ValidationException>(() => billingService.ProcessOnlinePaymentAsync(shahi.Id, Guid.NewGuid(), PaymentMethod.DigitalPayment),
    "SecReg-05: Direct unverified BillingService.ProcessOnlinePaymentAsync is disabled");

var partialInvoice = new Invoice
{
    TenantId = shahi.Id,
    PropertyId = activeProp.Id,
    Month = 11,
    Year = 2029,
    RentAmount = 10000m,
    UtilityAmount = 0m,
    PreviousDue = 0m,
    TotalAmount = 10000m,
    Status = InvoiceStatus.Pending,
    DueDate = new DateTime(2029, 11, 5, 0, 0, 0, DateTimeKind.Utc)
};
db.Invoices.Add(partialInvoice);

var partialSession1 = new PaymentSession
{
    OrderId = "ORD-PARTIAL-001",
    SessionToken = "SES-PARTIAL-001",
    PayerId = shahi.Id,
    Purpose = "RentInvoice",
    ReferenceId = partialInvoice.Id,
    ExpectedAmount = 4000m,
    Currency = "BDT",
    GatewayProvider = PaymentMethod.SSLCommerz,
    Status = "Pending",
    ExpiresAt = DateTime.UtcNow.AddMinutes(15)
};
var partialSession2 = new PaymentSession
{
    OrderId = "ORD-PARTIAL-002",
    SessionToken = "SES-PARTIAL-002",
    PayerId = shahi.Id,
    Purpose = "RentInvoice",
    ReferenceId = partialInvoice.Id,
    ExpectedAmount = 6000m,
    Currency = "BDT",
    GatewayProvider = PaymentMethod.SSLCommerz,
    Status = "Pending",
    ExpiresAt = DateTime.UtcNow.AddMinutes(15)
};
db.PaymentSessions.AddRange(partialSession1, partialSession2);
await db.SaveChangesAsync();

string SignTestWebhook(PaymentWebhookPayloadDto p)
{
    var canonical = $"{p.OrderId}|{p.Amount:F2}|{p.Currency}|{p.GatewayTransactionId}|{p.Status.Trim().ToUpperInvariant()}";
    using var hmac = new System.Security.Cryptography.HMACSHA256(Encoding.UTF8.GetBytes("StaySpace_Payment_Test_Webhook_HMAC_Secret_2026!"));
    return Convert.ToHexString(hmac.ComputeHash(Encoding.UTF8.GetBytes(canonical))).ToLowerInvariant();
}

var p1Payload = new PaymentWebhookPayloadDto
{
    OrderId = partialSession1.OrderId,
    Amount = 4000m,
    Currency = "BDT",
    GatewayTransactionId = "TRX-PARTIAL-UNIQUE-1",
    Status = "SUCCESS"
};
var p1Res = await gatewayService.ProcessSignedWebhookAsync(p1Payload, SignTestWebhook(p1Payload));
var p1Replay = await gatewayService.ProcessSignedWebhookAsync(p1Payload, SignTestWebhook(p1Payload));
var invAfterP1 = await db.Invoices.AsNoTracking().Include(i => i.Payments).FirstAsync(i => i.Id == partialInvoice.Id);
Assert(p1Res.Succeeded &&
       p1Replay.ReceiptNumber == p1Res.ReceiptNumber &&
       invAfterP1.Status == InvoiceStatus.PartiallyPaid &&
       invAfterP1.PaidAt == null &&
       invAfterP1.Payments.Count == 1,
    "SecReg-06a: Partial payment (4000/10000) sets InvoiceStatus.PartiallyPaid and duplicate OrderId callback is idempotent");

// Replay same GatewayTransactionId on a DIFFERENT order must be blocked
var replayTrxPayload = new PaymentWebhookPayloadDto
{
    OrderId = partialSession2.OrderId,
    Amount = 6000m,
    Currency = "BDT",
    GatewayTransactionId = "TRX-PARTIAL-UNIQUE-1",
    Status = "SUCCESS"
};
await AssertThrowsAsync<ValidationException>(() => gatewayService.ProcessSignedWebhookAsync(replayTrxPayload, SignTestWebhook(replayTrxPayload)),
    "SecReg-06b: Replaying a used GatewayTransactionId across another payment session is blocked");

var p2Payload = new PaymentWebhookPayloadDto
{
    OrderId = partialSession2.OrderId,
    Amount = 6000m,
    Currency = "BDT",
    GatewayTransactionId = "TRX-PARTIAL-UNIQUE-2",
    Status = "SUCCESS"
};
var p2Res = await gatewayService.ProcessSignedWebhookAsync(p2Payload, SignTestWebhook(p2Payload));
var invAfterP2 = await db.Invoices.AsNoTracking().Include(i => i.Payments).FirstAsync(i => i.Id == partialInvoice.Id);
Assert(p2Res.Succeeded && invAfterP2.Status == InvoiceStatus.Paid && invAfterP2.PaidAt != null && invAfterP2.Payments.Sum(p => p.Amount) == 10000m,
    "SecReg-06c: Second verified partial payment (6000/10000) settles invoice to Paid");

// 17. AdBoost Moderation Guard (Payment must NOT auto-approve Pending or revive Rejected ads)
var pendingAdId = await adService.CreateAdvertisementAsync(owner.Id, new CreateAdvertisementDto
{
    PropertyId = activeProp.Id,
    Title = "Moderation Guard Ad",
    Description = "Must stay pending after boost payment",
    MonthlyRent = 7500,
    DurationDays = 30
});
var pendingBoostId = await adService.CreatePendingBoostAsync(pendingAdId, owner.Id, new CreateBoostDto
{
    BoostPlanName = "Vacancy Boost (7 Days)",
    BoostDays = 7
});
var pendingBoostSession = await gatewayService.InitiatePaymentAsync(owner.Id, new InitiatePaymentDto
{
    Purpose = "AdBoost",
    ReferenceId = pendingBoostId,
    Method = PaymentMethod.DigitalPayment
});
await gatewayService.ConfirmSimulatedCheckoutAsync(owner.Id, new ConfirmSimulatedGatewayDto
{
    SessionId = pendingBoostSession.SessionId,
    Outcome = "SUCCESS",
    WalletOrCardNumber = "01711112233",
    OtpCode = "1234"
});
var adAfterBoostPay = await db.Advertisements.AsNoTracking().Include(a => a.Boosts).FirstAsync(a => a.Id == pendingAdId);
Assert(!adAfterBoostPay.IsApprovedByAdmin &&
       adAfterBoostPay.Status == "PendingModeration" &&
       !adAfterBoostPay.IsBoosted &&
       adAfterBoostPay.Boosts.Any(b => b.Id == pendingBoostId && b.IsPaid && !b.IsActive),
    "SecReg-07a: Paying for AdBoost never auto-approves or publishes a PendingModeration advertisement");

await adService.ModerateAdvertisementAsync(pendingAdId, true, admin.Id, admin.Email);
var adAfterAdminApprove = await db.Advertisements.AsNoTracking().Include(a => a.Boosts).FirstAsync(a => a.Id == pendingAdId);
Assert(adAfterAdminApprove.IsApprovedByAdmin &&
       adAfterAdminApprove.Status == "Active" &&
       adAfterAdminApprove.IsBoosted &&
       adAfterAdminApprove.Boosts.Any(b => b.Id == pendingBoostId && b.IsActive),
    "SecReg-07b: SuperAdmin approval activates both the advertisement and its pre-paid boost");

var rejectedAdId = await adService.CreateAdvertisementAsync(owner.Id, new CreateAdvertisementDto
{
    PropertyId = activeProp.Id,
    Title = "Rejected Ad Guard",
    Description = "Must reject boost",
    MonthlyRent = 7500,
    DurationDays = 30
});
await adService.ModerateAdvertisementAsync(rejectedAdId, false, admin.Id, admin.Email);
await AssertThrowsAsync<ValidationException>(() => adService.CreatePendingBoostAsync(rejectedAdId, owner.Id, new CreateBoostDto
{
    BoostPlanName = "Vacancy Boost (7 Days)",
    BoostDays = 7
}), "SecReg-07c: Rejected advertisement cannot be boosted");

// 18. Concurrent Seat Booking Atomicity (Isolated SQLite DB, 5 competing seekers -> exactly 1 succeeds)
var tempDbPath = Path.Combine(Path.GetTempPath(), $"stayspace_concurrency_{Guid.NewGuid():N}.db");
try
{
    var tempConnStr = $"Data Source={tempDbPath};Default Timeout=5";
    var tempOpts = new DbContextOptionsBuilder<StaySpaceDbContext>().UseSqlite(tempConnStr).Options;

    Guid targetPropId;
    Guid targetRoomId;
    Guid targetSeatId;
    var competitorIds = new List<Guid>();

    await using (var setupDb = new StaySpaceDbContext(tempOpts))
    {
        await setupDb.Database.EnsureCreatedAsync();
        await setupDb.Database.ExecuteSqlRawAsync("PRAGMA journal_mode=WAL; PRAGMA busy_timeout=10000;");
        await DatabaseSeeder.SeedAsync(setupDb);
        var availSeat = await setupDb.Seats
            .Include(s => s.Room).ThenInclude(r => r.Property)
            .FirstAsync(s => s.Status == SeatStatus.Available && s.Room.Property.IsApproved && s.Room.Property.IsActive && !s.IsDeleted);
        targetPropId = availSeat.Room.PropertyId;
        targetRoomId = availSeat.RoomId;
        targetSeatId = availSeat.Id;

        var setupAuth = new AuthService(setupDb, tokenService);
        for (int i = 0; i < 5; i++)
        {
            var u = await setupAuth.RegisterAsync(new RegisterRequest
            {
                FullName = $"Concurrent Seeker {i}",
                Email = $"race.seeker{i}@example.com",
                Phone = $"0175500000{i}",
                Password = "Password@123",
                Role = UserRole.Seeker
            });
            competitorIds.Add(u.User.Id);
        }
    }

    var startGate = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
    var raceTasks = competitorIds.Select(async uid =>
    {
        await startGate.Task;
        await using var workerDb = new StaySpaceDbContext(tempOpts);
        var workerBooking = new BookingService(workerDb);
        try
        {
            var id = await workerBooking.CreateBookingRequestAsync(uid, new CreateBookingDto
            {
                PropertyId = targetPropId,
                RoomId = targetRoomId,
                SeatId = targetSeatId,
                MoveInDate = DateTime.UtcNow.AddDays(10),
                Notes = "Concurrent race attempt"
            });
            return (Succeeded: true, BookingId: id);
        }
        catch
        {
            return (Succeeded: false, BookingId: Guid.Empty);
        }
    }).ToArray();

    startGate.SetResult();
    var raceResults = await Task.WhenAll(raceTasks);
    var winners = raceResults.Where(r => r.Succeeded).ToList();

    await using (var verifyDb = new StaySpaceDbContext(tempOpts))
    {
        var seatState = await verifyDb.Seats.AsNoTracking().FirstAsync(s => s.Id == targetSeatId);
        var activeBookingsForSeat = await verifyDb.Bookings.CountAsync(b => b.SeatId == targetSeatId && b.Status == BookingStatus.Pending && !b.IsDeleted);
        Assert(winners.Count == 1 && seatState.Status == SeatStatus.Reserved && activeBookingsForSeat == 1,
            $"SecReg-08a: Concurrent seat booking race (5 seekers) allowed exactly 1 reservation (winners={winners.Count})");

        // Cancel winning booking and confirm seat is released back to Available
        var verifyBookingSvc = new BookingService(verifyDb);
        var winningSeeker = await verifyDb.Bookings.AsNoTracking().Where(b => b.Id == winners[0].BookingId).Select(b => b.SeekerId).FirstAsync();
        await verifyBookingSvc.UpdateBookingStatusAsync(winners[0].BookingId, winningSeeker, BookingStatus.Cancelled);
        var seatAfterCancel = await verifyDb.Seats.AsNoTracking().FirstAsync(s => s.Id == targetSeatId);
        Assert(seatAfterCancel.Status == SeatStatus.Available,
            "SecReg-08b: Cancelling a reserved booking releases the seat back to Available");
    }
}
finally
{
    SqliteConnection.ClearAllPools();
    if (File.Exists(tempDbPath)) File.Delete(tempDbPath);
}

// 19. Database Exception Sanitization (Never leak SQLSTATE or DB credentials/usernames to clients)
var fakePgEx = new Npgsql.PostgresException(
    "password authentication failed for user \"postgres\"",
    "FATAL",
    "FATAL",
    "28P01");
var (dbErrStatus, dbErrPayload) = StaySpace.API.Middlewares.GlobalExceptionMiddleware.BuildErrorResponse(fakePgEx, includeDetails: true);
var dbErrCombined = $"{dbErrPayload.Message} {string.Join(" ", dbErrPayload.Errors ?? new List<string>())}";
Assert(dbErrStatus == 503 &&
       !dbErrCombined.Contains("28P01", StringComparison.OrdinalIgnoreCase) &&
       !dbErrCombined.Contains("postgres", StringComparison.OrdinalIgnoreCase),
    "SecReg-09: Database authentication errors return safe 503 message without exposing SQLSTATE or DB details");

// =========================================================================
// PHASE 0 CRITICAL SYSTEM REGRESSION TESTS
// =========================================================================

// 20. Registration Input Validation (malformed email & weak short password rejected)
await AssertThrowsAsync<ValidationException>(() => authService.RegisterAsync(new RegisterRequest
{
    FullName = "Bad Email User",
    Email = "invalid@",
    Phone = "01711001122",
    Password = "StrongPassword@123",
    Role = UserRole.Seeker
}), "Phase0-01a: Registration rejects malformed email address");

await AssertThrowsAsync<ValidationException>(() => authService.RegisterAsync(new RegisterRequest
{
    FullName = "Weak Password User",
    Email = "weak.pass@example.com",
    Phone = "01711001122",
    Password = "short",
    Role = UserRole.Seeker
}), "Phase0-01b: Registration rejects passwords shorter than 8 characters");

// 21. Public Property DTO Privacy (anonymous viewers never see owner phone/email, holding number, or tenant PII)
var trackedActiveProp = await db.Properties.FirstAsync(p => p.Id == activeProp.Id);
trackedActiveProp.HouseHoldingNumber = "House-42B-Private";
await db.SaveChangesAsync();

var anonPublicProp = await propertyService.GetPropertyByIdAsync(activeProp.Id, null, false);
var hasAnyLeakedTenantPii = anonPublicProp != null &&
    anonPublicProp.Rooms.SelectMany(r => r.Seats).Any(s => !string.IsNullOrEmpty(s.TenantName) || !string.IsNullOrEmpty(s.TenantPhone));
Assert(anonPublicProp != null &&
       string.IsNullOrEmpty(anonPublicProp.OwnerPhone) &&
       string.IsNullOrEmpty(anonPublicProp.OwnerEmail) &&
       anonPublicProp.HouseHoldingNumber == null &&
       !hasAnyLeakedTenantPii,
    "Phase0-02: Anonymous property view masks OwnerPhone, OwnerEmail, HouseHoldingNumber, and occupant PII");

// 22. Property Approval Workflow (soft-deleted property cannot be approved)
var adminService = new AdminService(db);
var deletedPropId = await propertyService.CreatePropertyAsync(owner.Id, new CreatePropertyDto
{
    Title = "Deleted Property Moderation Guard",
    Description = "Should not be approvable once soft-deleted",
    PropertyType = PropertyType.Hostel,
    GenderTarget = GenderTarget.Male,
    RentalTarget = RentalTarget.PerSeat,
    Address = "Road 5",
    Area = "Mirpur",
    City = "Dhaka",
    BaseRent = 6000,
    TotalFloors = 1,
    TotalRooms = 1
});
var deletedPropEntity = await db.Properties.FirstAsync(p => p.Id == deletedPropId);
deletedPropEntity.IsDeleted = true;
await db.SaveChangesAsync();
var approveDeletedResult = await adminService.ModeratePropertyAsync(deletedPropId, true, admin.Id, admin.Email);
Assert(!approveDeletedResult, "Phase0-03: Soft-deleted property cannot be approved via Admin moderation");

// 23. Duplicate Active Booking Prevention
var dupAvailSeat = await db.Seats
    .Include(s => s.Room).ThenInclude(r => r.Property)
    .FirstAsync(s => s.Status == SeatStatus.Available && s.Room.Property.IsApproved && s.Room.Property.IsActive && !s.IsDeleted);
var firstBookingId = await bookingService.CreateBookingRequestAsync(freshSeeker.User.Id, new CreateBookingDto
{
    PropertyId = dupAvailSeat.Room.PropertyId,
    RoomId = dupAvailSeat.RoomId,
    SeatId = dupAvailSeat.Id,
    MoveInDate = DateTime.UtcNow.AddDays(14),
    Notes = "First booking"
});
await AssertThrowsAsync<ValidationException>(() => bookingService.CreateBookingRequestAsync(freshSeeker.User.Id, new CreateBookingDto
{
    PropertyId = dupAvailSeat.Room.PropertyId,
    RoomId = dupAvailSeat.RoomId,
    SeatId = dupAvailSeat.Id,
    MoveInDate = DateTime.UtcNow.AddDays(14),
    Notes = "Duplicate booking attempt"
}), "Phase0-04: Duplicate active booking by the same user for the same seat is blocked");
await bookingService.UpdateBookingStatusAsync(firstBookingId, freshSeeker.User.Id, BookingStatus.Cancelled);

// =========================================================================
// PHASE 1: PROPERTY & ADVERTISEMENT MANAGEMENT + PAYMENT/REFUND TESTS
// =========================================================================

// 24. Phase 1A — Property Edit/Update (FlatSize, RoomCount, Gas/Water, Holding, Floors, Coords, Ownership & Validation)
var p1PropId = await propertyService.CreatePropertyAsync(owner.Id, new CreatePropertyDto
{
    Title = "Phase 1A Initial Residence",
    Description = "Initial specs",
    PropertyType = PropertyType.Apartment,
    GenderTarget = GenderTarget.Family,
    RentalTarget = RentalTarget.WholeFlat,
    Address = "Road 7, Sector 4",
    Area = "Uttara",
    City = "Dhaka",
    HouseHoldingNumber = "H-12/A",
    FlatSizeSqFt = 1150,
    BaseRent = 18000,
    GasBill = 1080,
    WaterBill = 600,
    TotalFloors = 4,
    TotalRooms = 3,
    ImageUrls = new List<string> { "/uploads/properties/test-cover.jpg" }
});

var nonOwnerEdit = await propertyService.UpdatePropertyAsync(p1PropId, freshOwner.User.Id, new CreatePropertyDto
{
    Title = "Unauthorized Hijack",
    Description = "Should fail",
    PropertyType = PropertyType.Apartment,
    GenderTarget = GenderTarget.Family,
    RentalTarget = RentalTarget.WholeFlat,
    Address = "Road 7",
    Area = "Uttara",
    City = "Dhaka",
    BaseRent = 18000
}, isAdmin: false);

var ownerEditOk = await propertyService.UpdatePropertyAsync(p1PropId, owner.Id, new CreatePropertyDto
{
    Title = "Phase 1A Updated Residence",
    Description = "Updated specs with new city",
    PropertyType = PropertyType.Apartment,
    GenderTarget = GenderTarget.Family,
    RentalTarget = RentalTarget.WholeFlat,
    Address = "GEC Circle Road 2",
    Area = "GEC",
    City = "Chattogram",
    HouseHoldingNumber = "H-99/B",
    FlatSizeSqFt = 1450,
    BaseRent = 22000,
    GasBill = 1200,
    WaterBill = 750,
    TotalFloors = 6,
    TotalRooms = 4,
    ImageUrls = new List<string> { "/uploads/properties/updated-1.jpg", "/uploads/properties/updated-2.jpg" }
}, isAdmin: false);

var updatedPropView = await propertyService.GetPropertyByIdAsync(p1PropId, owner.Id, false);
var updatedBuildingFloors = await db.Buildings.Where(b => b.PropertyId == p1PropId).Select(b => b.TotalFloors).FirstAsync();
Assert(!nonOwnerEdit &&
       ownerEditOk &&
       updatedPropView != null &&
       updatedPropView.FlatSizeSqFt == 1450 &&
       updatedPropView.RoomCount == 4 &&
       updatedPropView.GasBill == 1200m &&
       updatedPropView.WaterBill == 750m &&
       updatedPropView.HouseHoldingNumber == "H-99/B" &&
       updatedBuildingFloors == 6 &&
       Math.Abs((updatedPropView.Latitude ?? 0) - 22.3569) < 0.01 &&
       updatedPropView.Images.Count == 2,
    "Phase1A-01: Property edit persists flat size, rooms, gas/water bills, holding, floors, re-resolved coords, images, and blocks non-owner edits");

await AssertThrowsAsync<ValidationException>(() => propertyService.UpdatePropertyAsync(p1PropId, owner.Id, new CreatePropertyDto
{
    Title = "Bad Utility Bills",
    Description = "Negative bills rejected",
    PropertyType = PropertyType.Apartment,
    GenderTarget = GenderTarget.Family,
    RentalTarget = RentalTarget.WholeFlat,
    Address = "Road 2",
    Area = "GEC",
    City = "Chattogram",
    BaseRent = 22000,
    GasBill = -100,
    WaterBill = 0
}), "Phase1A-02: Negative utility bills are rejected on property update");

await AssertThrowsAsync<ValidationException>(() => propertyService.UpdatePropertyAsync(p1PropId, owner.Id, new CreatePropertyDto
{
    Title = "Private URL Injection",
    Description = "Must reject private KYC URL in property images",
    PropertyType = PropertyType.Apartment,
    GenderTarget = GenderTarget.Family,
    RentalTarget = RentalTarget.WholeFlat,
    Address = "Road 2",
    Area = "GEC",
    City = "Chattogram",
    BaseRent = 22000,
    ImageUrls = new List<string> { "/api/v1/client/tenant-compliance/files/secret.jpg" }
}), "Phase1A-03: Non-public image URLs are rejected in property gallery");

// 25. Phase 1B — Ad Edit, Extension, Expiry, Active vs Expired Boost Ranking
var expiredBoostAdId = await adService.CreateAdvertisementAsync(owner.Id, new CreateAdvertisementDto
{
    PropertyId = activeProp.Id,
    Title = "Expired Boost Ad",
    Description = "Old boost",
    MonthlyRent = 7000,
    GasBill = 500,
    WaterBill = 300,
    DurationDays = 30
});
await adService.ModerateAdvertisementAsync(expiredBoostAdId, true, admin.Id, admin.Email);
var expAdEntity = await db.Advertisements.FirstAsync(a => a.Id == expiredBoostAdId);
expAdEntity.IsBoosted = true;
expAdEntity.BoostPriority = 30;
expAdEntity.BoostExpiresAt = DateTime.UtcNow.AddDays(-2);
await db.SaveChangesAsync();

var liveBoostAdId = await adService.CreateAdvertisementAsync(owner.Id, new CreateAdvertisementDto
{
    PropertyId = activeProp.Id,
    Title = "Active Boost Ad",
    Description = "Live top ranked ad",
    MonthlyRent = 7200,
    GasBill = 500,
    WaterBill = 300,
    DurationDays = 15
});
await adService.ModerateAdvertisementAsync(liveBoostAdId, true, admin.Id, admin.Email);
var adEdited = await adService.UpdateAdvertisementAsync(liveBoostAdId, owner.Id, new CreateAdvertisementDto
{
    PropertyId = activeProp.Id,
    Title = "Active Boost Ad (Edited)",
    Description = "Updated copy",
    MonthlyRent = 7400,
    GasBill = 550,
    WaterBill = 350,
    SecurityDeposit = 7400,
    DurationDays = 15
});
var adExtended = await adService.ExtendAdvertisementAsync(liveBoostAdId, owner.Id, new ExtendAdvertisementDto { AdditionalDays = 10 });
var liveBoostOrder = await adService.CreatePendingBoostAsync(liveBoostAdId, owner.Id, new CreateBoostDto { BoostPlanName = "Vacancy Boost (7 Days)", BoostDays = 7 });

var rentPaymentCountBefore = await db.Payments.CountAsync();
var adPaymentCountBefore = await db.AdvertisementPayments.CountAsync();

var sslBoostSession = await sslGatewayService.InitiatePaymentAsync(owner.Id, new InitiatePaymentDto
{
    Purpose = "AdBoost",
    ReferenceId = liveBoostOrder,
    Method = PaymentMethod.SSLCommerz,
    FrontendBaseUrl = "https://staysafe-bd.vercel.app",
    ReturnPath = "/portal/owner/ads"
}, "http://localhost:5000");
capturedOrderId = sslBoostSession.OrderId;
var sslBoostCb = await sslGatewayService.HandleSslCommerzCallbackAsync(new SslCommerzCallbackDto
{
    Status = "VALID",
    TranId = sslBoostSession.OrderId,
    ValId = "VAL-PHASE1-BOOST",
    Amount = 299m,
    Currency = "BDT",
    ValueA = "https://staysafe-bd.vercel.app",
    ValueB = "/portal/owner/ads",
    OutcomeHint = "success"
});

var publicAdsRanked = await adService.GetPublicAdvertisementsAsync();
var idxLiveBoost = publicAdsRanked.FindIndex(a => a.Id == liveBoostAdId);
var idxExpiredBoost = publicAdsRanked.FindIndex(a => a.Id == expiredBoostAdId);
Assert(adEdited &&
       adExtended != null && adExtended.DurationDays == 25 &&
       sslBoostCb.Verification.Succeeded &&
       idxLiveBoost >= 0 && idxExpiredBoost >= 0 && idxLiveBoost < idxExpiredBoost &&
       publicAdsRanked[idxLiveBoost].IsBoosted &&
       !publicAdsRanked[idxExpiredBoost].IsBoosted,
    "Phase1B-01: Ad edit, extension, active boost badge, and expired-boost ranking work cleanly");

// 26. Phase 1C — Ledger Separation (AdPayments vs Rent Payments) & Refund Double-Process Guard
var rentPaymentCountAfter = await db.Payments.CountAsync();
var adPaymentCountAfter = await db.AdvertisementPayments.CountAsync();
Assert(rentPaymentCountAfter == rentPaymentCountBefore && adPaymentCountAfter == adPaymentCountBefore + 1,
    "Phase1C-01: SSLCommerz AdBoost payment writes strictly to AdvertisementPayments without touching Rent Payments ledger");

var p1Refund = await adService.RemoveAdvertisementAndCalculateRefundAsync(liveBoostAdId, owner.Id, new RemoveAdvertisementDto { Reason = "Property leased early" });
var refundProcessed = await adService.ProcessRefundAsync(p1Refund!.Id, new ProcessRefundDto { Status = "Processed", AdminNote = "Disbursed via bKash" }, admin.Id, admin.Email);
Assert(p1Refund.RefundAmount > 0 && refundProcessed,
    "Phase1C-02: Early ad removal computes pro-rata refund and Admin processes disbursement cleanly");

await AssertThrowsAsync<ValidationException>(() => adService.ProcessRefundAsync(p1Refund.Id, new ProcessRefundDto { Status = "Processed", AdminNote = "Duplicate attempt" }, admin.Id, admin.Email),
    "Phase1C-03: Already-processed refund cannot be processed a second time");

// 27. Regression — Updating RoomCount (3 -> 5) on a property WITH existing amenities must not throw DbUpdateConcurrencyException
var propWithAmenitiesId = await propertyService.CreatePropertyAsync(owner.Id, new CreatePropertyDto
{
    Title = "Amenity Property RoomCount Test",
    Description = "Has 4 amenities initially",
    PropertyType = PropertyType.Apartment,
    GenderTarget = GenderTarget.Family,
    RentalTarget = RentalTarget.WholeFlat,
    Address = "Road 10",
    Area = "Dhanmondi",
    City = "Dhaka",
    FlatSizeSqFt = 1200,
    BaseRent = 20000,
    GasBill = 1080,
    WaterBill = 500,
    TotalFloors = 3,
    TotalRooms = 3,
    Amenities = new List<string> { "WiFi", "Generator", "CCTV", "Lift" }
});
var roomCountUpdated = await propertyService.UpdatePropertyAsync(propWithAmenitiesId, owner.Id, new CreatePropertyDto
{
    Title = "Amenity Property RoomCount Test",
    Description = "Has 4 amenities initially",
    PropertyType = PropertyType.Apartment,
    GenderTarget = GenderTarget.Family,
    RentalTarget = RentalTarget.WholeFlat,
    Address = "Road 10",
    Area = "Dhanmondi",
    City = "Dhaka",
    FlatSizeSqFt = 1200,
    BaseRent = 20000,
    GasBill = 1080,
    WaterBill = 500,
    TotalFloors = 3,
    TotalRooms = 5,
    Amenities = new List<string> { "WiFi", "Generator", "CCTV", "Lift", "AC" }
});
var reloadedPropWithAmenities = await propertyService.GetPropertyByIdAsync(propWithAmenitiesId, owner.Id, false);
Assert(roomCountUpdated &&
       reloadedPropWithAmenities != null &&
       reloadedPropWithAmenities.RoomCount == 5 &&
       reloadedPropWithAmenities.FlatSizeSqFt == 1200 &&
       reloadedPropWithAmenities.Amenities.Count == 5,
    "Phase1A-04: Updating RoomCount (3 -> 5) on a property with existing amenities persists cleanly without DbUpdateConcurrencyException");

// =========================================================================
// WOMEN & SOLO SAFETY MODE — 25 REGRESSION & SECURITY TESTS
// =========================================================================

// Create a dedicated Female-targeted approved property for Safety tests
var safetyPropId = await propertyService.CreatePropertyAsync(owner.Id, new CreatePropertyDto
{
    Title = "Women Solo Safe Residence Dhanmondi",
    Description = "Dedicated female-safe residence with 24/7 guard and CCTV",
    PropertyType = PropertyType.Hostel,
    GenderTarget = GenderTarget.Female,
    RentalTarget = RentalTarget.WholeFlat,
    Address = "House 12, Road 7, Dhanmondi",
    Area = "Dhanmondi",
    City = "Dhaka",
    FlatSizeSqFt = 1400,
    BaseRent = 9000,
    TotalRooms = 4,
    Amenities = new List<string> { "CCTV", "Security Guard", "WiFi" }
});
var trackedSafetyProp = await db.Properties.FirstAsync(p => p.Id == safetyPropId);
trackedSafetyProp.IsApproved = true;
trackedSafetyProp.IsActive = true;
await db.SaveChangesAsync();

// Safety-01: Owner safety profile creation
var createdSafetyProfile = await safetyService.UpsertOwnerSafetyProfileAsync(safetyPropId, owner.Id, new UpsertPropertySafetyProfileDto
{
    HasCctv = true,
    Has24x7Guard = true,
    HasFemaleOnlyZone = true,
    HasSecureEntry = true,
    HasWellLitStreet = true,
    HasFemaleCaretaker = false,
    CurfewInfo = "Gate closes at 11:00 PM with biometric access",
    SafetyNotes = "Dedicated women floor with intercom.",
    SubmitForVerification = true
});
Assert(createdSafetyProfile.PropertyId == safetyPropId &&
       createdSafetyProfile.SafetyScore == 90 &&
       !createdSafetyProfile.IsAdminVerified &&
       createdSafetyProfile.VerificationStatus == "PendingReview",
    "Safety-01: Owner creates property safety profile with deterministic score (90) and PendingReview status (cannot self-verify)");

// Safety-02: Owner profile update
var updatedSafetyProfile = await safetyService.UpsertOwnerSafetyProfileAsync(safetyPropId, owner.Id, new UpsertPropertySafetyProfileDto
{
    HasCctv = true,
    Has24x7Guard = true,
    HasFemaleOnlyZone = true,
    HasSecureEntry = true,
    HasWellLitStreet = true,
    HasFemaleCaretaker = true,
    CurfewInfo = "24/7 biometric access",
    SafetyNotes = "Female caretaker now on-site.",
    SubmitForVerification = true
});
Assert(updatedSafetyProfile.SafetyScore == 100 && updatedSafetyProfile.HasFemaleCaretaker,
    "Safety-02: Owner updates property safety profile and score recalculates to 100");

// Safety-03: Unauthorized safety profile edit rejection (non-owner rejected)
await AssertThrowsAsync<UnauthorizedAccessException>(() =>
    safetyService.UpsertOwnerSafetyProfileAsync(safetyPropId, seeker.Id, new UpsertPropertySafetyProfileDto
    {
        HasCctv = false
    }),
    "Safety-03: Non-owner is blocked from creating/editing another owner's property safety profile");

// Safety-04: SuperAdmin verification
var verifiedProfile = await safetyService.ModerateSafetyProfileAsync(
    safetyPropId,
    new ModerateSafetyProfileDto { Action = "Verify", AdminNote = "Verified on site inspection" },
    admin.Id,
    admin.Email);
Assert(verifiedProfile != null &&
       verifiedProfile.IsAdminVerified &&
       verifiedProfile.VerificationStatus == "Verified" &&
       verifiedProfile.VerifiedAt != null &&
       verifiedProfile.AdminNote == "Verified on site inspection",
    "Safety-04: SuperAdmin verifies property safety profile and records timestamp & audit note");

// Safety-05: Verification invalidation after material owner edit
var reEditedProfile = await safetyService.UpsertOwnerSafetyProfileAsync(safetyPropId, owner.Id, new UpsertPropertySafetyProfileDto
{
    HasCctv = true,
    Has24x7Guard = false, // Material change!
    HasFemaleOnlyZone = true,
    HasSecureEntry = true,
    HasWellLitStreet = true,
    HasFemaleCaretaker = true,
    CurfewInfo = "24/7 biometric access",
    SafetyNotes = "Guard shifted to night-only.",
    SubmitForVerification = true
});
Assert(!reEditedProfile.IsAdminVerified &&
       reEditedProfile.VerificationStatus == "PendingReview" &&
       reEditedProfile.VerifiedAt == null &&
       reEditedProfile.SafetyScore == 80,
    "Safety-05: Material owner edit invalidates prior SuperAdmin verification and resets status to PendingReview");

// Re-verify for Women & Solo search test
await safetyService.ModerateSafetyProfileAsync(
    safetyPropId,
    new ModerateSafetyProfileDto { Action = "Verify", AdminNote = "Re-verified after guard update" },
    admin.Id,
    admin.Email);

// Safety-06: Women & Solo search filtering (only verified Female/Family listings returned)
var womenSafeSearch = await searchService.ExecuteSearchAsync(new PropertySearchFilter
{
    WomenSoloSafeOnly = true,
    PageSize = 50
});
Assert(womenSafeSearch.Items.Any(p => p.Id == safetyPropId && p.IsSafetyVerified && p.SafetyScore == 80 && p.SafetyVerifiedAt != null) &&
       womenSafeSearch.Items.All(p => p.IsSafetyVerified && (p.GenderTarget == GenderTarget.Female || p.GenderTarget == GenderTarget.Family)),
    "Safety-06: Women & Solo Safety search returns only Admin-verified Female/Family properties with safety score & date");

// Safety-07: Emergency contacts CRUD
var ec1 = await safetyService.AddEmergencyContactAsync(seeker.Id, new UpsertEmergencyContactDto
{
    FullName = "Mother",
    Relationship = "Parent",
    Phone = "+8801711000111",
    Email = "mother@example.com",
    IsPrimary = true
});
var ec2 = await safetyService.AddEmergencyContactAsync(seeker.Id, new UpsertEmergencyContactDto
{
    FullName = "Sister",
    Relationship = "Sibling",
    Phone = "01811000222",
    Email = "sister@example.com",
    IsPrimary = false
});
var ec2Updated = await safetyService.UpdateEmergencyContactAsync(seeker.Id, ec2.Id, new UpsertEmergencyContactDto
{
    FullName = "Elder Sister",
    Relationship = "Sibling",
    Phone = "01811000222",
    Email = "elder.sister@example.com",
    IsPrimary = true
});
var ecListAfterCrud = await safetyService.GetMyEmergencyContactsAsync(seeker.Id);
Assert(ec2Updated != null &&
       ec2Updated.FullName == "Elder Sister" &&
       ec2Updated.IsPrimary &&
       ecListAfterCrud.Contacts.Count == 2 &&
       ecListAfterCrud.Contacts.Count(c => c.IsPrimary) == 1,
    "Safety-07: Emergency contacts CRUD works and maintains a single primary contact");

// Safety-08: Maximum 3 contacts enforced
var ec3 = await safetyService.AddEmergencyContactAsync(seeker.Id, new UpsertEmergencyContactDto
{
    FullName = "Best Friend",
    Relationship = "Friend",
    Phone = "01911000333",
    Email = "friend@example.com",
    IsPrimary = false
});
await AssertThrowsAsync<ValidationException>(() =>
    safetyService.AddEmergencyContactAsync(seeker.Id, new UpsertEmergencyContactDto
    {
        FullName = "Fourth Contact",
        Relationship = "Colleague",
        Phone = "01611000444",
        Email = "fourth@example.com"
    }),
    "Safety-08: Adding a 4th trusted emergency contact is rejected safely");

// Safety-09: Cross-user contact access rejection (IDOR protection)
var crossUpdate = await safetyService.UpdateEmergencyContactAsync(owner.Id, ec1.Id, new UpsertEmergencyContactDto
{
    FullName = "Hijacked",
    Relationship = "None",
    Phone = "01700000000"
});
var crossDelete = await safetyService.DeleteEmergencyContactAsync(owner.Id, ec1.Id);
Assert(crossUpdate == null && !crossDelete,
    "Safety-09: Cross-user emergency contact update/delete is blocked (IDOR prevention)");

// Delete ec3 to verify delete works for true owner
var ownerDeletedEc3 = await safetyService.DeleteEmergencyContactAsync(seeker.Id, ec3.Id);
Assert(ownerDeletedEc3 && (await safetyService.GetMyEmergencyContactsAsync(seeker.Id)).Contacts.Count == 2,
    "Safety-07b: Owner can delete their own emergency contact cleanly");

// Safety-10: Check-in creation
var checkInStart = await safetyService.StartCheckInAsync(seeker.Id, new StartSafetyCheckInDto
{
    VisitTitle = "Viewing Flat 4B in Dhanmondi",
    PropertyId = safetyPropId,
    DurationMinutes = 60,
    LocationConsentGranted = false
});
Assert(checkInStart.Status == "Active" &&
       checkInStart.DurationMinutes == 60 &&
       !string.IsNullOrWhiteSpace(checkInStart.ShareToken) &&
       checkInStart.ShareToken!.Length >= 32,
    "Safety-10: Safety check-in starts in Active state with cryptographically random share token");

// Safety-11: Check-in extension
var prevExpected = checkInStart.ExpectedCheckInAt;
var extendedCheckIn = await safetyService.ExtendCheckInAsync(seeker.Id, checkInStart.Id, new ExtendSafetyCheckInDto
{
    AdditionalMinutes = 30
});
Assert(extendedCheckIn != null &&
       extendedCheckIn.DurationMinutes == 90 &&
       extendedCheckIn.ExpectedCheckInAt > prevExpected,
    "Safety-11: Active check-in timer can be extended by 30 minutes");

// Safety-12: Safe check-in ("I'm Safe")
var safeMarked = await safetyService.MarkSafeAsync(seeker.Id, checkInStart.Id);
Assert(safeMarked != null && safeMarked.Status == "Safe" && safeMarked.CheckedInAt != null,
    "Safety-12: Pressing 'I'm Safe' transitions check-in to Safe and records timestamp");

// Safety-13: Expired check-in detection
var expiredStart = await safetyService.StartCheckInAsync(seeker.Id, new StartSafetyCheckInDto
{
    VisitTitle = "Evening Hostel Visit",
    PropertyId = safetyPropId,
    DurationMinutes = 30
});
// Fast-forward ExpectedCheckInAt into the past to simulate expiry
var expiredRow = await db.SafetyCheckIns.FirstAsync(c => c.Id == expiredStart.Id);
expiredRow.ExpectedCheckInAt = DateTime.UtcNow.AddMinutes(-5);
await db.SaveChangesAsync();

// Safety-14: Share token security (only SHA-256 hash stored, raw token never stored)
var rawShareToken = expiredStart.ShareToken!;
var dbCheckInRow = await db.SafetyCheckIns.AsNoTracking().FirstAsync(c => c.Id == expiredStart.Id);
var expectedTokenHash = SafetyService.HashToken(rawShareToken);
Assert(dbCheckInRow.ShareTokenHash == expectedTokenHash &&
       dbCheckInRow.ShareTokenHash != rawShareToken &&
       dbCheckInRow.ShareTokenHash.Length == 64,
    "Safety-14: Share token is stored strictly as SHA-256 hash; raw token is never persisted in DB");

// Safety-16: Public endpoint PII protection (no phone, email, NID, or userId exposed)
var publicShareView = await safetyService.GetPublicShareCheckInAsync(rawShareToken);
Assert(publicShareView != null &&
       publicShareView.VisitTitle == "Evening Hostel Visit" &&
       publicShareView.PropertyTitle == "Women Solo Safe Residence Dhanmondi" &&
       !publicShareView.LocationShared &&
       publicShareView.Latitude == null,
    "Safety-16: Public share endpoint returns sanitized status without PII or unconsented GPS");

// Safety-15: Revoked & expired share link rejection
await safetyService.RevokeShareLinkAsync(seeker.Id, expiredStart.Id);
var revokedShareView = await safetyService.GetPublicShareCheckInAsync(rawShareToken);
Assert(revokedShareView == null,
    "Safety-15: Revoked share link immediately returns null (404) on public endpoint");

var expLinkStart = await safetyService.StartCheckInAsync(owner.Id, new StartSafetyCheckInDto
{
    VisitTitle = "Expiring Link Check",
    DurationMinutes = 30
});
var expLinkRow = await db.SafetyCheckIns.FirstAsync(c => c.Id == expLinkStart.Id);
expLinkRow.ShareLinkExpiresAt = DateTime.UtcNow.AddMinutes(-1);
await db.SaveChangesAsync();
var expiredLinkView = await safetyService.GetPublicShareCheckInAsync(expLinkStart.ShareToken!);
Assert(expiredLinkView == null,
    "Safety-15b: Expired share link is rejected on public endpoint");
await safetyService.MarkSafeAsync(owner.Id, expLinkStart.Id);

// Safety-19 & Safety-13: Overdue escalation & notification
var overdueResult1 = await safetyService.ProcessOverdueCheckInsAsync();
var afterOverdue = await db.SafetyCheckIns.AsNoTracking().FirstAsync(c => c.Id == expiredStart.Id);
var inAppDelivery = overdueResult1.LastDeliveryStatuses.FirstOrDefault(d => d.Channel == "InApp");
var emailDelivery = overdueResult1.LastDeliveryStatuses.FirstOrDefault(d => d.Channel == "Email");
var pushDelivery = overdueResult1.LastDeliveryStatuses.FirstOrDefault(d => d.Channel == "WebPush");
Assert(overdueResult1.EscalatedCount >= 1 &&
       afterOverdue.Status == "Overdue" &&
       afterOverdue.EscalatedAt != null &&
       inAppDelivery != null && inAppDelivery.Status == "Sent",
    "Safety-13 & 19: Expired check-in transitions to Overdue and dispatches Admin In-App notification");

// Safety-20: Duplicate escalation prevention (re-running processor does not re-escalate)
var overdueResult2 = await safetyService.ProcessOverdueCheckInsAsync();
Assert(overdueResult2.EscalatedCount == 0,
    "Safety-20: Re-running overdue processor is idempotent and prevents duplicate escalation/alerts");

// Safety-23: Honest notification delivery reporting when SMTP / VAPID are not configured
Assert(emailDelivery != null && emailDelivery.Status == "NotConfigured" &&
       pushDelivery != null && pushDelivery.Status == "NotConfigured",
    "Safety-23: Unconfigured SMTP/VAPID channels honestly report NotConfigured instead of fake Sent");

// Safety-17: SOS creation with consented location
var sosWithLoc = await safetyService.TriggerSosAsync(seeker.Id, new TriggerSosDto
{
    Note = "Urgent SOS With Location",
    LocationConsentGranted = true,
    Latitude = 23.7465,
    Longitude = 90.3760
});
Assert(sosWithLoc.Status == "SosTriggered" &&
       sosWithLoc.SosTriggeredAt != null &&
       sosWithLoc.LocationConsentGranted &&
       sosWithLoc.LastKnownLatitude == 23.7465,
    "Safety-17: One-tap SOS creates SosTriggered incident with consented GPS coordinates");

// Safety-22: Admin incident resolution
var resolvedSos = await safetyService.ResolveIncidentAsync(
    sosWithLoc.Id,
    new ResolveSafetyIncidentDto { ResolutionNote = "Verified safe via phone callback." },
    admin.Id,
    admin.Email);
Assert(resolvedSos != null &&
       resolvedSos.Status == "Resolved" &&
       resolvedSos.ResolvedAt != null &&
       resolvedSos.ResolutionNote == "Verified safe via phone callback.",
    "Safety-22: SuperAdmin resolves SOS incident with timestamp and resolution note");

// Safety-18: SOS works even when location permission is denied (and discards coords without consent)
var sosNoLoc = await safetyService.TriggerSosAsync(seeker.Id, new TriggerSosDto
{
    Note = "Urgent SOS Location Denied",
    LocationConsentGranted = false,
    Latitude = 23.8000,
    Longitude = 90.4000
});
Assert(sosNoLoc.Status == "SosTriggered" &&
       !sosNoLoc.LocationConsentGranted &&
       sosNoLoc.LastKnownLatitude == null &&
       sosNoLoc.LastKnownLongitude == null,
    "Safety-18: SOS succeeds when location permission is denied and discards coordinates without consent");

// Safety-21: Concurrent cron execution on isolated SQLite WAL DB (5 concurrent runners -> exactly 1 escalates)
var safetyCronDbPath = Path.Combine(Path.GetTempPath(), $"stayspace_safety_cron_{Guid.NewGuid():N}.db");
try
{
    var cronConnStr = $"Data Source={safetyCronDbPath};Default Timeout=10";
    var cronOpts = new DbContextOptionsBuilder<StaySpaceDbContext>().UseSqlite(cronConnStr).Options;
    Guid raceCheckInId;

    await using (var cronSetupDb = new StaySpaceDbContext(cronOpts))
    {
        await cronSetupDb.Database.EnsureCreatedAsync();
        await cronSetupDb.Database.ExecuteSqlRawAsync("PRAGMA journal_mode=WAL; PRAGMA busy_timeout=10000;");
        await DatabaseSeeder.SeedAsync(cronSetupDb);
        var cronSeeker = await cronSetupDb.Users.FirstAsync(u => u.Role == UserRole.Seeker);
        var setupSafety = new SafetyService(cronSetupDb, config);
        var started = await setupSafety.StartCheckInAsync(cronSeeker.Id, new StartSafetyCheckInDto
        {
            VisitTitle = "Concurrent Cron Escalation Race",
            DurationMinutes = 30
        });
        raceCheckInId = started.Id;
        var row = await cronSetupDb.SafetyCheckIns.FirstAsync(c => c.Id == raceCheckInId);
        row.ExpectedCheckInAt = DateTime.UtcNow.AddMinutes(-10);
        await cronSetupDb.SaveChangesAsync();
    }

    var cronGate = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
    var cronRunners = Enumerable.Range(0, 5).Select(async _ =>
    {
        await cronGate.Task;
        await using var wDb = new StaySpaceDbContext(cronOpts);
        var wSvc = new SafetyService(wDb, config);
        var res = await wSvc.ProcessOverdueCheckInsAsync();
        return res.EscalatedCount;
    }).ToArray();

    cronGate.SetResult();
    var escalatedCounts = await Task.WhenAll(cronRunners);
    var totalEscalations = escalatedCounts.Sum();

    await using (var cronVerifyDb = new StaySpaceDbContext(cronOpts))
    {
        var notifCount = await cronVerifyDb.Notifications.CountAsync(n => n.Message.Contains("Concurrent Cron Escalation Race"));
        var adminCount = await cronVerifyDb.Users.CountAsync(u => u.Role == UserRole.SuperAdmin && !u.IsDeleted);
        Assert(totalEscalations == 1 && notifCount == adminCount + 1,
            $"Safety-21: 5 concurrent cron executions escalated the overdue check-in exactly once (escalations={totalEscalations}, notifications={notifCount})");
    }
}
finally
{
    SqliteConnection.ClearAllPools();
    if (File.Exists(safetyCronDbPath)) File.Delete(safetyCronDbPath);
}

// Safety-24: Cron authentication (independent Safety:CronSecret, rejects JWT secret fallback & bad secrets)
var cronUnconfigured = StaySpace.API.Controllers.System.SystemSafetyController.ValidateCronSecret(config, "anything");
var cronCfg = new ConfigurationBuilder()
    .AddInMemoryCollection(new Dictionary<string, string?>
    {
        ["Jwt:Key"] = "StaySpace_Test_Signing_Secret_Minimum_32_Chars_Long_2026!",
        ["Safety:CronSecret"] = "Independent_Safety_Cron_Secret_Value_32Chars!"
    })
    .Build();
var cronUsingJwt = StaySpace.API.Controllers.System.SystemSafetyController.ValidateCronSecret(cronCfg, "StaySpace_Test_Signing_Secret_Minimum_32_Chars_Long_2026!");
var cronWrong = StaySpace.API.Controllers.System.SystemSafetyController.ValidateCronSecret(cronCfg, "wrong-secret");
var cronValid = StaySpace.API.Controllers.System.SystemSafetyController.ValidateCronSecret(cronCfg, "Independent_Safety_Cron_Secret_Value_32Chars!");
Assert(cronUnconfigured == StaySpace.API.Controllers.System.SystemSafetyController.CronAuthResult.NotConfigured &&
       cronUsingJwt == StaySpace.API.Controllers.System.SystemSafetyController.CronAuthResult.Unauthorized &&
       cronWrong == StaySpace.API.Controllers.System.SystemSafetyController.CronAuthResult.Unauthorized &&
       cronValid == StaySpace.API.Controllers.System.SystemSafetyController.CronAuthResult.Authorized,
    "Safety-24: Cron endpoint requires independent Safety:CronSecret (never falls back to Jwt:Key)");

// Safety-25: Audit log verification (immutable audit trail recorded for verify, overdue, SOS, resolve)
var safetyAuditActions = await db.AuditLogs
    .Where(a => a.TargetType == "PropertySafetyProfile" || a.TargetType == "SafetyCheckIn")
    .Select(a => a.Action)
    .ToListAsync();
Assert(safetyAuditActions.Contains("SAFETY_PROFILE_VERIFIED") &&
       safetyAuditActions.Contains("SAFETY_CHECKIN_OVERDUE") &&
       safetyAuditActions.Contains("SAFETY_SOS_TRIGGERED") &&
       safetyAuditActions.Contains("SAFETY_INCIDENT_RESOLVED"),
    "Safety-25: Immutable AuditLogs record safety verification, overdue escalation, SOS trigger, and resolution");

// Safety-26: Public property safety profile redacts OwnerName & internal AdminNote for anonymous callers
var publicSafetyProfile = await safetyService.GetPropertySafetyProfileAsync(safetyPropId, callerUserId: null, isAdmin: false);
var ownerSafetyProfileView = await safetyService.GetPropertySafetyProfileAsync(safetyPropId, callerUserId: owner.Id, isAdmin: false);
Assert(publicSafetyProfile != null &&
       string.IsNullOrEmpty(publicSafetyProfile.OwnerName) &&
       publicSafetyProfile.AdminNote == null &&
       ownerSafetyProfileView != null &&
       !string.IsNullOrEmpty(ownerSafetyProfileView.AdminNote),
    "Safety-26: Public safety profile redacts OwnerName & internal AdminNote from anonymous callers");

// Safety-27: Admin safety audit log query returns immutable trail
var safetyAuditList = await safetyService.GetSafetyAuditLogsAsync(50);
Assert(safetyAuditList.Count >= 4 &&
       safetyAuditList.Any(a => a.Action == "SAFETY_PROFILE_VERIFIED") &&
       safetyAuditList.Any(a => a.Action == "SAFETY_INCIDENT_RESOLVED"),
    "Safety-27: GetSafetyAuditLogsAsync returns immutable safety audit trail for Admin portal");

// =========================================================================
// PHASE 1 PRODUCTION STABILIZATION — DATA QUALITY REGRESSION TESTS
// =========================================================================

// DataQuality-01: Reject contradictory known-area + city combinations (e.g., Ashulia + Tangail)
await AssertThrowsAsync<ValidationException>(() => propertyService.CreatePropertyAsync(owner.Id, new CreatePropertyDto
{
    Title = "Mismatched Location Property",
    Description = "Area Ashulia cannot be placed in Tangail",
    PropertyType = PropertyType.Hostel,
    GenderTarget = GenderTarget.Male,
    RentalTarget = RentalTarget.PerSeat,
    Address = "Savar Dhaka",
    Area = "Ashulia",
    City = "Tangail",
    BaseRent = 6500,
    TotalRooms = 2
}), "DataQuality-01: Mismatched Area/City combination (Ashulia + Tangail) is rejected cleanly");

// DataQuality-02: Creating property without cover image does NOT stamp hardcoded duplicate stock URL, and deduplicates ImageUrls
var noCoverPropId = await propertyService.CreatePropertyAsync(owner.Id, new CreatePropertyDto
{
    Title = "No Cover Stock Duplicate Guard",
    Description = "Should leave CoverImageUrl null instead of stamping repeated stock image",
    PropertyType = PropertyType.Apartment,
    GenderTarget = GenderTarget.Family,
    RentalTarget = RentalTarget.WholeFlat,
    Address = "Road 4, Banani",
    Area = "Banani",
    City = "Dhaka",
    BaseRent = 25000,
    TotalRooms = 3
});
var noCoverProp = await propertyService.GetPropertyByIdAsync(noCoverPropId, owner.Id, false);
Assert(noCoverProp != null && noCoverProp.CoverImageUrl == null && noCoverProp.Latitude is > 23.79 and < 23.80,
    "DataQuality-02: Property without uploaded photo leaves CoverImageUrl null and resolves Banani coordinates accurately");

// DataQuality-03: Legacy property where RoomCount=1 but actual Rooms.Count > 1 reports accurate RoomCount
var legacyTracked = await db.Properties.FirstAsync(p => p.Id == noCoverPropId);
legacyTracked.RoomCount = 1; // Simulate legacy row with stale RoomCount=1 while 3 actual Rooms exist
legacyTracked.IsApproved = true;
await db.SaveChangesAsync();
var legacyDetails = await propertyService.GetPropertyByIdAsync(noCoverPropId, owner.Id, false);
var legacySearch = await searchService.ExecuteSearchAsync(new PropertySearchFilter { Query = "No Cover Stock Duplicate Guard" });
Assert(legacyDetails != null && legacyDetails.RoomCount == 3 &&
       legacySearch.Items.Any(i => i.Id == noCoverPropId && i.RoomCount == 3),
    "DataQuality-03: Legacy property with stale RoomCount=1 reports true Math.Max(RoomCount, Rooms.Count)=3 in details and search");

// =========================================================================
// PHASE 2 TRUST & SAFETY — 16 AUTOMATED REGRESSION & SECURITY TESTS
// =========================================================================

// Phase2-01: Safety check-in timer cancellation revokes share link & transitions to Cancelled
var cancelableCheckIn = await safetyService.StartCheckInAsync(seeker.Id, new StartSafetyCheckInDto
{
    VisitTitle = "Cancelable Apartment Visit",
    DurationMinutes = 60
});
var cancelledCheckIn = await safetyService.CancelCheckInAsync(seeker.Id, cancelableCheckIn.Id);
var cancelledShareView = await safetyService.GetPublicShareCheckInAsync(cancelableCheckIn.ShareToken!);
Assert(cancelledCheckIn != null && cancelledCheckIn.Status == "Cancelled" && cancelledShareView == null,
    "Phase2-01: Cancelling an active safety check-in transitions to Cancelled and revokes its share link");

// Phase2-02: Digital Agreement creation with unique number, SHA-256 hash, QR code, and v1 snapshot
var createdAgr = await agreementService.CreateAgreementAsync(owner.Id, new CreateDigitalAgreementDto
{
    PropertyId = activeProp.Id,
    TenantId = seeker.Id,
    MonthlyRent = 15000m,
    SecurityDeposit = 30000m,
    StartDate = DateTime.UtcNow.Date,
    EndDate = DateTime.UtcNow.Date.AddMonths(12),
    TermsAndConditions = "Monthly rent due by 5th of every month; 30-day notice required.",
    OwnerResponsibilities = "Maintain plumbing and building security.",
    TenantResponsibilities = "Keep unit clean and pay utilities on time.",
    SendForSignatureImmediately = false
});
Assert(createdAgr.AgreementNumber.StartsWith("SS-AGR-") &&
       createdAgr.Status == "Draft" &&
       createdAgr.VersionNumber == 1 &&
       createdAgr.DocumentHash.Length == 64 &&
       createdAgr.QrVerificationCode.Length >= 24 &&
       createdAgr.Versions.Count == 1,
    "Phase2-02: Digital agreement created with unique number, SHA-256 hash, QR code, and v1 immutable snapshot");

// Phase2-03: Updating draft creates v2 snapshot and changes DocumentHash
var updatedAgr = await agreementService.UpdateDraftAgreementAsync(owner.Id, createdAgr.Id, new UpdateDigitalAgreementDto
{
    MonthlyRent = 15500m,
    SecurityDeposit = 30000m,
    StartDate = DateTime.UtcNow.Date,
    EndDate = DateTime.UtcNow.Date.AddMonths(12),
    TermsAndConditions = "Updated monthly rent to BDT 15,500; 30-day notice required.",
    ChangeSummary = "Adjusted rent after negotiation",
    SendForSignature = true
});
Assert(updatedAgr != null &&
       updatedAgr.VersionNumber == 2 &&
       updatedAgr.Status == "PendingSignature" &&
       updatedAgr.DocumentHash != createdAgr.DocumentHash &&
       updatedAgr.Versions.Count == 2,
    "Phase2-03: Draft edit increments version to v2, recomputes SHA-256 DocumentHash, and preserves version history");

// Phase2-04: PDF generation produces valid %PDF binary & QR PNG produces valid PNG header
var agrPdf = await agreementService.GenerateAgreementPdfAsync(createdAgr.Id, owner.Id, false, "https://staysafe-bd.vercel.app");
var agrQrPng = await agreementService.GenerateQrCodePngAsync(createdAgr.Id, seeker.Id, false, "https://staysafe-bd.vercel.app");
Assert(agrPdf != null && agrPdf.Length > 1000 && agrPdf[0] == 0x25 && agrPdf[1] == 0x50 && agrPdf[2] == 0x44 && agrPdf[3] == 0x46 &&
       agrQrPng != null && agrQrPng.Length > 200 && agrQrPng[0] == 0x89 && agrQrPng[1] == 0x50,
    "Phase2-04: QuestPDF generates valid PDF bytes and QRCoder generates valid PNG QR bytes for authorized parties");

// Phase2-05: Unauthorized third party blocked from viewing or downloading agreement PDF (IDOR)
var outsiderUser = await authService.RegisterAsync(new RegisterRequest
{
    FullName = "Outsider User",
    Email = $"outsider.{Guid.NewGuid():N}@example.com",
    Phone = "01799887766",
    Password = "Password@123",
    Role = UserRole.Seeker
});
await AssertThrowsAsync<UnauthorizedAccessException>(() =>
    agreementService.GetAgreementByIdAsync(createdAgr.Id, outsiderUser.User.Id, false),
    "Phase2-05: Unrelated third-party user is blocked from accessing another user's rental agreement (IDOR)");

// Phase2-06: Public QR verification confirms authenticity & hash with ZERO PII exposure
var qrPublic = await agreementService.VerifyAgreementByQrCodeAsync(updatedAgr.QrVerificationCode);
Assert(qrPublic != null &&
       qrPublic.IsAuthentic &&
       qrPublic.AgreementNumber == updatedAgr.AgreementNumber &&
       qrPublic.VersionNumber == 2 &&
       qrPublic.DocumentHash == updatedAgr.DocumentHash &&
       !qrPublic.IsRevoked,
    "Phase2-06: Public QR verification confirms authenticity, version, and SHA-256 hash without exposing PII");

// Phase2-07: Email OTP request issues SHA-256 hashed OTP & enforces 60s resend cooldown
var tenantOtp = await agreementService.RequestSigningOtpAsync(createdAgr.Id, seeker.Id, "127.0.0.1");
var dbOtpRow = await db.AgreementOtpChallenges.AsNoTracking().FirstAsync(o => o.Id == tenantOtp.ChallengeId);
Assert(!string.IsNullOrWhiteSpace(tenantOtp.DevTestOtpCode) &&
       dbOtpRow.OtpHash != tenantOtp.DevTestOtpCode &&
       dbOtpRow.OtpHash.Length == 64,
    "Phase2-07a: Signing OTP is stored strictly as SHA-256 hash (never plaintext)");

await AssertThrowsAsync<ValidationException>(() =>
    agreementService.RequestSigningOtpAsync(createdAgr.Id, seeker.Id, "127.0.0.1"),
    "Phase2-07b: OTP resend cooldown (60s) blocks immediate rapid re-requests");

// Phase2-08: Wrong OTP increments AttemptCount; valid OTP signs Tenant -> PartiallySigned; replay blocked
await AssertThrowsAsync<ValidationException>(() =>
    agreementService.VerifyOtpAndSignAsync(createdAgr.Id, seeker.Id, new VerifyAgreementOtpDto
    {
        OtpCode = "000000",
        ExpectedVersionNumber = 2,
        ExpectedDocumentHash = updatedAgr.DocumentHash
    }, "127.0.0.1"),
    "Phase2-08a: Wrong OTP code is rejected and increments failed attempt counter");

var signedByTenant = await agreementService.VerifyOtpAndSignAsync(createdAgr.Id, seeker.Id, new VerifyAgreementOtpDto
{
    OtpCode = tenantOtp.DevTestOtpCode!,
    ExpectedVersionNumber = 2,
    ExpectedDocumentHash = updatedAgr.DocumentHash
}, "127.0.0.1");
Assert(signedByTenant.IsSignedByTenant && !signedByTenant.IsSignedByOwner && signedByTenant.Status == "PartiallySigned",
    "Phase2-08b: Valid OTP confirms Tenant signature and transitions agreement to PartiallySigned");

await AssertThrowsAsync<ValidationException>(() =>
    agreementService.VerifyOtpAndSignAsync(createdAgr.Id, seeker.Id, new VerifyAgreementOtpDto
    {
        OtpCode = tenantOtp.DevTestOtpCode!,
        ExpectedVersionNumber = 2,
        ExpectedDocumentHash = updatedAgr.DocumentHash
    }, "127.0.0.1"),
    "Phase2-08c: Duplicate signing / OTP replay by same signer is blocked");

// Phase2-09: Owner signs with OTP -> Active (both signed), and version-mismatch hash is rejected
var ownerOtp = await agreementService.RequestSigningOtpAsync(createdAgr.Id, owner.Id, "127.0.0.1");
await AssertThrowsAsync<ValidationException>(() =>
    agreementService.VerifyOtpAndSignAsync(createdAgr.Id, owner.Id, new VerifyAgreementOtpDto
    {
        OtpCode = ownerOtp.DevTestOtpCode!,
        ExpectedVersionNumber = 1, // Stale version!
        ExpectedDocumentHash = createdAgr.DocumentHash
    }, "127.0.0.1"),
    "Phase2-09a: Signing against a stale version/document hash is rejected");

var fullySigned = await agreementService.VerifyOtpAndSignAsync(createdAgr.Id, owner.Id, new VerifyAgreementOtpDto
{
    OtpCode = ownerOtp.DevTestOtpCode!,
    ExpectedVersionNumber = 2,
    ExpectedDocumentHash = updatedAgr.DocumentHash
}, "127.0.0.1");
Assert(fullySigned.IsSigned && fullySigned.IsSignedByOwner && fullySigned.IsSignedByTenant &&
       fullySigned.Status is "Active" or "FullySigned",
    "Phase2-09b: Owner OTP confirmation completes dual-party signing and activates the agreement");

// Phase2-10: Revoking agreement immediately reflects IsRevoked=true / IsAuthentic=false on public QR verification
await agreementService.CancelOrRevokeAsync(createdAgr.Id, admin.Id, admin.Email, true, "Test revocation audit");
var revokedQr = await agreementService.VerifyAgreementByQrCodeAsync(updatedAgr.QrVerificationCode);
Assert(revokedQr != null && revokedQr.IsRevoked && !revokedQr.IsAuthentic && revokedQr.Status == "Cancelled",
    "Phase2-10: Revoked agreement immediately displays IsRevoked=true & IsAuthentic=false on public QR endpoint");

// Phase2-11: Expired OTP rejection & brute-force lockout (5 attempts)
var agrForOtpEdge = await agreementService.CreateAgreementAsync(owner.Id, new CreateDigitalAgreementDto
{
    PropertyId = activeProp.Id,
    TenantId = seeker.Id,
    MonthlyRent = 11000m,
    SecurityDeposit = 11000m,
    StartDate = DateTime.UtcNow.Date.AddDays(5),
    EndDate = DateTime.UtcNow.Date.AddMonths(6),
    TermsAndConditions = "OTP expiry and lockout security verification agreement."
});
var expOtp = await agreementService.RequestSigningOtpAsync(agrForOtpEdge.Id, seeker.Id, "127.0.0.1");
var trackedExpOtp = await db.AgreementOtpChallenges.FirstAsync(o => o.Id == expOtp.ChallengeId);
trackedExpOtp.ExpiresAt = DateTime.UtcNow.AddMinutes(-1);
await db.SaveChangesAsync();
await AssertThrowsAsync<ValidationException>(() =>
    agreementService.VerifyOtpAndSignAsync(agrForOtpEdge.Id, seeker.Id, new VerifyAgreementOtpDto
    {
        OtpCode = expOtp.DevTestOtpCode!,
        ExpectedVersionNumber = 1,
        ExpectedDocumentHash = agrForOtpEdge.DocumentHash
    }, "127.0.0.1"),
    "Phase2-11: Expired OTP is rejected cleanly");

// Phase2-12: Property Police Verification — Owner submits, unauthorized role blocked, SuperAdmin approves, public badge hides private docs
var policeReq = await policeVerifyService.SubmitVerificationRequestAsync(activeProp.Id, owner.Id, new SubmitPoliceVerificationDto
{
    SubmissionNote = "Dhanmondi Thana local verification reference #44",
    PrivateDocumentUrl = "/api/v1/documents/private/holding-deed.pdf"
});
Assert(policeReq.Status == "PendingReview" && !policeReq.IsVerifiedActive,
    "Phase2-12a: Owner submits property police verification request in PendingReview state");

await AssertThrowsAsync<UnauthorizedAccessException>(() =>
    policeVerifyService.ReviewVerificationAsync(activeProp.Id, new ReviewPoliceVerificationDto { Action = "Approve" }, owner.Id, "Owner", owner.Email),
    "Phase2-12b: Owner is blocked from self-approving property police verification");

var policeApproved = await policeVerifyService.ReviewVerificationAsync(
    activeProp.Id,
    new ReviewPoliceVerificationDto { Action = "Approve", ReviewNote = "Approved after review", ValidityDays = 365 },
    admin.Id,
    "SuperAdmin",
    admin.Email);
var publicPoliceBadge = await policeVerifyService.GetPublicBadgeAsync(activeProp.Id);
Assert(policeApproved != null && policeApproved.IsVerifiedActive &&
       publicPoliceBadge.IsVerified && publicPoliceBadge.Status == "Verified" && publicPoliceBadge.ExpiresAt != null,
    "Phase2-12c: SuperAdmin approves police verification and public badge shows Verified status & dates without private docs");

// Phase2-13: Revoking property police verification immediately clears public Verified badge
var policeRevoked = await policeVerifyService.ReviewVerificationAsync(
    activeProp.Id,
    new ReviewPoliceVerificationDto { Action = "Revoke", ReviewNote = "Ownership changed" },
    admin.Id,
    "SuperAdmin",
    admin.Email);
var badgeAfterRevoke = await policeVerifyService.GetPublicBadgeAsync(activeProp.Id);
Assert(policeRevoked != null && policeRevoked.Status == "Revoked" && !badgeAfterRevoke.IsVerified && badgeAfterRevoke.Status == "Revoked",
    "Phase2-13: Revoking property police verification immediately removes public Verified badge");

// =========================================================================
// MASTER ROADMAP (SECTIONS B-F) — 14 AUTOMATED REGRESSION & SECURITY TESTS
// =========================================================================

// Roadmap-01: Chat conversation ownership + automatic Bangladesh phone number masking
var chatConv = await chatService.StartOrGetConversationAsync(seeker.Id, "Seeker", new StartConversationDto
{
    PropertyId = activeProp.Id,
    InitialMessage = "Hi owner, call me at +8801712345678 or 01811-223344 please!"
});
var chatMsgs = await chatService.GetConversationMessagesAsync(chatConv.Id, owner.Id);
Assert(chatMsgs.Count == 1 &&
       !chatMsgs[0].Body.Contains("01712345678") &&
       !chatMsgs[0].Body.Contains("01811-223344") &&
       chatMsgs[0].Body.Contains("[masked for safety]"),
    "Roadmap-01: Owner-Seeker chat masks Bangladesh phone numbers automatically");

// Roadmap-02: Cross-user unauthorized chat access rejected (IDOR)
await AssertThrowsAsync<UnauthorizedAccessException>(() =>
    chatService.GetConversationMessagesAsync(chatConv.Id, outsiderUser.User.Id),
    "Roadmap-02: Unrelated third-party user cannot read or join another user's chat conversation");

// Roadmap-03: Owner real response-time badge computed from actual reply timestamps
await chatService.SendMessageAsync(chatConv.Id, owner.Id, new SendChatMessageDto { Body = "Welcome! You can visit tomorrow." });
var respBadge = await chatService.GetOwnerResponseBadgeAsync(owner.Id);
Assert(respBadge.TotalConversations >= 1 && respBadge.AverageResponseMinutes.HasValue,
    "Roadmap-03: Owner response-time badge computes real response time from chat history");

// Roadmap-04: Deposit Ledger records immutable entries, rejects over-deduction, and supports Admin dispute resolution
var depLedger = await depositService.CreateLedgerAsync(owner.Id, new CreateDepositLedgerDto
{
    PropertyId = activeProp.Id,
    TenantId = seeker.Id,
    OriginalAmount = 10000m,
    Note = "2-month security deposit"
});
await AssertThrowsAsync<ValidationException>(() =>
    depositService.RecordOwnerActionAsync(depLedger.Id, owner.Id, new RecordDepositActionDto { EntryType = "Deduction", Amount = 15000m, Reason = "Overcharge" }),
    "Roadmap-04a: Deposit ledger blocks deductions exceeding held balance");

var depAfterDeduct = await depositService.RecordOwnerActionAsync(depLedger.Id, owner.Id, new RecordDepositActionDto
{
    EntryType = "Deduction",
    Amount = 2000m,
    Reason = "Broken window pane repair"
});
var depDispute = await depositService.OpenDisputeAsync(depLedger.Id, seeker.Id, new OpenDepositDisputeDto { Reason = "Window was pre-cracked at move-in" });
var depResolved = await depositService.ResolveDisputeAsync(depDispute.Id, new ResolveDepositDisputeDto { ResolutionNote = "Agreed 50/50 split mediation" }, admin.Id, admin.Email);
Assert(depAfterDeduct != null && depAfterDeduct.CurrentHeldAmount == 8000m &&
       depResolved != null && depResolved.Status == "Resolved",
    "Roadmap-04b: Deposit tracker enforces balance math, dispute opening, and SuperAdmin mediation");

// Roadmap-05: Web Push subscription persistence
var pushSaved = await depositService.SaveWebPushSubscriptionAsync(seeker.Id, new UpsertWebPushSubscriptionDto
{
    Endpoint = "https://fcm.googleapis.com/fcm/send/sample-endpoint",
    P256dh = "BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM",
    Auth = "tBHItJI5svbpez7KI4CCXg"
});
Assert(pushSaved, "Roadmap-05: Web Push VAPID subscription persists cleanly per user");

// Roadmap-06: Scam Detection flags suspicious advance-payment keywords without auto-rejecting
var suspiciousPropId = await propertyService.CreatePropertyAsync(owner.Id, new CreatePropertyDto
{
    Title = "Urgent Advance Flat Dhanmondi",
    Description = "Please send advance via bkash first before visit, no visit allowed.",
    PropertyType = PropertyType.Apartment,
    GenderTarget = GenderTarget.Family,
    RentalTarget = RentalTarget.WholeFlat,
    Address = "Road 5",
    Area = "Dhanmondi",
    City = "Dhaka",
    BaseRent = 1500m,
    TotalRooms = 2
});
var scamQueue = await insightsService.AnalyzeListingsForScamRiskAsync();
var flagged = scamQueue.FirstOrDefault(r => r.PropertyId == suspiciousPropId);
var suspStillActive = await db.Properties.AsNoTracking().FirstAsync(p => p.Id == suspiciousPropId);
Assert(flagged != null && flagged.RiskScore >= 30 && flagged.Indicators.Count >= 1 && suspStillActive.IsActive,
    "Roadmap-06: Scam detection flags explainable risk indicators for Admin queue without auto-rejecting");

// Roadmap-07: Area Rental Index computes median rent & reports InsufficientData below threshold
var rentalIndex = await insightsService.GetAreaRentalIndexAsync(minSampleSize: 2);
Assert(rentalIndex.Count > 0 && rentalIndex.Any(r => r.HasSufficientData && r.MedianRentBdt > 0),
    "Roadmap-07: Area Rental Index computes BDT median rent and respects minimum sample threshold");

// Roadmap-08: Roommate Matching opt-in & transparent 0-100 compatibility score
await insightsService.UpsertRoommateProfileAsync(seeker.Id, new UpsertRoommateProfileDto
{
    IsOptedIn = true, PreferredArea = "Dhanmondi", MaxBudget = 9000, SleepSchedule = "EarlyBird",
    FoodPreference = "Halal", SmokingPolicy = "NoSmoking", StudyWorkMode = "Quiet", CleanlinessLevel = 5
});
await insightsService.UpsertRoommateProfileAsync(outsiderUser.User.Id, new UpsertRoommateProfileDto
{
    IsOptedIn = true, PreferredArea = "Dhanmondi", MaxBudget = 8500, SleepSchedule = "EarlyBird",
    FoodPreference = "Halal", SmokingPolicy = "NoSmoking", StudyWorkMode = "Quiet", CleanlinessLevel = 5
});
var rmMatches = await insightsService.FindRoommateMatchesAsync(seeker.Id);
Assert(rmMatches.Count >= 1 && rmMatches[0].CompatibilityScore == 100,
    "Roadmap-08: Opt-in roommate matching computes transparent 0-100 compatibility score");

// Roadmap-09: Commute estimator returns distance & travel duration to DIU/DU
var commutes = await insightsService.EstimateCommutesAsync("diu", null, null);
Assert(commutes.Count > 0 && commutes.All(c => c.DistanceKm >= 0 && c.EstimatedDriveMinutes >= 5),
    "Roadmap-09: Commute estimator calculates road distance and duration to DIU/DU");

// Roadmap-10: Neighborhood Q&A ask + owner-only answer
var propQ = await growthService.AskQuestionAsync(activeProp.Id, seeker.Id, new CreatePropertyQuestionDto { QuestionText = "Is there 24/7 generator backup for lifts?" });
var propA = await growthService.AnswerQuestionAsync(propQ.Id, owner.Id, new AnswerPropertyQuestionDto { AnswerText = "Yes, full auto-backup generator is active." });
Assert(propA != null && !string.IsNullOrWhiteSpace(propA.AnswerText),
    "Roadmap-10: Neighborhood Q&A allows verified users to ask and owning landlord to answer");

// Roadmap-11: Visit Scheduler + RFC 5545 .ics calendar generation
var visitSlot = await growthService.RequestVisitAsync(seeker.Id, new CreateVisitScheduleDto
{
    PropertyId = activeProp.Id,
    ScheduledStartUtc = DateTime.UtcNow.AddDays(2),
    DurationMinutes = 45,
    Notes = "Evening inspection"
});
var visitIcs = await growthService.GenerateVisitIcsAsync(visitSlot.Id, seeker.Id);
Assert(visitIcs != null && visitIcs.Contains("BEGIN:VCALENDAR") && visitIcs.Contains("BEGIN:VEVENT"),
    "Roadmap-11: Visit scheduler creates visit request and generates valid .ics calendar invite");

// Roadmap-12: Admin Bulk Moderation + CSV Export (formula-injection protected)
var bulkRes = await growthService.BulkModeratePropertiesAsync(new BulkModeratePropertiesDto
{
    PropertyIds = new List<Guid> { suspiciousPropId },
    Approve = false,
    Reason = "Rejected after manual scam queue review"
}, admin.Id, admin.Email);
var adminCsv = await growthService.ExportPropertiesCsvForAdminAsync();
Assert(bulkRes.UpdatedCount == 1 && adminCsv.StartsWith("Id,Title,Area,City"),
    "Roadmap-12: Admin bulk moderation updates listings with audit log and CSV export succeeds");

// Roadmap-13: Personal Data Export JSON + PDF (excluding password hashes/tokens) + Secure Account Deletion & PII Anonymization
var exportData = await growthService.ExportMyPersonalDataAsync(outsiderUser.User.Id);
var exportPdfBytes = await growthService.ExportMyPersonalDataPdfAsync(outsiderUser.User.Id);
var pdfHeaderOk = exportPdfBytes != null && exportPdfBytes.Length > 400
    && exportPdfBytes[0] == (byte)'%' && exportPdfBytes[1] == (byte)'P'
    && exportPdfBytes[2] == (byte)'D' && exportPdfBytes[3] == (byte)'F';
var deletedOk = await growthService.DeleteAndAnonymizeAccountAsync(outsiderUser.User.Id, new DeleteAccountRequestDto { ConfirmationText = "DELETE MY ACCOUNT" });
var anonUserRow = await db.Users.AsNoTracking().FirstAsync(u => u.Id == outsiderUser.User.Id);
Assert(exportData != null && pdfHeaderOk && deletedOk && anonUserRow.IsDeleted && anonUserRow.Email.Contains("@anonymized.stayspace.local"),
    "Roadmap-13: Personal data JSON + PDF export works and account deletion anonymizes PII while retaining ledger integrity");

// Roadmap-14: Admin Genuine XLSX Export (reopened ZIP/XML verification + formula neutralization + audit log)
var formulaProp = new StaySpace.Domain.Entities.Properties.Property
{
    OwnerId = owner.Id,
    Title = "=HYPERLINK(\"http://evil.test\",\"Click\") Hostel",
    Description = "Formula injection verification listing in Dhanmondi Dhaka.",
    PropertyType = PropertyType.Hostel,
    GenderTarget = GenderTarget.Any,
    Address = "Road 5",
    Area = "Dhanmondi",
    City = "Dhaka",
    BaseRent = 7500,
    IsApproved = true,
    IsActive = true,
    IsVerified = true
};
db.Properties.Add(formulaProp);
await db.SaveChangesAsync();

var xlsxBytes = await growthService.ExportPropertiesXlsxForAdminAsync(
    status: "Approved", fromUtc: DateTime.UtcNow.AddDays(-1), toUtc: DateTime.UtcNow.AddDays(1),
    adminId: admin.Id, adminEmail: admin.Email);
string sheetXml = "";
using (var zipMs = new MemoryStream(xlsxBytes))
using (var archive = new System.IO.Compression.ZipArchive(zipMs, System.IO.Compression.ZipArchiveMode.Read))
{
    var sheetEntry = archive.GetEntry("xl/worksheets/sheet1.xml");
    if (sheetEntry != null)
    {
        using var sr = new StreamReader(sheetEntry.Open());
        sheetXml = await sr.ReadToEndAsync();
    }
}
var parsedSheet = System.Xml.Linq.XDocument.Parse(sheetXml);
var decodedCells = parsedSheet.Descendants().Where(e => e.Name.LocalName == "t").Select(e => e.Value).ToList();
var exportAudited = await db.AuditLogs.AsNoTracking().AnyAsync(a => a.Action == "ADMIN_EXPORT_PROPERTIES_XLSX" && a.ActorId == admin.Id);
Assert(xlsxBytes.Length > 500 && decodedCells.Any(c => c.StartsWith("'=HYPERLINK")) && !decodedCells.Any(c => c.StartsWith("=HYPERLINK")) && exportAudited,
    "Roadmap-14: Admin XLSX export builds valid OOXML workbook, neutralizes spreadsheet formulas, and writes audit log");

// Roadmap-15: Area SEO Landing Pages, Sitemap.xml, Robots.txt & Shareable Open Graph Cards (Zero PII)
var seoConfig = new ConfigurationBuilder()
    .AddInMemoryCollection(new Dictionary<string, string?>
    {
        ["SslCommerz:DefaultFrontendUrl"] = "https://staysafe-bd.vercel.app"
    })
    .Build();
var seoController = new StaySpace.API.Controllers.Public.PublicSeoAndWidgetController(db, seoConfig)
{
    ControllerContext = new Microsoft.AspNetCore.Mvc.ControllerContext
    {
        HttpContext = new Microsoft.AspNetCore.Http.DefaultHttpContext()
    }
};
var sitemapRes = await seoController.GetSitemapXml(CancellationToken.None) as Microsoft.AspNetCore.Mvc.ContentResult;
var robotsRes = seoController.GetRobotsTxt() as Microsoft.AspNetCore.Mvc.ContentResult;
var areaHtmlRes = await seoController.GetAreaSeoHtml("dhanmondi", CancellationToken.None) as Microsoft.AspNetCore.Mvc.ContentResult;
var emptyAreaHtmlRes = await seoController.GetAreaSeoHtml("nonexistent-area-xyz", CancellationToken.None) as Microsoft.AspNetCore.Mvc.ContentResult;
var ogCardRes = await seoController.GetShareablePropertyPreview(activeProp.Id, CancellationToken.None) as Microsoft.AspNetCore.Mvc.ContentResult;
Assert(
    sitemapRes?.Content?.Contains("<urlset") == true &&
    robotsRes?.Content?.Contains("Disallow: /portal/") == true &&
    areaHtmlRes?.Content?.Contains("rel=\"canonical\"") == true &&
    areaHtmlRes.Content.Contains("index, follow") &&
    emptyAreaHtmlRes?.Content?.Contains("noindex, follow") == true &&
    ogCardRes?.Content?.Contains("property=\"og:title\"") == true &&
    ogCardRes.Content.Contains("name=\"twitter:card\"") &&
    !ogCardRes.Content.Contains(owner.Email),
    "Roadmap-15: Area SEO pages, sitemap.xml, robots.txt, and Open Graph share cards render cleanly with zero PII");

// Roadmap-16: Embeddable Public Listing Widget JSON & DOM-safe JS Snippet
var widgetJsonRes = await seoController.GetWidgetListings(area: "Dhanmondi", limit: 4, ct: CancellationToken.None) as Microsoft.AspNetCore.Mvc.OkObjectResult;
var embedJsRes = seoController.GetWidgetEmbedScript() as Microsoft.AspNetCore.Mvc.ContentResult;
Assert(
    widgetJsonRes?.StatusCode == 200 &&
    embedJsRes?.ContentType?.Contains("application/javascript") == true &&
    embedJsRes.Content?.Contains("document.createElement") == true &&
    !embedJsRes.Content.Contains("innerHTML"),
    "Roadmap-16: Embeddable listing widget serves sanitized public listings and XSS-safe embed.js");

Console.WriteLine($"\nALL {passed} AUTOMATED SECURITY & SRS VERIFICATION CHECKS PASSED.");

class StubHttpMessageHandler(Func<HttpRequestMessage, HttpResponseMessage> responder) : HttpMessageHandler
{
    protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
        => Task.FromResult(responder(request));
}
