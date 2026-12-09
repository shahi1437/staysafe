using System.Text;
using System.Text.Json;
using Microsoft.Extensions.Configuration;
using StaySpace.Application.Common.Exceptions;
using StaySpace.Application.Features.Assistant.DTOs;
using StaySpace.Application.Features.Assistant.Services;

namespace StaySpace.Infrastructure.Services;

public class AiAssistantService : IAiAssistantService
{
    private static readonly HttpClient SharedHttp = new()
    {
        Timeout = TimeSpan.FromSeconds(8)
    };

    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNameCaseInsensitive = true
    };

    private readonly IConfiguration _config;
    private readonly HttpClient _http;

    public AiAssistantService(IConfiguration config, HttpClient? httpClient = null)
    {
        _config = config;
        _http = httpClient ?? SharedHttp;
    }

    public async Task<AiAssistResponseDto> AssistAsync(AiAssistRequestDto dto, CancellationToken ct = default)
    {
        if (dto == null || string.IsNullOrWhiteSpace(dto.Question))
            throw new ValidationException("Question cannot be empty.");

        var question = dto.Question.Trim();
        if (question.Length > 500)
            throw new ValidationException("Question cannot exceed 500 characters.");

        var apiKey = !string.IsNullOrWhiteSpace(_config["AiAssistant:GeminiApiKey"])
            ? _config["AiAssistant:GeminiApiKey"]
            : Environment.GetEnvironmentVariable("GEMINI_API_KEY");

        // Zero-cost default when no external key is configured: signal client NLU to continue seamlessly
        if (string.IsNullOrWhiteSpace(apiKey))
        {
            return new AiAssistResponseDto
            {
                Enabled = false,
                Mode = "local_nlu"
            };
        }

        var model = string.IsNullOrWhiteSpace(_config["AiAssistant:Model"])
            ? "gemini-2.5-flash"
            : _config["AiAssistant:Model"]!.Trim();

        var systemPrompt =
            "You are StaySpace Bangladesh AI Copilot. Answer strictly about StaySpace Bangladesh housing search, rentals (Family Apartment, Single Room, Sublet, Mess, Hostel), bookings, digital rent, ৳299/৳899/৳1499 Vacancy Boosts, pro-rata refunds, NID compliance, and maintenance complaints. Refuse unrelated general-knowledge requests politely. " +
            "Respond ONLY with valid JSON matching: {\"intent\":\"property_search|support|refused\",\"answer\":\"short helpful reply in requested language\",\"route\":\"optional app path like /search or /pricing\",\"suggestedSearch\":{\"query\":\"area or city if searching\",\"propertyType\":\"Apartment|Hostel|Mess|Sublet|Room or null\",\"genderTarget\":\"Male|Female|Family|Any or null\",\"maxRent\":number_or_null,\"minRent\":number_or_null,\"amenities\":[\"WiFi\",\"AC\",\"Generator\",\"Meal\",\"CCTV\",\"Lift\",\"Attached Bath\",\"Parking\"]}}.";

        var userPayload =
            $"Language={(dto.Lang == "bn" ? "Bangla" : "English")}; Role={dto.Role ?? "Guest"}; CurrentArea={dto.CurrentArea ?? "None"}; Query={question}";

        var body = new
        {
            systemInstruction = new
            {
                parts = new[] { new { text = systemPrompt } }
            },
            contents = new[]
            {
                new
                {
                    parts = new[] { new { text = userPayload } }
                }
            },
            generationConfig = new
            {
                temperature = 0.2,
                maxOutputTokens = 350,
                responseMimeType = "application/json"
            }
        };

        try
        {
            using var req = new HttpRequestMessage(
                HttpMethod.Post,
                $"https://generativelanguage.googleapis.com/v1beta/models/{Uri.EscapeDataString(model)}:generateContent");
            req.Headers.Add("x-goog-api-key", apiKey.Trim());
            req.Content = new StringContent(JsonSerializer.Serialize(body), Encoding.UTF8, "application/json");

            using var resp = await _http.SendAsync(req, ct);
            if (!resp.IsSuccessStatusCode)
            {
                return new AiAssistResponseDto { Enabled = false, Mode = "local_nlu" };
            }

            var rawJson = await resp.Content.ReadAsStringAsync(ct);
            using var doc = JsonDocument.Parse(rawJson);
            var text = doc.RootElement
                .GetProperty("candidates")[0]
                .GetProperty("content")
                .GetProperty("parts")[0]
                .GetProperty("text")
                .GetString();

            if (string.IsNullOrWhiteSpace(text))
            {
                return new AiAssistResponseDto { Enabled = false, Mode = "local_nlu" };
            }

            var parsed = JsonSerializer.Deserialize<GeminiStructuredPayload>(text, JsonOptions);
            if (parsed == null || string.IsNullOrWhiteSpace(parsed.Answer))
            {
                return new AiAssistResponseDto { Enabled = false, Mode = "local_nlu" };
            }

            return new AiAssistResponseDto
            {
                Enabled = true,
                Mode = "gemini_hybrid",
                Intent = parsed.Intent ?? "support",
                Answer = parsed.Answer.Trim(),
                Route = parsed.Route,
                SuggestedSearch = parsed.SuggestedSearch
            };
        }
        catch
        {
            return new AiAssistResponseDto { Enabled = false, Mode = "local_nlu" };
        }
    }

    private sealed class GeminiStructuredPayload
    {
        public string? Intent { get; set; }
        public string? Answer { get; set; }
        public string? Route { get; set; }
        public AiSuggestedSearchDto? SuggestedSearch { get; set; }
    }
}
