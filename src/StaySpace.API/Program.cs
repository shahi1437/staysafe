using System.Net;
using System.Text;
using System.Text.Json.Serialization;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Storage;
using Microsoft.Extensions.FileProviders;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi.Models;
using Npgsql;
using StaySpace.API.Hubs;
using StaySpace.API.Middlewares;
using StaySpace.API.Services;
using StaySpace.Application.Features.Admin.Services;
using StaySpace.Application.Features.Assistant.Services;
using StaySpace.Application.Features.Auth.Services;
using StaySpace.Application.Features.Billing.Services;
using StaySpace.Application.Features.Bookings.Services;
using StaySpace.Application.Features.Complaints.Services;
using StaySpace.Application.Features.Discovery.Services;
using StaySpace.Application.Features.Marketplace.Services;
using StaySpace.Application.Features.Properties.Services;
using StaySpace.Application.Features.Roadmap.Services;
using StaySpace.Application.Features.Safety.Services;
using StaySpace.Application.Features.Search.Services;
using StaySpace.Application.Features.Trust.Services;
using StaySpace.Application.Features.Verification.Services;
using StaySpace.Infrastructure.Persistence;
using StaySpace.Infrastructure.Persistence.Seeders;
using StaySpace.Infrastructure.Services;

AppContext.SetSwitch("Npgsql.EnableLegacyTimestampBehavior", true);

static string? FirstNonEmpty(params string?[] values)
{
    foreach (var value in values)
    {
        if (!string.IsNullOrWhiteSpace(value))
            return value.Trim();
    }
    return null;
}

var builder = WebApplication.CreateBuilder(args);

// 1. Controllers & JSON Serialization (Enums as readable strings)
builder.Services.AddControllers()
    .AddJsonOptions(options =>
    {
        options.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter());
        options.JsonSerializerOptions.DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull;
        options.JsonSerializerOptions.PropertyNameCaseInsensitive = true;
    });

// 2. Reverse-proxy forwarded headers (trust only loopback by default + explicitly configured verified proxies/networks)
builder.Services.Configure<ForwardedHeadersOptions>(options =>
{
    options.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
    options.ForwardLimit = 1;

    var configuredProxies = builder.Configuration.GetSection("ForwardedHeaders:KnownProxies").Get<string[]>() ?? Array.Empty<string>();
    foreach (var proxyIp in configuredProxies)
    {
        if (IPAddress.TryParse(proxyIp?.Trim(), out var ip))
        {
            options.KnownProxies.Add(ip);
        }
    }

    var configuredNetworks = builder.Configuration.GetSection("ForwardedHeaders:KnownNetworks").Get<string[]>() ?? Array.Empty<string>();
    foreach (var cidr in configuredNetworks)
    {
        if (string.IsNullOrWhiteSpace(cidr)) continue;
        var parts = cidr.Trim().Split('/', 2);
        if (parts.Length == 2 &&
            IPAddress.TryParse(parts[0], out var prefix) &&
            int.TryParse(parts[1], out var prefixLen) &&
            prefixLen >= 0)
        {
            options.KnownNetworks.Add(new Microsoft.AspNetCore.HttpOverrides.IPNetwork(prefix, prefixLen));
        }
    }
});

// 3. Database Context configuration (PostgreSQL mandatory in Production; SQLite allowed only in Development/Testing)
var isDevOrTestEnv = builder.Environment.IsDevelopment() || builder.Environment.IsEnvironment("Testing");
var configuredProvider = FirstNonEmpty(builder.Configuration["DatabaseProvider"]);

string dbProvider;
if (!isDevOrTestEnv)
{
    if (!string.Equals(configuredProvider, "PostgreSql", StringComparison.OrdinalIgnoreCase))
    {
        throw new InvalidOperationException(
            $"Production/non-development environments require DatabaseProvider='PostgreSql' (configured: '{configuredProvider ?? "<missing>"}'). Silent fallback to SQLite is prohibited.");
    }
    dbProvider = "PostgreSql";
}
else
{
    dbProvider = configuredProvider ?? "Sqlite";
}

string? validatedPgConn = null;
if (dbProvider.Equals("PostgreSql", StringComparison.OrdinalIgnoreCase))
{
    validatedPgConn = FirstNonEmpty(builder.Configuration.GetConnectionString("PostgreSqlConnection"));
    if (string.IsNullOrWhiteSpace(validatedPgConn))
    {
        throw new InvalidOperationException(
            "ConnectionStrings:PostgreSqlConnection is missing. Configure it via User Secrets (local) or ConnectionStrings__PostgreSqlConnection (hosting environment).");
    }

    try
    {
        var npgBuilder = new NpgsqlConnectionStringBuilder(validatedPgConn);
        if (string.IsNullOrWhiteSpace(npgBuilder.Host) ||
            string.IsNullOrWhiteSpace(npgBuilder.Database) ||
            string.IsNullOrWhiteSpace(npgBuilder.Username) ||
            string.IsNullOrWhiteSpace(npgBuilder.Password))
        {
            throw new InvalidOperationException(
                "ConnectionStrings:PostgreSqlConnection is incomplete (Host, Database, Username, and Password are all required).");
        }
    }
    catch (ArgumentException ex)
    {
        throw new InvalidOperationException("ConnectionStrings:PostgreSqlConnection format is invalid.", ex);
    }
}

builder.Services.AddDbContext<StaySpaceDbContext>(options =>
{
    if (dbProvider.Equals("PostgreSql", StringComparison.OrdinalIgnoreCase))
    {
        options.UseNpgsql(validatedPgConn!);
    }
    else
    {
        var sqliteConn = FirstNonEmpty(
            builder.Configuration.GetConnectionString("SqliteConnection"),
            "Data Source=stayspace.db")!;
        options.UseSqlite(sqliteConn);
    }
});

// 4. Dependency Injection: Application & Infrastructure Services
builder.Services.AddScoped<TokenService>();
builder.Services.AddScoped<IAuthService, AuthService>();
builder.Services.AddScoped<ISearchEngineService, PropertySearchEngineService>();
builder.Services.AddScoped<IPropertyService, PropertyService>();
builder.Services.AddScoped<IBookingService, BookingService>();
builder.Services.AddScoped<IVacateNoticeService, VacateNoticeService>();
builder.Services.AddScoped<IBillingService, BillingService>();
builder.Services.AddHostedService<RentAlertHostedService>();
builder.Services.AddScoped<ISafetyService, SafetyService>();
builder.Services.AddScoped<IDigitalAgreementService, DigitalAgreementService>();
builder.Services.AddScoped<IPropertyPoliceVerificationService, PropertyPoliceVerificationService>();
builder.Services.AddScoped<IChatService, ChatService>();
builder.Services.AddScoped<IDepositDisputeService, DepositDisputeService>();
builder.Services.AddScoped<IRoadmapInsightsService, RoadmapInsightsService>();
builder.Services.AddScoped<IGrowthAndPrivacyService, GrowthAndPrivacyService>();
builder.Services.AddSignalR();
builder.Services.AddHostedService<SafetyCheckInMonitorHostedService>();

// Rate limiting for sensitive public/emergency safety endpoints
builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    options.AddPolicy("SafetyPublicShare", httpContext =>
        RateLimitPartition.GetFixedWindowLimiter(
            partitionKey: httpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown",
            factory: _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = 30,
                Window = TimeSpan.FromMinutes(1),
                QueueLimit = 0
            }));
    options.AddPolicy("SafetySos", httpContext =>
        RateLimitPartition.GetFixedWindowLimiter(
            partitionKey: httpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown",
            factory: _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = 10,
                Window = TimeSpan.FromMinutes(1),
                QueueLimit = 0
            }));
    options.AddPolicy("AgreementVerify", httpContext =>
        RateLimitPartition.GetFixedWindowLimiter(
            partitionKey: httpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown",
            factory: _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = 30,
                Window = TimeSpan.FromMinutes(1),
                QueueLimit = 0
            }));
    options.AddPolicy("AgreementOtp", httpContext =>
        RateLimitPartition.GetFixedWindowLimiter(
            partitionKey: httpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown",
            factory: _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = 10,
                Window = TimeSpan.FromMinutes(1),
                QueueLimit = 0
            }));
    options.AddPolicy("PublicWidget", httpContext =>
        RateLimitPartition.GetFixedWindowLimiter(
            partitionKey: httpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown",
            factory: _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = 60,
                Window = TimeSpan.FromMinutes(1),
                QueueLimit = 0
            }));
});
builder.Services.AddScoped<IPaymentGatewayService, PaymentGatewayService>();
builder.Services.AddScoped<IAdvertisementService, AdvertisementService>();
builder.Services.AddScoped<IComplaintService, ComplaintService>();
builder.Services.AddScoped<IAdminService, AdminService>();
builder.Services.AddScoped<ITenantComplianceService, TenantComplianceService>();
builder.Services.AddScoped<IDocumentAccessService, DocumentAccessService>();
builder.Services.AddScoped<IPolicePortalService, PolicePortalService>();
builder.Services.AddScoped<IEngagementService, EngagementService>();
builder.Services.AddScoped<IAiAssistantService, AiAssistantService>();

// 5. Authentication & JWT Bearer configuration
var jwtKey = FirstNonEmpty(builder.Configuration["Jwt:Key"], Environment.GetEnvironmentVariable("JWT_KEY"));
if (string.IsNullOrWhiteSpace(jwtKey) || jwtKey.Length < 32)
{
    throw new InvalidOperationException("Jwt:Key configuration is missing or shorter than 32 characters.");
}
var jwtIssuer = FirstNonEmpty(builder.Configuration["Jwt:Issuer"], "StaySpace.API")!;
var jwtAudience = FirstNonEmpty(builder.Configuration["Jwt:Audience"], "StaySpace.Client")!;

builder.Services.AddAuthentication(options =>
{
    options.DefaultAuthenticateScheme = JwtBearerDefaults.AuthenticationScheme;
    options.DefaultChallengeScheme = JwtBearerDefaults.AuthenticationScheme;
})
.AddJwtBearer(options =>
{
    options.RequireHttpsMetadata = !builder.Environment.IsDevelopment();
    options.SaveToken = false;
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
        OnMessageReceived = context =>
        {
            var accessToken = context.Request.Query["access_token"];
            var path = context.HttpContext.Request.Path;
            if (!string.IsNullOrEmpty(accessToken) && path.StartsWithSegments("/hubs/chat"))
            {
                context.Token = accessToken;
            }
            return Task.CompletedTask;
        }
    };
});

builder.Services.AddAuthorization();

// 6. Cross-Origin Resource Sharing (CORS) restricted to approved frontend origins
var configuredOrigins = builder.Configuration.GetSection("CorsOrigins").Get<string[]>() ?? Array.Empty<string>();
var allowedOrigins = configuredOrigins
    .Where(o => !string.IsNullOrWhiteSpace(o) && o.Trim() != "*")
    .Select(o => o.Trim().TrimEnd('/'))
    .Where(o => builder.Environment.IsDevelopment() || o.StartsWith("https://", StringComparison.OrdinalIgnoreCase))
    .Distinct(StringComparer.OrdinalIgnoreCase)
    .ToArray();

if (allowedOrigins.Length == 0)
{
    allowedOrigins = builder.Environment.IsDevelopment()
        ? new[]
        {
            "http://localhost:5173",
            "http://localhost:5174",
            "https://staysafe-bd.vercel.app",
            "https://staysafe-4ux1.vercel.app"
        }
        : new[]
        {
            "https://staysafe-bd.vercel.app",
            "https://staysafe-4ux1.vercel.app"
        };
}

builder.Services.AddCors(options =>
{
    options.AddPolicy("StaySpaceCorsPolicy", policy =>
    {
        policy.WithOrigins(allowedOrigins)
              .AllowAnyHeader()
              .AllowAnyMethod()
              .AllowCredentials();
    });
    options.AddPolicy("PublicWidgetCors", policy =>
    {
        policy.AllowAnyOrigin()
              .WithMethods("GET")
              .AllowAnyHeader();
    });
});

// 7. Swagger / OpenAPI documentation (enabled in Development or when Swagger:Enabled is explicitly true)
var swaggerEnabled = builder.Environment.IsDevelopment() ||
                     string.Equals(builder.Configuration["Swagger:Enabled"], "true", StringComparison.OrdinalIgnoreCase);

if (swaggerEnabled)
{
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
}

var app = builder.Build();

// 8. HTTP Pipeline Middlewares
app.UseForwardedHeaders();
app.UseMiddleware<GlobalExceptionMiddleware>();

if (!app.Environment.IsDevelopment())
{
    app.UseHsts();
    if (string.Equals(app.Configuration["Https:ForceRedirect"], "true", StringComparison.OrdinalIgnoreCase))
    {
        app.UseHttpsRedirection();
    }
}

// Public static files: ONLY serve public property photographs.
// Private KYC/NID documents live under App_Data/private-uploads and are NEVER served statically.
var webRootPath = string.IsNullOrWhiteSpace(app.Environment.WebRootPath)
    ? Path.Combine(app.Environment.ContentRootPath, "wwwroot")
    : app.Environment.WebRootPath;
var publicPropertiesPath = Path.Combine(webRootPath, "uploads", "properties");
Directory.CreateDirectory(publicPropertiesPath);
Directory.CreateDirectory(Path.Combine(app.Environment.ContentRootPath, "App_Data", "private-uploads", "documents"));
Directory.CreateDirectory(Path.Combine(app.Environment.ContentRootPath, "App_Data", "private-uploads", "kyc"));

app.UseStaticFiles(new StaticFileOptions
{
    FileProvider = new PhysicalFileProvider(publicPropertiesPath),
    RequestPath = "/uploads/properties",
    OnPrepareResponse = ctx =>
    {
        ctx.Context.Response.Headers.CacheControl = "public, max-age=86400";
    }
});

if (swaggerEnabled)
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

app.UseRateLimiter();
app.UseAuthentication();
app.UseAuthorization();

app.MapControllers();
app.MapHub<ChatHub>("/hubs/chat");
app.MapGet("/", () => swaggerEnabled
    ? Results.Redirect("/swagger")
    : Results.Ok(new { status = "ok", service = "StaySpace API" }));

// 9. Controlled database initialization (strictly prohibited outside Development/Testing even if config flags are true)
var requestedAutoSchema = string.Equals(app.Configuration["Database:AutoApplySchemaUpdates"], "true", StringComparison.OrdinalIgnoreCase);
var requestedDemoSeed = string.Equals(app.Configuration["Database:SeedDemoData"], "true", StringComparison.OrdinalIgnoreCase);
var isDevOrTestRuntime = app.Environment.IsDevelopment() || app.Environment.IsEnvironment("Testing");

if (!isDevOrTestRuntime)
{
    if (requestedAutoSchema || requestedDemoSeed)
    {
        var startupLogger = app.Services.GetRequiredService<ILogger<Program>>();
        startupLogger.LogWarning(
            "Ignoring Database:AutoApplySchemaUpdates/SeedDemoData in environment '{Env}'. Automatic DDL and demo seeding are strictly prohibited outside Development/Testing.",
            app.Environment.EnvironmentName);
    }
}
else if (requestedAutoSchema || requestedDemoSeed)
{
    using var scope = app.Services.CreateScope();
    var logger = scope.ServiceProvider.GetRequiredService<ILogger<Program>>();
    try
    {
        var db = scope.ServiceProvider.GetRequiredService<StaySpaceDbContext>();
        if (requestedAutoSchema)
        {
            logger.LogInformation("Applying Development/Testing non-destructive schema setup...");
            try
            {
                var dbCreator = db.Database.GetService<IRelationalDatabaseCreator>();
                if (!await dbCreator.ExistsAsync())
                {
                    await dbCreator.CreateAsync();
                }
                await dbCreator.CreateTablesAsync();
            }
            catch (Exception ex) when (ex.Message.Contains("already exists", StringComparison.OrdinalIgnoreCase))
            {
                logger.LogInformation("Base tables already exist; applying incremental non-destructive updates.");
            }

            await DatabaseSeeder.EnsureSchemaAsync(db);
            await DatabaseSeeder.SeedReferenceDataAsync(db);
        }

        if (requestedDemoSeed)
        {
            logger.LogInformation("Seeding isolated Development/Testing demo data...");
            await DatabaseSeeder.SeedDevelopmentDemoDataAsync(db);
        }
    }
    catch (Exception ex)
    {
        logger.LogCritical(ex, "Fatal database initialization error: {Message}", ex.Message);
        throw;
    }
}

app.Run();
