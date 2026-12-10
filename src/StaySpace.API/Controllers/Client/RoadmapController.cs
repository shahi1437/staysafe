using System.Security.Claims;
using System.Text;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.SignalR;
using StaySpace.API.Extensions;
using StaySpace.API.Hubs;
using StaySpace.Application.Common.Models;
using StaySpace.Application.Features.Roadmap.DTOs;
using StaySpace.Application.Features.Roadmap.Services;
using Swashbuckle.AspNetCore.Annotations;

namespace StaySpace.API.Controllers.Client;

[ApiController]
[Route("api/v1/client")]
[Produces("application/json")]
public class RoadmapController : ControllerBase
{
    private readonly IChatService _chat;
    private readonly IDepositDisputeService _deposit;
    private readonly IRoadmapInsightsService _insights;
    private readonly IGrowthAndPrivacyService _growth;
    private readonly IHubContext<ChatHub> _hubContext;

    public RoadmapController(
        IChatService chat,
        IDepositDisputeService deposit,
        IRoadmapInsightsService insights,
        IGrowthAndPrivacyService growth,
        IHubContext<ChatHub> hubContext)
    {
        _chat = chat;
        _deposit = deposit;
        _insights = insights;
        _growth = growth;
        _hubContext = hubContext;
    }

    // --- B1. CHAT ---
    [HttpPost("chat/conversations")]
    [Authorize(Roles = "Seeker,Tenant,Owner,SuperAdmin")]
    public async Task<IActionResult> StartConversation([FromBody] StartConversationDto dto, CancellationToken ct)
    {
        var role = User.IsInRole("Tenant") ? "Tenant" : "Seeker";
        var conv = await _chat.StartOrGetConversationAsync(User.GetUserId(), role, dto, ct);
        return Ok(ApiResponse<ChatConversationDto>.Success(conv));
    }

    [HttpGet("chat/conversations")]
    [Authorize(Roles = "Seeker,Tenant,Owner,SuperAdmin")]
    public async Task<IActionResult> GetMyConversations(CancellationToken ct)
    {
        Response.Headers.CacheControl = "no-store";
        return Ok(ApiResponse<List<ChatConversationDto>>.Success(await _chat.GetMyConversationsAsync(User.GetUserId(), ct)));
    }

    [HttpGet("chat/conversations/{conversationId:guid}/messages")]
    [Authorize(Roles = "Seeker,Tenant,Owner,SuperAdmin")]
    public async Task<IActionResult> GetMessages([FromRoute] Guid conversationId, CancellationToken ct)
    {
        Response.Headers.CacheControl = "no-store";
        return Ok(ApiResponse<List<ChatMessageDto>>.Success(await _chat.GetConversationMessagesAsync(conversationId, User.GetUserId(), ct)));
    }

    [HttpPost("chat/conversations/{conversationId:guid}/messages")]
    [Authorize(Roles = "Seeker,Tenant,Owner,SuperAdmin")]
    public async Task<IActionResult> SendMessage([FromRoute] Guid conversationId, [FromBody] SendChatMessageDto dto, CancellationToken ct)
    {
        var msg = await _chat.SendMessageAsync(conversationId, User.GetUserId(), dto, ct);
        await _hubContext.Clients.Group($"conv-{conversationId}").SendAsync("ReceiveMessage", msg, ct);
        return Ok(ApiResponse<ChatMessageDto>.Success(msg));
    }

    [HttpGet("owners/{ownerId:guid}/response-badge")]
    [AllowAnonymous]
    public async Task<IActionResult> GetOwnerResponseBadge([FromRoute] Guid ownerId, CancellationToken ct)
        => Ok(ApiResponse<OwnerResponseBadgeDto>.Success(await _chat.GetOwnerResponseBadgeAsync(ownerId, ct)));

    // --- B2. DEPOSIT TRACKER & DISPUTES ---
    [HttpPost("deposits")]
    [Authorize(Roles = "Owner,SuperAdmin")]
    public async Task<IActionResult> CreateDeposit([FromBody] CreateDepositLedgerDto dto, CancellationToken ct)
        => Ok(ApiResponse<DepositLedgerDto>.Success(await _deposit.CreateLedgerAsync(User.GetUserId(), dto, ct), "Deposit ledger recorded."));

    [HttpGet("deposits/my")]
    [Authorize(Roles = "Seeker,Tenant,Owner,SuperAdmin")]
    public async Task<IActionResult> GetMyDeposits(CancellationToken ct)
    {
        Response.Headers.CacheControl = "no-store";
        return Ok(ApiResponse<List<DepositLedgerDto>>.Success(await _deposit.GetMyLedgersAsync(User.GetUserId(), ct)));
    }

    [HttpPost("deposits/{ledgerId:guid}/actions")]
    [Authorize(Roles = "Owner,SuperAdmin")]
    public async Task<IActionResult> RecordDepositAction([FromRoute] Guid ledgerId, [FromBody] RecordDepositActionDto dto, CancellationToken ct)
    {
        var updated = await _deposit.RecordOwnerActionAsync(ledgerId, User.GetUserId(), dto, ct);
        if (updated == null) return NotFound(ApiResponse<object>.Failure("Deposit ledger not found."));
        return Ok(ApiResponse<DepositLedgerDto>.Success(updated, "Deposit ledger updated."));
    }

    [HttpPost("deposits/{ledgerId:guid}/disputes")]
    [Authorize(Roles = "Seeker,Tenant,Owner,SuperAdmin")]
    public async Task<IActionResult> OpenDispute([FromRoute] Guid ledgerId, [FromBody] OpenDepositDisputeDto dto, CancellationToken ct)
        => Ok(ApiResponse<DepositDisputeDto>.Success(await _deposit.OpenDisputeAsync(ledgerId, User.GetUserId(), dto, ct), "Deposit dispute opened."));

    // --- B3. WEB PUSH SUBSCRIPTION ---
    [HttpPost("notifications/webpush/subscribe")]
    [Authorize(Roles = "Seeker,Tenant,Owner,SuperAdmin")]
    public async Task<IActionResult> SaveWebPush([FromBody] UpsertWebPushSubscriptionDto dto, CancellationToken ct)
        => Ok(ApiResponse<bool>.Success(await _deposit.SaveWebPushSubscriptionAsync(User.GetUserId(), dto, ct), "Web push subscription saved."));

    // --- C. INSIGHTS, RENTAL INDEX, ROOMMATES, COMMUTE ---
    [HttpGet("insights/rental-index")]
    [AllowAnonymous]
    public async Task<IActionResult> GetRentalIndex([FromQuery] int minSampleSize = 2, CancellationToken ct = default)
        => Ok(ApiResponse<List<AreaRentalIndexDto>>.Success(await _insights.GetAreaRentalIndexAsync(minSampleSize, ct)));

    [HttpGet("insights/commute")]
    [AllowAnonymous]
    public async Task<IActionResult> GetCommute([FromQuery] string destination = "diu", [FromQuery] double? lat = null, [FromQuery] double? lng = null, CancellationToken ct = default)
        => Ok(ApiResponse<List<CommuteEstimateDto>>.Success(await _insights.EstimateCommutesAsync(destination, lat, lng, ct)));

    [HttpGet("roommates/profile")]
    [Authorize(Roles = "Seeker,Tenant,Owner,SuperAdmin")]
    public async Task<IActionResult> GetMyRoommateProfile(CancellationToken ct)
        => Ok(ApiResponse<UpsertRoommateProfileDto?>.Success(await _insights.GetMyRoommateProfileAsync(User.GetUserId(), ct)));

    [HttpPut("roommates/profile")]
    [Authorize(Roles = "Seeker,Tenant,Owner,SuperAdmin")]
    public async Task<IActionResult> SaveMyRoommateProfile([FromBody] UpsertRoommateProfileDto dto, CancellationToken ct)
        => Ok(ApiResponse<UpsertRoommateProfileDto>.Success(await _insights.UpsertRoommateProfileAsync(User.GetUserId(), dto, ct), "Roommate preferences saved."));

    [HttpGet("roommates/matches")]
    [Authorize(Roles = "Seeker,Tenant,Owner,SuperAdmin")]
    public async Task<IActionResult> FindRoommateMatches(CancellationToken ct)
        => Ok(ApiResponse<List<RoommateMatchDto>>.Success(await _insights.FindRoommateMatchesAsync(User.GetUserId(), ct)));

    // --- E. NEIGHBORHOOD Q&A, VISIT SCHEDULER, PRIVACY EXPORT & ACCOUNT DELETION ---
    [HttpGet("properties/{propertyId:guid}/questions")]
    [AllowAnonymous]
    public async Task<IActionResult> GetQuestions([FromRoute] Guid propertyId, CancellationToken ct)
        => Ok(ApiResponse<List<PropertyQuestionDto>>.Success(await _growth.GetPropertyQuestionsAsync(propertyId, ct)));

    [HttpPost("properties/{propertyId:guid}/questions")]
    [Authorize(Roles = "Seeker,Tenant,Owner,SuperAdmin")]
    public async Task<IActionResult> AskQuestion([FromRoute] Guid propertyId, [FromBody] CreatePropertyQuestionDto dto, CancellationToken ct)
        => Ok(ApiResponse<PropertyQuestionDto>.Success(await _growth.AskQuestionAsync(propertyId, User.GetUserId(), dto, ct), "Question posted."));

    [HttpPost("questions/{questionId:guid}/answer")]
    [Authorize(Roles = "Owner,SuperAdmin")]
    public async Task<IActionResult> AnswerQuestion([FromRoute] Guid questionId, [FromBody] AnswerPropertyQuestionDto dto, CancellationToken ct)
    {
        var ans = await _growth.AnswerQuestionAsync(questionId, User.GetUserId(), dto, ct);
        if (ans == null) return NotFound(ApiResponse<object>.Failure("Question not found."));
        return Ok(ApiResponse<PropertyQuestionDto>.Success(ans, "Answer saved."));
    }

    [HttpPost("visits")]
    [Authorize(Roles = "Seeker,Tenant,SuperAdmin")]
    public async Task<IActionResult> RequestVisit([FromBody] CreateVisitScheduleDto dto, CancellationToken ct)
        => Ok(ApiResponse<VisitScheduleDto>.Success(await _growth.RequestVisitAsync(User.GetUserId(), dto, ct), "Visit slot requested."));

    [HttpGet("visits/my")]
    [Authorize(Roles = "Seeker,Tenant,Owner,SuperAdmin")]
    public async Task<IActionResult> GetMyVisits(CancellationToken ct)
        => Ok(ApiResponse<List<VisitScheduleDto>>.Success(await _growth.GetMyVisitsAsync(User.GetUserId(), ct)));

    [HttpPost("visits/{visitId:guid}/status")]
    [Authorize(Roles = "Seeker,Tenant,Owner,SuperAdmin")]
    public async Task<IActionResult> UpdateVisitStatus([FromRoute] Guid visitId, [FromQuery] string status, CancellationToken ct)
    {
        var updated = await _growth.UpdateVisitStatusAsync(visitId, User.GetUserId(), status, ct);
        if (updated == null) return NotFound(ApiResponse<object>.Failure("Visit not found."));
        return Ok(ApiResponse<VisitScheduleDto>.Success(updated));
    }

    [HttpGet("visits/{visitId:guid}/ics")]
    [Authorize(Roles = "Seeker,Tenant,Owner,SuperAdmin")]
    public async Task<IActionResult> DownloadVisitIcs([FromRoute] Guid visitId, CancellationToken ct)
    {
        var ics = await _growth.GenerateVisitIcsAsync(visitId, User.GetUserId(), ct);
        if (ics == null) return NotFound();
        return File(Encoding.UTF8.GetBytes(ics), "text/calendar", $"stayspace-visit-{visitId:N}.ics");
    }

    [HttpGet("privacy/export")]
    [Authorize(Roles = "Seeker,Tenant,Owner,SuperAdmin")]
    [SwaggerOperation(Summary = "Export authenticated user's personal data as JSON")]
    public async Task<IActionResult> ExportMyData(CancellationToken ct)
    {
        Response.Headers.CacheControl = "no-store";
        return Ok(ApiResponse<object>.Success(await _growth.ExportMyPersonalDataAsync(User.GetUserId(), ct)));
    }

    [HttpGet("privacy/export/pdf")]
    [Authorize(Roles = "Seeker,Tenant,Owner,SuperAdmin")]
    [SwaggerOperation(Summary = "Export authenticated user's personal data as PDF (excludes passwords, tokens & internal secrets)")]
    public async Task<IActionResult> ExportMyDataPdf(CancellationToken ct)
    {
        Response.Headers.CacheControl = "no-store";
        var pdf = await _growth.ExportMyPersonalDataPdfAsync(User.GetUserId(), ct);
        return File(pdf, "application/pdf", $"stayspace-personal-data-{DateTime.UtcNow:yyyyMMdd}.pdf");
    }

    [HttpPost("privacy/delete-account")]
    [Authorize(Roles = "Seeker,Tenant,Owner")]
    [SwaggerOperation(Summary = "Permanently anonymize PII and deactivate account while retaining legal/financial ledger records")]
    public async Task<IActionResult> DeleteAccount([FromBody] DeleteAccountRequestDto dto, CancellationToken ct)
    {
        var ok = await _growth.DeleteAndAnonymizeAccountAsync(User.GetUserId(), dto, ct);
        if (!ok) return NotFound(ApiResponse<object>.Failure("Account not found."));
        return Ok(ApiResponse<bool>.Success(true, "Your account has been deactivated and personal identifiers anonymized."));
    }
}
