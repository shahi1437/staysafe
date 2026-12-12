using System.Text;
using System.Text.Json.Serialization;
using Microsoft.Extensions.FileProviders;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Storage;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi.Models;
using StaySpace.API.Extensions;
using StaySpace.API.Middlewares;
using StaySpace.API.Services;
using StaySpace.Application.Common.Interfaces;
using StaySpace.Application.Features.Admin.Services;
using StaySpace.Application.Features.Assistant.Services;
using StaySpace.Application.Features.Auth.Services;
using StaySpace.Application.Features.Billing.Services;
using StaySpace.Application.Features.Bookings.Services;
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

// 1. Controllers & JSON Serialization (Enums as readable strings)
builder.Services.AddControllers()
    .AddJsonOptions(options =>
    {
        options.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter());
        options.JsonSerializerOptions.DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull;
        options.JsonSerializerOptions.PropertyNameCaseInsensitive = true;
    });

// 2. Database Context configuration (SQLite default fallback + PostgreSQL support)
var dbProvider = builder.Configuration["DatabaseProvider"] ?? "Sqlite";
builder.Services.AddDbContext<StaySpaceDbContext>(options =>
{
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
builder.Services.AddScoped<IPolicePortalService, PolicePortalService>();
builder.Services.AddScoped<IEngagementService, EngagementService>();
builder.Services.AddScoped<IAiAssistantService, AiAssistantService>();

// 4. Authentication & JWT Bearer configuration
var jwtKey = builder.Configuration["Jwt:Key"] ?? Environment.GetEnvironmentVariable("JWT_KEY");
if (string.IsNullOrWhiteSpace(jwtKey) || jwtKey.Length < 32)
{
    throw new InvalidOperationException("Jwt:Key configuration is missing or shorter than 32 characters.");
}
var jwtIssuer = builder.Configuration["Jwt:Issuer"] ?? "StaySpace.API";
var jwtAudience = builder.Configuration["Jwt:Audience"] ?? "StaySpace.Client";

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
    FileProvider = new PhysicalFileProvider(webRootPath)
});

app.UseSwagger();
app.UseSwaggerUI(c =>
{
    c.SwaggerEndpoint("/swagger/v1/swagger.json", "StaySpace API v1");
    c.RoutePrefix = "swagger";
    c.DocumentTitle = "StaySpace API Documentation";
});

app.UseCors("StaySpaceCorsPolicy");

app.UseAuthentication();
app.UseAuthorization();

app.MapControllers();
app.MapGet("/", () => Results.Redirect("/swagger"));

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
        await DatabaseSeeder.SeedAsync(db);
        logger.LogInformation("Database seeded successfully.");
    }
    catch (Exception ex)
    {
        logger.LogCritical(ex, "Fatal database initialization error: {Message}", ex.Message);
        throw;
    }
}

app.Run();
