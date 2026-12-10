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

Console.WriteLine($"\nALL {passed} AUTOMATED SECURITY & SRS VERIFICATION CHECKS PASSED.");

class StubHttpMessageHandler(Func<HttpRequestMessage, HttpResponseMessage> responder) : HttpMessageHandler
{
    protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
        => Task.FromResult(responder(request));
}
