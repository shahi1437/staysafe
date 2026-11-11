using System.Text;
using System.Text.Json.Serialization;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Storage;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi.Models;
using StaySpace.API.Middlewares;
using StaySpace.Application.Features.Admin.Services;
using StaySpace.Application.Features.Auth.Services;
using StaySpace.Application.Features.Billing.Services;
using StaySpace.Application.Features.Bookings.Services;
using StaySpace.Application.Features.Complaints.Services;
using StaySpace.Application.Features.Properties.Services;
using StaySpace.Application.Features.Search.Services;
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
builder.Services.AddScoped<IAuthService, AuthService>();
builder.Services.AddScoped<ISearchEngineService, PropertySearchEngineService>();
builder.Services.AddScoped<IPropertyService, PropertyService>();
builder.Services.AddScoped<IBookingService, BookingService>();
builder.Services.AddScoped<IBillingService, BillingService>();
builder.Services.AddScoped<IComplaintService, ComplaintService>();
builder.Services.AddScoped<IAdminService, AdminService>();

// 4. Authentication & JWT Bearer configuration
var jwtKey = builder.Configuration["Jwt:Key"] ?? "StaySpace_SuperSecretKey_ProductionGrade_2026_DIU_Accomodation_Platform!";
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
        ClockSkew = TimeSpan.Zero
    };
});

builder.Services.AddAuthorization();

// 5. Cross-Origin Resource Sharing (CORS) for StaySpace.Client & StaySpace.Admin (Localhost & Vercel)
builder.Services.AddCors(options =>
{
    options.AddPolicy("StaySpaceCorsPolicy", policy =>
    {
        policy.SetIsOriginAllowed(_ => true)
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
        Description = "Production-grade RESTful API for StaySpace: SaaS House, Hostel, Room & Seat Booking Platform (Path B / DIU Presentation #1437).",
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
            await dbCreator.CreateTablesAsync();
            logger.LogInformation("Database tables created successfully.");
        }
        catch (Exception ex)
        {
            logger.LogInformation("CreateTables status: {Message}", ex.Message);
        }

        logger.LogInformation("Running initial seed data...");
        await DatabaseSeeder.SeedAsync(db);
        logger.LogInformation("Database seeded successfully.");
    }
    catch (Exception ex)
    {
        logger.LogError(ex, "An error occurred while seeding the database: {Message}", ex.Message);
    }
}

app.Run();
