using System.Threading.RateLimiting;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.OpenApi;
using Npgsql;
using Prychal.Api.Auth;
using Prychal.Api.Data;
using Prychal.Api.Domain;
using Prychal.Api.Market;

var builder = WebApplication.CreateBuilder(args);
var cfg = builder.Configuration;
var connection = cfg.GetConnectionString("DefaultConnection");
if (string.IsNullOrWhiteSpace(connection))
{
    var password = cfg["Database:Password"];
    if (string.IsNullOrEmpty(password))
        throw new InvalidOperationException("Set ConnectionStrings__DefaultConnection or Database__Password.");
    connection = new NpgsqlConnectionStringBuilder
    {
        Host = cfg["Database:Host"] ?? "localhost",
        Port = cfg.GetValue("Database:Port", 5432),
        Database = cfg["Database:Name"] ?? "prychal",
        Username = cfg["Database:Username"] ?? "prychal",
        Password = password
    }.ConnectionString;
}

builder.Services.AddDbContext<AppDbContext>(o => o.UseNpgsql(connection));
builder.Services.Configure<PasswordHasherOptions>(o => o.IterationCount = 210_000);
builder.Services.AddScoped<IPasswordHasher<User>, PasswordHasher<User>>();
builder.Services.AddScoped<SessionService>();
builder.Services.AddScoped<UserProfiles>();
builder.Services.AddScoped<MarketState>();
builder.Services.AddHostedService<DealExpiryWorker>();
builder.Services.AddControllers();
builder.Services.AddProblemDetails();
builder.Services.AddAuthentication(SessionService.Scheme)
    .AddScheme<AuthenticationSchemeOptions, BearerSessionHandler>(SessionService.Scheme, _ => { });
builder.Services.AddAuthorization();

builder.Services.AddRateLimiter(o =>
{
    o.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    o.OnRejected = (context, ct) => new ValueTask(context.HttpContext.Response.WriteAsJsonAsync(
        new { message = "Забагато запитів. Спробуйте пізніше." }, ct));
    o.AddPolicy("auth", context => RateLimitPartition.GetFixedWindowLimiter(
        context.Connection.RemoteIpAddress?.ToString() ?? "unknown",
        _ => new FixedWindowRateLimiterOptions
        {
            PermitLimit = 45,
            Window = TimeSpan.FromMinutes(1),
            QueueLimit = 0,
            AutoReplenishment = true
        }));
});

var origins = cfg.GetSection("Cors:Origins").Get<string[]>() ?? [];
builder.Services.AddCors(o => o.AddPolicy("frontend", policy =>
{
    if (origins.Length > 0) policy.WithOrigins(origins).AllowAnyMethod().AllowAnyHeader();
}));

builder.Services.AddOpenApi(o =>
{
    o.AddDocumentTransformer((document, _, _) =>
    {
        document.Info.Title = "Причал — Backend API";
        document.Info.Version = "v1";
        document.Components ??= new OpenApiComponents();
        document.Components.SecuritySchemes ??= new Dictionary<string, IOpenApiSecurityScheme>();
        document.Components.SecuritySchemes["Bearer"] = new OpenApiSecurityScheme
        {
            Type = SecuritySchemeType.Http,
            Scheme = "bearer",
            Description = "Opaque access token from /api/auth/login or /api/auth/register."
        };
        foreach (var path in document.Paths)
        {
            if (path.Key is "/api/auth/login" or "/api/auth/register" or "/health") continue;
            if (path.Value.Operations is null) continue;
            foreach (var (method, operation) in path.Value.Operations)
            {
                if (path.Key == "/api/ads" && method == HttpMethod.Get) continue;
                operation.Security ??= [];
                operation.Security.Add(new OpenApiSecurityRequirement
                {
                    [new OpenApiSecuritySchemeReference("Bearer", document)] = []
                });
            }
        }
        return Task.CompletedTask;
    });
});

var app = builder.Build();
app.UseExceptionHandler();
app.UseRouting();
app.UseCors("frontend");
app.UseRateLimiter();
app.UseAuthentication();
app.UseAuthorization();

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
    app.UseSwaggerUI(o => o.SwaggerEndpoint("/openapi/v1.json", "Причал v1"));
}
app.MapControllers();
app.MapGet("/health", async (AppDbContext db, CancellationToken ct) =>
    await db.Database.CanConnectAsync(ct) ? Results.Ok(new { status = "ok" }) : Results.StatusCode(503))
    .AllowAnonymous();

await DatabaseBootstrap.InitializeAsync(app.Services, app.Configuration);
app.Run();

public partial class Program { }
