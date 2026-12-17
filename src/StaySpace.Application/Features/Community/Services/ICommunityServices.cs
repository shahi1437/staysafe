using StaySpace.Application.Features.Community.DTOs;

namespace StaySpace.Application.Features.Community.Services;

public interface IRoommateService
{
    Task<RoommateProfileDto?> GetMyProfileAsync(Guid userId, CancellationToken ct = default);
    Task<RoommateProfileDto> SaveMyProfileAsync(Guid userId, RoommateProfileDto dto, CancellationToken ct = default);
    Task<bool> DeleteMyProfileAsync(Guid userId, CancellationToken ct = default);
    Task<List<RoommateMatchDto>> GetMatchesAsync(Guid userId, string? area, CancellationToken ct = default);
    Task<List<RoommateRequestDto>> GetRequestsAsync(Guid userId, CancellationToken ct = default);
    Task SendRequestAsync(Guid userId, SendRoommateRequestDto dto, CancellationToken ct = default);
    Task RespondAsync(Guid userId, Guid requestId, bool accept, CancellationToken ct = default);
}

public interface INeighborhoodService
{
    Task<List<QuestionDto>> GetQuestionsAsync(Guid? viewerId, bool isAdmin, string? area, CancellationToken ct = default);
    Task<Guid> AskAsync(Guid userId, CreateQuestionDto dto, CancellationToken ct = default);
    Task<Guid> AnswerAsync(Guid userId, Guid questionId, CreateAnswerDto dto, CancellationToken ct = default);
    Task DeleteQuestionAsync(Guid userId, bool isAdmin, Guid questionId, CancellationToken ct = default);
    Task DeleteAnswerAsync(Guid userId, bool isAdmin, Guid answerId, CancellationToken ct = default);
}

public interface IVisitService
{
    Task<List<VisitSlotDto>> GetOpenSlotsAsync(Guid propertyId, Guid? viewerId, CancellationToken ct = default);
    Task<List<VisitSlotDto>> GetOwnerSlotsAsync(Guid ownerId, CancellationToken ct = default);
    Task<List<VisitSlotDto>> GetMyVisitsAsync(Guid userId, CancellationToken ct = default);
    Task<VisitSlotDto> CreateSlotAsync(Guid ownerId, CreateVisitSlotDto dto, CancellationToken ct = default);
    Task<VisitSlotDto> BookAsync(Guid userId, Guid slotId, CancellationToken ct = default);
    Task CancelAsync(Guid userId, Guid slotId, CancellationToken ct = default);
}

public interface IRentInsightService
{
    Task<List<RentIndexRowDto>> GetRentIndexAsync(string? city, string? area, CancellationToken ct = default);
    Task<ListingInsightDto> GetListingInsightAsync(Guid propertyId, CancellationToken ct = default);
    Task<List<AreaSummaryDto>> GetAreasAsync(CancellationToken ct = default);
    Task<SiteStatsDto> GetSiteStatsAsync(CancellationToken ct = default);
}

public interface IScamDetectionService
{
    Task<List<ScamFlagDto>> ScanAsync(string webRootPath, CancellationToken ct = default);
}

public interface ICommuteService
{
    Task<List<CommutePlaceDto>> FindPlaceAsync(string query, CancellationToken ct = default);
    /// <summary>What stands at this point of the map. Null when no service knows.</summary>
    Task<CommutePlaceDto?> PlaceAtAsync(double latitude, double longitude, CancellationToken ct = default);
    Task<List<CommuteResultDto>> EstimateAsync(CommuteRequestDto request, CancellationToken ct = default);
    /// <summary>"none" without a key, otherwise what the map service said just now. The key itself is never returned.</summary>
    Task<string> MapKeyStatusAsync(CancellationToken ct = default);
    /// <summary>Saves the key unless the service calls it invalid. An empty key removes the saved one.</summary>
    Task<string> SaveMapKeyAsync(string? key, CancellationToken ct = default);
}

public interface IPrivacyService
{
    Task<Dictionary<string, object?>> ExportAsync(Guid userId, CancellationToken ct = default);
    Task DeleteAccountAsync(Guid userId, string password, CancellationToken ct = default);
}

public interface IPushNotificationService
{
    string? PublicKey { get; }
    Task SubscribeAsync(Guid userId, PushSubscribeDto dto, CancellationToken ct = default);
    Task UnsubscribeAsync(Guid userId, string endpoint, CancellationToken ct = default);
    Task SendAsync(Guid userId, string title, string body, string? url, CancellationToken ct = default);
}
