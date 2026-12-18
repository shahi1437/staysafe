using System.Text;
using System.Text.Json.Serialization;
using System.Text.Json.Serialization.Metadata;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Storage;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi.Models;
using StaySpace.API.Extensions;
using StaySpace.API.Hubs;
using StaySpace.API.Middlewares;
using StaySpace.API.Services;
using StaySpace.Application.Common.Interfaces;
using StaySpace.Application.Features.Admin.Services;
using StaySpace.Application.Features.Assistant.Services;
using StaySpace.Application.Features.Auth.Services;
using StaySpace.Application.Features.Billing.Services;
using StaySpace.Application.Features.Bookings.Services;
using StaySpace.Application.Features.Community.Services;
using StaySpace.Application.Features.Complaints.Services;
using StaySpace.Application.Features.Discovery.Services;
using StaySpace.Application.Features.Marketplace.Services;
using StaySpace.Application.Features.Messaging.Services;
using StaySpace.Application.Features.Properties.Services;
using StaySpace.Application.Features.Safety.Services;
using StaySpace.Application.Features.Search.Services;
using StaySpace.Application.Features.Verification.Services;
using StaySpace.Infrastructure.Persistence;
using StaySpace.Infrastructure.Persistence.Seeders;
using StaySpace.Infrastructure.Services;

AppContext.SetSwitch("Npgsql.EnableLegacyTimestampBehavior", true);

var builder = WebApplication.CreateBuilder(args);

// Error tracking stays off until a Sentry address is configured. Personal data is never attached.
var sentryDsn = builder.Configuration["Sentry:Dsn"];
if (!string.IsNullOrWhiteSpace(sentryDsn))
{
    builder.WebHost.UseSentry(options =>
    {
        options.Dsn = sentryDsn;
        options.SendDefaultPii = false;
    });
}

var signingSecret = builder.Configuration["Jwt:Key"] ?? Environment.GetEnvironmentVariable("JWT_KEY");
var privateFiles = new PrivateFiles(signingSecret ?? string.Empty);
builder.Services.AddSingleton(privateFiles);

// 1. Controllers & JSON Serialization (Enums as readable strings)
builder.Services.AddControllers()
    .AddJsonOptions(options =>
    {
        options.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter());
        options.JsonSerializerOptions.DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull;
        options.JsonSerializerOptions.PropertyNameCaseInsensitive = true;
        options.JsonSerializerOptions.TypeInfoResolver = new DefaultJsonTypeInfoResolver { Modifiers = { privateFiles.SignLinksInJson } };
    });

// 2. Database Context configuration (SQLite default fallback + PostgreSQL support)
var dbProvider = builder.Configuration["DatabaseProvider"] ?? "Sqlite";
builder.Services.AddSingleton<NotificationQueue>();
builder.Services.AddScoped<NotificationInterceptor>();
builder.Services.AddDbContext<StaySpaceDbContext>((services, options) =>
{
    options.AddInterceptors(services.GetRequiredService<NotificationInterceptor>());
    if (dbProvider.Equals("PostgreSql", StringComparison.OrdinalIgnoreCase))
    {
        var pgConn = builder.Configuration.GetConnectionString("PostgreSqlConnection");
        options.UseNpgsql(pgConn);
    }
    else
    {
        var sqliteConn = builder.Configuration.GetConnectionString("SqliteConnection") ?? "Data Source=stayspace.db";
        options.UseSqlite(sqliteConn);
    }
});

// 3. Dependency Injection: Application & Infrastructure Services
builder.Services.AddScoped<TokenService>();
builder.Services.AddSingleton<IEmailDeliveryService, BrevoEmailDeliveryService>();
builder.Services.AddScoped<IAuthService, AuthService>();
builder.Services.AddScoped<AdminLoginChange>();
builder.Services.AddScoped<AdminTeamService>();
builder.Services.AddScoped<SignInLog>();
builder.Services.AddScoped<DemoAccountService>();
builder.Services.AddScoped<ManualPaymentService>();
builder.Services.AddScoped<ListingTrustService>();
builder.Services.AddScoped<MessService>();
builder.Services.AddScoped<HomeMarketService>();
builder.Services.AddScoped<HomeLifeService>();
builder.Services.AddScoped<SharedLivingService>();
builder.Services.AddScoped<HomeRecordService>();
builder.Services.AddScoped<ISearchEngineService, PropertySearchEngineService>();
builder.Services.AddScoped<IPropertyService, PropertyService>();
builder.Services.AddScoped<IBookingService, BookingService>();
builder.Services.AddScoped<IVacateNoticeService, VacateNoticeService>();
builder.Services.AddScoped<IBillingService, BillingService>();
builder.Services.AddScoped<ISafetyService, SafetyService>();
builder.Services.AddScoped<IChatService, ChatService>();
builder.Services.AddScoped<IDepositService, DepositService>();
builder.Services.AddHostedService<RentAlertHostedService>();
builder.Services.AddScoped<IPaymentGatewayService, PaymentGatewayService>();
builder.Services.AddScoped<IAdvertisementService, AdvertisementService>();
builder.Services.AddScoped<IComplaintService, ComplaintService>();
builder.Services.AddScoped<IAdminService, AdminService>();
builder.Services.AddScoped<ITenantComplianceService, TenantComplianceService>();
builder.Services.AddScoped<IOwnerVerificationService, OwnerVerificationService>();
builder.Services.AddScoped<IPolicePortalService, PolicePortalService>();
builder.Services.AddScoped<IEngagementService, EngagementService>();
builder.Services.AddScoped<IAiAssistantService, AiAssistantService>();
builder.Services.AddScoped<IRoommateService, RoommateService>();
builder.Services.AddScoped<INeighborhoodService, NeighborhoodService>();
builder.Services.AddScoped<IVisitService, VisitService>();
builder.Services.AddScoped<IRentInsightService, RentInsightService>();
builder.Services.AddScoped<IScamDetectionService, ScamDetectionService>();
builder.Services.AddScoped<ICommuteService, CommuteService>();
builder.Services.AddScoped<IPrivacyService, PrivacyService>();
builder.Services.AddScoped<IPushNotificationService, PushNotificationService>();
builder.Services.AddHostedService<SafetyWatchHostedService>();
builder.Services.AddHostedService<NotificationDispatcher>();
builder.Services.AddSignalR();

// The free map services allow only light use, so each visitor gets a fair share.
builder.Services.AddRateLimiter(options =>
{
    static string Visitor(HttpContext http) =>
        http.Request.Headers["X-Forwarded-For"].FirstOrDefault()?.Split(',')[0].Trim()
        ?? http.Connection.RemoteIpAddress?.ToString() ?? "unknown";
    static RateLimitPartition<string> PerMinute(HttpContext http, int limit) =>
        RateLimitPartition.GetFixedWindowLimiter(Visitor(http), _ => new FixedWindowRateLimiterOptions { PermitLimit = limit, Window = TimeSpan.FromMinutes(1) });

    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    options.AddPolicy("maps", http => PerMinute(http, 20));
    options.AddPolicy("photos", http => PerMinute(http, 300));
    options.AddPolicy("demo", http => PerMinute(http, 20));
    options.AddPolicy("auth", http => PerMinute(http, 20));
    options.AddPolicy("ai", http => PerMinute(http, 15));
});

// 4. Authentication & JWT Bearer configuration
var jwtKey = signingSecret;
if (string.IsNullOrWhiteSpace(jwtKey) || jwtKey.Length < 32)
{
    throw new InvalidOperationException("Jwt:Key configuration is missing or shorter than 32 characters.");
}
var jwtIssuer = builder.Configuration["Jwt:Issuer"] ?? "StaySpace.API";
var jwtAudience = builder.Configuration["Jwt:Audience"] ?? "StaySpace.Client";

builder.Services.AddMemoryCache();
builder.Services.AddAuthentication(options =>
{
    options.DefaultAuthenticateScheme = JwtBearerDefaults.AuthenticationScheme;
    options.DefaultChallengeScheme = JwtBearerDefaults.AuthenticationScheme;
})
.AddJwtBearer(options =>
{
    options.RequireHttpsMetadata = false;
    options.SaveToken = true;
    options.TokenValidationParameters = new TokenValidationParameters
    {
        ValidateIssuerSigningKey = true,
        IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtKey)),
        ValidateIssuer = true,
        ValidIssuer = jwtIssuer,
        ValidateAudience = true,
        ValidAudience = jwtAudience,
        NameClaimType = System.Security.Claims.ClaimTypes.NameIdentifier,
        RoleClaimType = System.Security.Claims.ClaimTypes.Role,
        ClockSkew = TimeSpan.Zero
    };
    options.Events = new JwtBearerEvents
    {
        // Browsers cannot set headers on a live connection, so SignalR passes the token in the address.
        OnMessageReceived = context =>
        {
            if (context.HttpContext.Request.Path.StartsWithSegments("/api/v1/live"))
                context.Token = context.Request.Query["access_token"].FirstOrDefault() ?? context.Token;
            return Task.CompletedTask;
        },
        // A token lives for days. Without this check a deactivated or deleted account could keep using it.
        OnTokenValidated = async context =>
        {
            var services = context.HttpContext.RequestServices;
            var id = context.Principal?.GetUserIdOrNull();
            var account = id == null ? null : await services.GetRequiredService<IMemoryCache>().GetOrCreateAsync($"account:{id}", async entry =>
            {
                entry.AbsoluteExpirationRelativeToNow = TimeSpan.FromSeconds(30);
                var found = await services.GetRequiredService<StaySpaceDbContext>().Users.AsNoTracking()
                    .Where(u => u.Id == id && u.IsActive && !u.IsDeleted)
                    .Select(u => new { u.Role, u.TokenVersion })
                    .FirstOrDefaultAsync();
                return found == null ? null : $"{found.Role}|{found.TokenVersion}";
            });
            var isStaffToken = context.Principal!.IsInRole("SuperAdmin") || context.Principal.IsInRole("Police");
            // Tokens from before this check carry no version and count as version 0.
            var version = context.Principal.FindFirst(TokenService.VersionClaim)?.Value ?? "0";
            var parts = account?.Split('|');
            if (parts == null || parts[1] != version || (isStaffToken && !context.Principal.IsInRole(parts[0])))
                context.Fail("This account is no longer active.");
        }
    };
});

builder.Services.AddAuthorization();

// 5. Cross-Origin Resource Sharing (CORS) restricted to approved frontend origins
var allowedOrigins = builder.Configuration.GetSection("CorsOrigins").Get<string[]>()
    ?? new[]
    {
        "http://localhost:5173",
        "http://localhost:5174",
        "https://staysafe-bd.vercel.app",
        "https://staysafe-4ux1.vercel.app"
    };

builder.Services.AddCors(options =>
{
    options.AddPolicy("StaySpaceCorsPolicy", policy =>
    {
        policy.WithOrigins(allowedOrigins)
              .AllowAnyHeader()
              .AllowAnyMethod()
              .AllowCredentials();
    });
});

// 6. Swagger / OpenAPI documentation with Bearer Auth UI
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(c =>
{
    c.SwaggerDoc("v1", new OpenApiInfo
    {
        Title = "StaySpace API",
        Version = "v1",
        Description = "Production-grade RESTful API for StaySpace: SaaS Family Apartment, Single Room, Sublet, Hostel & Mess Booking Platform.",
        Contact = new OpenApiContact
        {
            Name = "Shahidur Rahman Shahi",
            Email = "shahi@diu.edu.bd"
        }
    });

    c.EnableAnnotations();

    c.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
    {
        Name = "Authorization",
        Type = SecuritySchemeType.Http,
        Scheme = "Bearer",
        BearerFormat = "JWT",
        In = ParameterLocation.Header,
        Description = "Enter JWT token in the format: Bearer {your_token}"
    });

    c.AddSecurityRequirement(new OpenApiSecurityRequirement
    {
        {
            new OpenApiSecurityScheme
            {
                Reference = new OpenApiReference
                {
                    Type = ReferenceType.SecurityScheme,
                    Id = "Bearer"
                }
            },
            Array.Empty<string>()
        }
    });
});

var app = builder.Build();

// 7. HTTP Pipeline Middlewares
app.UseMiddleware<GlobalExceptionMiddleware>();

var webRootPath = string.IsNullOrWhiteSpace(app.Environment.WebRootPath)
    ? Path.Combine(app.Environment.ContentRootPath, "wwwroot")
    : app.Environment.WebRootPath;
Directory.CreateDirectory(Path.Combine(webRootPath, "uploads", "properties"));
Directory.CreateDirectory(Path.Combine(webRootPath, "uploads", "kyc"));
app.UseStaticFiles(new StaticFileOptions
{
    FileProvider = new PublicFileProvider(webRootPath)
});

// The API map helps developers, and attackers. On the live site it is off unless Swagger:Enabled is "true".
var showSwagger = app.Environment.IsDevelopment() || builder.Configuration.GetValue<bool>("Swagger:Enabled");
if (showSwagger)
{
    app.UseSwagger();
    app.UseSwaggerUI(c =>
    {
        c.SwaggerEndpoint("/swagger/v1/swagger.json", "StaySpace API v1");
        c.RoutePrefix = "swagger";
        c.DocumentTitle = "StaySpace API Documentation";
    });
}

app.UseCors("StaySpaceCorsPolicy");

app.UseAuthentication();
app.UseAuthorization();
app.UseRateLimiter();

app.MapGet("/uploads/{folder:regex(^(documents|kyc)$)}/{name}", (string folder, string name, string? exp, string? sig, HttpContext http) =>
{
    var path = PrivateFiles.GetPath($"/uploads/{folder}/{name}");
    if (path == null || !privateFiles.IsValid(path, exp, sig)) return Results.NotFound();

    var file = Path.Combine(webRootPath, "uploads", folder, Path.GetFileName(path));
    if (!File.Exists(file)) return Results.NotFound();

    http.Response.Headers.CacheControl = "private, no-store";
    http.Response.Headers["Referrer-Policy"] = "no-referrer";
    http.Response.Headers["X-Content-Type-Options"] = "nosniff";
    var kind = Path.GetExtension(file).ToLowerInvariant() switch { ".png" => "image/png", ".webp" => "image/webp", ".webm" => "audio/webm", ".ogg" => "audio/ogg", ".m4a" => "audio/mp4", _ => "image/jpeg" };
    return Results.File(file, kind);
}).ExcludeFromDescription();

app.MapControllers();
// Short polls, because the Vercel proxy in front of the live site closes long requests.
app.MapHub<LiveHub>("/api/v1/live", options => options.LongPolling.PollTimeout = TimeSpan.FromSeconds(25));
app.MapGet("/api/v1/health", async (StaySpaceDbContext db, CancellationToken ct) =>
    await db.Database.CanConnectAsync(ct)
        ? Results.Ok(new { status = "ok" })
        : Results.Json(new { status = "database unavailable" }, statusCode: StatusCodes.Status503ServiceUnavailable));
app.MapGet("/", () => Results.Redirect(showSwagger ? "/swagger" : "/api/v1/health"));

// 8. Auto-migrate schema & seed demo data on initial run
using (var scope = app.Services.CreateScope())
{
    var logger = scope.ServiceProvider.GetRequiredService<ILogger<Program>>();
    try
    {
        var db = scope.ServiceProvider.GetRequiredService<StaySpaceDbContext>();
        logger.LogInformation("Ensuring database schema exists...");
        try
        {
            var dbCreator = db.Database.GetService<IRelationalDatabaseCreator>();
            if (!await dbCreator.ExistsAsync())
            {
                await dbCreator.CreateAsync();
            }
            await dbCreator.CreateTablesAsync();
            logger.LogInformation("Database tables created successfully.");
        }
        catch (Exception ex) when (ex.Message.Contains("already exists", StringComparison.OrdinalIgnoreCase))
        {
            logger.LogInformation("Database tables already exist; checking incremental schema updates.");
        }

        logger.LogInformation("Running schema updates and initial seed data...");
        // Sample people, homes and passwords belong on a developer's computer, never on the live site.
        var sampleData = app.Environment.IsDevelopment() || builder.Configuration.GetValue<bool>("Seed:SampleData");
        await DatabaseSeeder.SeedAsync(db, sampleData);
        await DatabaseSeeder.SecureStaffAccountsAsync(db, builder.Configuration["Seed:AdminEmail"], builder.Configuration["Seed:AdminPassword"], sampleData, logger);
        logger.LogInformation("Database seeded successfully.");
    }
    catch (Exception ex)
    {
        logger.LogCritical(ex, "Fatal database initialization error: {Message}", ex.Message);
        throw;
    }
}

app.Run();
