using System.Text;
using System.Text.Json.Serialization;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Storage;
using Microsoft.Extensions.FileProviders;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi.Models;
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
using StaySpace.Application.Features.Search.Services;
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

// 2. Reverse-proxy forwarded headers (IIS / MonsterASP / Vercel)
builder.Services.Configure<ForwardedHeadersOptions>(options =>
{
    options.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
    options.KnownNetworks.Clear();
    options.KnownProxies.Clear();
});

// 3. Database Context configuration (SQLite default fallback + PostgreSQL support)
var dbProvider = FirstNonEmpty(builder.Configuration["DatabaseProvider"], "Sqlite")!;
builder.Services.AddDbContext<StaySpaceDbContext>(options =>
{
    if (dbProvider.Equals("PostgreSql", StringComparison.OrdinalIgnoreCase))
    {
        var pgConn = FirstNonEmpty(
            builder.Configuration.GetConnectionString("PostgreSqlConnection"),
            Environment.GetEnvironmentVariable("POSTGRESQL_CONNECTION"));
        if (string.IsNullOrWhiteSpace(pgConn))
        {
            throw new InvalidOperationException("ConnectionStrings:PostgreSqlConnection is not configured.");
        }
        options.UseNpgsql(pgConn);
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

app.UseAuthentication();
app.UseAuthorization();

app.MapControllers();
app.MapGet("/", () => swaggerEnabled
    ? Results.Redirect("/swagger")
    : Results.Ok(new { status = "ok", service = "StaySpace API" }));

// 9. Controlled database initialization (never auto-create tables or seed demo credentials in Production)
var autoApplySchema = string.Equals(app.Configuration["Database:AutoApplySchemaUpdates"], "true", StringComparison.OrdinalIgnoreCase);
var seedDemoData = (app.Environment.IsDevelopment() || app.Environment.IsEnvironment("Testing")) &&
                   string.Equals(app.Configuration["Database:SeedDemoData"], "true", StringComparison.OrdinalIgnoreCase);

if (autoApplySchema || seedDemoData)
{
    using var scope = app.Services.CreateScope();
    var logger = scope.ServiceProvider.GetRequiredService<ILogger<Program>>();
    try
    {
        var db = scope.ServiceProvider.GetRequiredService<StaySpaceDbContext>();
        if (autoApplySchema)
        {
            logger.LogInformation("Applying controlled non-destructive schema setup...");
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

        if (seedDemoData)
        {
            logger.LogInformation("Seeding isolated Development/Test demo data...");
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
