using System.Text;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.IdentityModel.Tokens;
using TheWay.Api.Configuration;
using TheWay.Api.Hubs;
using Microsoft.EntityFrameworkCore;
using TheWay.Api.Data;
using TheWay.Api.Services;
using TheWay.Api.Services.Notifications;
using TheWay.Api.Services.Telegram;
using TheWay.Api.Services.Reminders;
using TheWay.Api.Services.Urgent;
using TheWay.Api.Services.Appointments;
using TheWay.Api.Models.Domain;


var builder = WebApplication.CreateBuilder(args);

// ──────────────────────────────────────────────
// 1. Bind configuration sections
// ──────────────────────────────────────────────
var jwtSettings = builder.Configuration
    .GetSection(JwtSettings.SectionName)
    .Get<JwtSettings>()!;

// Secrets are NOT stored in appsettings.json (it is committed to git).
// Production: environment variables, e.g. JwtSettings__Secret, ConnectionStrings__DefaultConnection.
// Local dev:  dotnet user-secrets (stored in your home folder, outside the repo).
// Fail fast with a clear message instead of starting half-configured.
if (string.IsNullOrWhiteSpace(jwtSettings.Secret) || Encoding.UTF8.GetByteCount(jwtSettings.Secret) < 32)
{
    throw new InvalidOperationException(
        "JwtSettings:Secret is missing or shorter than 32 bytes. Set the environment variable " +
        "JwtSettings__Secret (production) or run: dotnet user-secrets set \"JwtSettings:Secret\" \"<value>\" (local).");
}

var connectionString = builder.Configuration.GetConnectionString("DefaultConnection");
if (string.IsNullOrWhiteSpace(connectionString))
{
    throw new InvalidOperationException(
        "ConnectionStrings:DefaultConnection is missing. Set the environment variable " +
        "ConnectionStrings__DefaultConnection (production) or run: dotnet user-secrets set " +
        "\"ConnectionStrings:DefaultConnection\" \"<value>\" (local).");
}

builder.Services.Configure<JwtSettings>(
    builder.Configuration.GetSection(JwtSettings.SectionName));

// ──────────────────────────────────────────────
// 2. Add JWT Authentication
// ────────────────────────────────────────────── 
builder.Services
    .AddAuthentication(options =>
    {
        options.DefaultAuthenticateScheme = JwtBearerDefaults.AuthenticationScheme;
        options.DefaultChallengeScheme = JwtBearerDefaults.AuthenticationScheme;
    })
    .AddJwtBearer(options =>
    {
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidateAudience = true,
            ValidateLifetime = true,
            ValidateIssuerSigningKey = true,
            ValidIssuer = jwtSettings.Issuer,
            ValidAudience = jwtSettings.Audience,
            IssuerSigningKey = new SymmetricSecurityKey(
                Encoding.UTF8.GetBytes(jwtSettings.Secret)),
            ClockSkew = TimeSpan.Zero
        };

        // Allow SignalR to receive the JWT via query string
        options.Events = new JwtBearerEvents
        {
            OnMessageReceived = context =>
            {
                var accessToken = context.Request.Query["access_token"];
                var path = context.HttpContext.Request.Path;

                if (!string.IsNullOrEmpty(accessToken) &&
                    path.StartsWithSegments("/hubs"))
                {
                    context.Token = accessToken;
                }

                return Task.CompletedTask;
            }
        };
    });

builder.Services.AddAuthorization();

// ──────────────────────────────────────────────
// 3. Add CORS
// ──────────────────────────────────────────────
var allowedOrigins = builder.Configuration
    .GetSection("AllowedOrigins")
    .Get<string[]>() ?? Array.Empty<string>();

builder.Services.AddCors(options =>
{
    options.AddPolicy("AllowClient", policy =>
    {
        policy.WithOrigins(allowedOrigins)
              .AllowAnyHeader()
              .AllowAnyMethod()
              .AllowCredentials(); // Required for SignalR
    });
});

// ──────────────────────────────────────────────
// 4. Add Controllers & SignalR
// ──────────────────────────────────────────────
builder.Services.AddControllers();
builder.Services.AddSignalR();



builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(c =>
{
    c.SwaggerDoc("v1", new Microsoft.OpenApi.Models.OpenApiInfo { Title = "The Way API", Version = "v1" });

    // Add JWT Authentication to Swagger
    c.AddSecurityDefinition("Bearer", new Microsoft.OpenApi.Models.OpenApiSecurityScheme
    {
        Description = "JWT Authorization header using the Bearer scheme. Example: \"Authorization: Bearer {token}\"",
        Name = "Authorization",
        In = Microsoft.OpenApi.Models.ParameterLocation.Header,
        Type = Microsoft.OpenApi.Models.SecuritySchemeType.ApiKey,
        Scheme = "Bearer"
    });

    c.AddSecurityRequirement(new Microsoft.OpenApi.Models.OpenApiSecurityRequirement
    {
        {
            new Microsoft.OpenApi.Models.OpenApiSecurityScheme
            {
                Reference = new Microsoft.OpenApi.Models.OpenApiReference
                {
                    Type = Microsoft.OpenApi.Models.ReferenceType.SecurityScheme,
                    Id = "Bearer"
                }
            },
            Array.Empty<string>()
        }
    });
});


// ──────────────────────────────────────────────
// 5. DbContext (PostgreSQL)
// ──────────────────────────────────────────────
builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseNpgsql(connectionString));

// ──────────────────────────────────────────────
// 6. Register application services
// ──────────────────────────────────────────────
builder.Services.AddScoped<AuthService>();
builder.Services.AddScoped<ChecklistService>();
builder.Services.AddScoped<QuoteService>();
builder.Services.AddScoped<UserService>();
builder.Services.AddScoped<ReviewService>();
builder.Services.AddScoped<NoteService>();
builder.Services.AddScoped<BiblePlanService>();
builder.Services.AddSingleton<BiblePlanProvider>(); // the 366-day plan, read once into memory
builder.Services.AddSingleton<PresenceTracker>();
builder.Services.AddHostedService<ReviewCleanupService>();

// ── Notifications (Phase 5) ──
// One NotificationService; each way of reaching a person is a channel. Every
// registered INotificationChannel is handed to the service as a list, so a new
// channel (Telegram) is one more line here and nothing else changes.
builder.Services.Configure<VapidSettings>(builder.Configuration.GetSection(VapidSettings.SectionName));
builder.Services.AddHttpClient("webpush", client => client.Timeout = TimeSpan.FromSeconds(15));
builder.Services.AddScoped<INotificationChannel, InAppChannel>();
builder.Services.AddScoped<INotificationChannel, WebPushChannel>();
builder.Services.AddScoped<NotificationService>();
builder.Services.AddScoped<DailyReminders>();
builder.Services.AddScoped<NudgeService>();
builder.Services.Configure<UrgentSettings>(builder.Configuration.GetSection(UrgentSettings.SectionName));
builder.Services.AddScoped<UrgentService>();
builder.Services.AddScoped<AppointmentService>();
builder.Services.AddScoped<AppointmentReminders>();
builder.Services.AddHostedService<ReminderSchedulerService>(); // once a minute; Reminders:Enabled=false turns it off

// ── Telegram ──
builder.Services.Configure<TelegramSettings>(builder.Configuration.GetSection(TelegramSettings.SectionName));
builder.Services.Configure<AppLinks>(builder.Configuration.GetSection(AppLinks.SectionName));
builder.Services
    .AddHttpClient<TelegramApi>(client =>
    {
        client.BaseAddress = new Uri("https://api.telegram.org/");
        client.Timeout = TimeSpan.FromSeconds(90); // above getUpdates' 50 s wait; each call sets its own limit
    })
    // The bot token is part of every Telegram URL, and HttpClient logs each
    // request's URL: without this line the token would end up in the logs.
    .RemoveAllLoggers();
builder.Services.AddScoped<TelegramLinkService>();
builder.Services.AddScoped<TelegramUpdateHandler>();
builder.Services.AddScoped<INotificationChannel, TelegramChannel>();
builder.Services.AddHostedService<TelegramPollingService>(); // only polls when Telegram:Polling is true
builder.Services.AddHostedService<TelegramWebhookRegistration>(); // only when Telegram:WebhookUrl is set (staging, production)
// builder.Services.AddHostedService<DataPurgeService>();

// ──────────────────────────────────────────────
// Build the app
// ──────────────────────────────────────────────
var app = builder.Build();

// ──────────────────────────────────────────────
// Middleware pipeline
// ──────────────────────────────────────────────
if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

app.UseHttpsRedirection();
app.UseCors("AllowClient");
app.UseAuthentication();
app.UseAuthorization();

app.MapControllers();
app.MapHub<QuoteHub>("/hubs/quote");

// The host asks this before sending people to a new version (Railway: Healthcheck Path).
// The server only listens once section 7 below has finished, so any answer means the
// database is migrated and start-up worked. If start-up fails, the old version stays.
app.MapGet("/health", () => Results.Ok(new { status = "ok" }));

// ──────────────────────────────────────────────
// 7. Auto-migrate + seed the priest account
// ──────────────────────────────────────────────
using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
    await db.Database.MigrateAsync();

    if (!await db.Users.AnyAsync(u => u.Email == "priest@theway.app"))
    {
        // Only needed on the very first start against an empty database.
        var seedPassword = app.Configuration["Seed:PriestPassword"];
        if (string.IsNullOrWhiteSpace(seedPassword))
        {
            throw new InvalidOperationException(
                "No priest account exists yet and Seed:PriestPassword is not set. Set the environment " +
                "variable Seed__PriestPassword for the first start (the priest must change it on first login).");
        }

        db.Users.Add(new User
        {
            Id = Guid.Parse("a1b2c3d4-e5f6-7890-abcd-ef1234567890"),
            FormalName = "Administrator",
            SpiritualName = "ቀሲስ",
            Email = "priest@theway.app",
            PasswordHash = BCrypt.Net.BCrypt.HashPassword(seedPassword),
            Role = "Priest",
            MustChangePassword = true,
            IsActive = true,
            CreatedAt = DateTime.UtcNow
        });
        await db.SaveChangesAsync();
    }
}

app.Run();
