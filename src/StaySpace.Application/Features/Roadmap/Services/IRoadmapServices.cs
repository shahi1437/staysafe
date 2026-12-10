using StaySpace.Application.Features.Roadmap.DTOs;

namespace StaySpace.Application.Features.Roadmap.Services;

public interface IChatService
{
    Task<ChatConversationDto> StartOrGetConversationAsync(Guid participantId, string participantRole, StartConversationDto dto, CancellationToken ct = default);
    Task<List<ChatConversationDto>> GetMyConversationsAsync(Guid userId, CancellationToken ct = default);
    Task<List<ChatMessageDto>> GetConversationMessagesAsync(Guid conversationId, Guid userId, CancellationToken ct = default);
    Task<ChatMessageDto> SendMessageAsync(Guid conversationId, Guid senderId, SendChatMessageDto dto, CancellationToken ct = default);
    Task<OwnerResponseBadgeDto> GetOwnerResponseBadgeAsync(Guid ownerId, CancellationToken ct = default);
}

public interface IDepositDisputeService
{
    Task<DepositLedgerDto> CreateLedgerAsync(Guid ownerId, CreateDepositLedgerDto dto, CancellationToken ct = default);
    Task<List<DepositLedgerDto>> GetMyLedgersAsync(Guid userId, CancellationToken ct = default);
    Task<DepositLedgerDto?> RecordOwnerActionAsync(Guid ledgerId, Guid ownerId, RecordDepositActionDto dto, CancellationToken ct = default);
    Task<DepositDisputeDto> OpenDisputeAsync(Guid ledgerId, Guid userId, OpenDepositDisputeDto dto, CancellationToken ct = default);
    Task<List<DepositDisputeDto>> GetAdminDisputesAsync(string? status = null, CancellationToken ct = default);
    Task<DepositDisputeDto?> ResolveDisputeAsync(Guid disputeId, ResolveDepositDisputeDto dto, Guid adminId, string? adminEmail, CancellationToken ct = default);
    Task<bool> SaveWebPushSubscriptionAsync(Guid userId, UpsertWebPushSubscriptionDto dto, CancellationToken ct = default);
}

public interface IRoadmapInsightsService
{
    Task<List<ScamRiskReportDto>> AnalyzeListingsForScamRiskAsync(CancellationToken ct = default);
    Task<List<AreaRentalIndexDto>> GetAreaRentalIndexAsync(int minSampleSize = 2, CancellationToken ct = default);
    Task<UpsertRoommateProfileDto?> GetMyRoommateProfileAsync(Guid userId, CancellationToken ct = default);
    Task<UpsertRoommateProfileDto> UpsertRoommateProfileAsync(Guid userId, UpsertRoommateProfileDto dto, CancellationToken ct = default);
    Task<List<RoommateMatchDto>> FindRoommateMatchesAsync(Guid userId, CancellationToken ct = default);
    Task<List<CommuteEstimateDto>> EstimateCommutesAsync(string destinationKey, double? customLat, double? customLng, CancellationToken ct = default);
}

public interface IGrowthAndPrivacyService
{
    Task<List<PropertyQuestionDto>> GetPropertyQuestionsAsync(Guid propertyId, CancellationToken ct = default);
    Task<PropertyQuestionDto> AskQuestionAsync(Guid propertyId, Guid userId, CreatePropertyQuestionDto dto, CancellationToken ct = default);
    Task<PropertyQuestionDto?> AnswerQuestionAsync(Guid questionId, Guid ownerId, AnswerPropertyQuestionDto dto, CancellationToken ct = default);

    Task<VisitScheduleDto> RequestVisitAsync(Guid seekerId, CreateVisitScheduleDto dto, CancellationToken ct = default);
    Task<List<VisitScheduleDto>> GetMyVisitsAsync(Guid userId, CancellationToken ct = default);
    Task<VisitScheduleDto?> UpdateVisitStatusAsync(Guid visitId, Guid actorId, string status, CancellationToken ct = default);
    Task<string?> GenerateVisitIcsAsync(Guid visitId, Guid userId, CancellationToken ct = default);

    Task<object> ExportMyPersonalDataAsync(Guid userId, CancellationToken ct = default);
    Task<byte[]> ExportMyPersonalDataPdfAsync(Guid userId, CancellationToken ct = default);
    Task<bool> DeleteAndAnonymizeAccountAsync(Guid userId, DeleteAccountRequestDto dto, CancellationToken ct = default);

    Task<BulkModerationResultDto> BulkModeratePropertiesAsync(BulkModeratePropertiesDto dto, Guid adminId, string? adminEmail, CancellationToken ct = default);
    Task<string> ExportPropertiesCsvForAdminAsync(string? status = null, DateTime? fromUtc = null, DateTime? toUtc = null, Guid? adminId = null, string? adminEmail = null, CancellationToken ct = default);
    Task<byte[]> ExportPropertiesXlsxForAdminAsync(string? status = null, DateTime? fromUtc = null, DateTime? toUtc = null, Guid? adminId = null, string? adminEmail = null, CancellationToken ct = default);
}
