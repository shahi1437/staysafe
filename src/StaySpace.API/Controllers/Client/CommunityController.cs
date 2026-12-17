using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using StaySpace.API.Extensions;
using StaySpace.Application.Common.Models;
using StaySpace.Application.Features.Community.DTOs;
using StaySpace.Application.Features.Community.Services;

namespace StaySpace.API.Controllers.Client;

[ApiController]
[Authorize(Roles = "Seeker,Tenant")]
[Route("api/v1/client/roommates")]
public class RoommatesController : ControllerBase
{
    private readonly IRoommateService _service;
    public RoommatesController(IRoommateService service) => _service = service;

    [HttpGet("profile")]
    public async Task<IActionResult> GetProfile(CancellationToken ct) =>
        Ok(new ApiResponse<RoommateProfileDto> { Data = await _service.GetMyProfileAsync(User.GetUserId(), ct) });

    [HttpPut("profile")]
    public async Task<IActionResult> SaveProfile([FromBody] RoommateProfileDto dto, CancellationToken ct) =>
        Ok(ApiResponse<RoommateProfileDto>.Success(await _service.SaveMyProfileAsync(User.GetUserId(), dto, ct)));

    [HttpDelete("profile")]
    public async Task<IActionResult> DeleteProfile(CancellationToken ct) =>
        Ok(ApiResponse<bool>.Success(await _service.DeleteMyProfileAsync(User.GetUserId(), ct)));

    [HttpGet("matches")]
    public async Task<IActionResult> GetMatches([FromQuery] string? area, CancellationToken ct) =>
        Ok(ApiResponse<List<RoommateMatchDto>>.Success(await _service.GetMatchesAsync(User.GetUserId(), area, ct)));

    [HttpGet("requests")]
    public async Task<IActionResult> GetRequests(CancellationToken ct) =>
        Ok(ApiResponse<List<RoommateRequestDto>>.Success(await _service.GetRequestsAsync(User.GetUserId(), ct)));

    [HttpPost("requests")]
    public async Task<IActionResult> SendRequest([FromBody] SendRoommateRequestDto dto, CancellationToken ct)
    {
        await _service.SendRequestAsync(User.GetUserId(), dto, ct);
        return Ok(ApiResponse<bool>.Success(true));
    }

    [HttpPost("requests/{id:guid}/{answer:regex(^(accept|decline)$)}")]
    public async Task<IActionResult> Respond(Guid id, string answer, CancellationToken ct)
    {
        await _service.RespondAsync(User.GetUserId(), id, answer == "accept", ct);
        return Ok(ApiResponse<bool>.Success(true));
    }
}

[ApiController]
[Authorize(Roles = "Seeker,Tenant,Owner,SuperAdmin")]
[Route("api/v1/client/neighborhood")]
public class NeighborhoodController : ControllerBase
{
    private readonly INeighborhoodService _service;
    public NeighborhoodController(INeighborhoodService service) => _service = service;

    [HttpGet("questions")]
    [AllowAnonymous]
    public async Task<IActionResult> GetQuestions([FromQuery] string? area, CancellationToken ct) =>
        Ok(ApiResponse<List<QuestionDto>>.Success(
            await _service.GetQuestionsAsync(User.GetUserIdOrNull(), User.IsInRole("SuperAdmin"), area, ct)));

    [HttpPost("questions")]
    public async Task<IActionResult> Ask([FromBody] CreateQuestionDto dto, CancellationToken ct) =>
        Ok(ApiResponse<Guid>.Success(await _service.AskAsync(User.GetUserId(), dto, ct)));

    [HttpPost("questions/{id:guid}/answers")]
    public async Task<IActionResult> Answer(Guid id, [FromBody] CreateAnswerDto dto, CancellationToken ct) =>
        Ok(ApiResponse<Guid>.Success(await _service.AnswerAsync(User.GetUserId(), id, dto, ct)));

    [HttpDelete("questions/{id:guid}")]
    public async Task<IActionResult> DeleteQuestion(Guid id, CancellationToken ct)
    {
        await _service.DeleteQuestionAsync(User.GetUserId(), User.IsInRole("SuperAdmin"), id, ct);
        return Ok(ApiResponse<bool>.Success(true));
    }

    [HttpDelete("answers/{id:guid}")]
    public async Task<IActionResult> DeleteAnswer(Guid id, CancellationToken ct)
    {
        await _service.DeleteAnswerAsync(User.GetUserId(), User.IsInRole("SuperAdmin"), id, ct);
        return Ok(ApiResponse<bool>.Success(true));
    }
}

[ApiController]
[Authorize(Roles = "Seeker,Tenant,Owner")]
[Route("api/v1/client/visits")]
public class VisitsController : ControllerBase
{
    private readonly IVisitService _service;
    public VisitsController(IVisitService service) => _service = service;

    [HttpGet("property/{propertyId:guid}")]
    [AllowAnonymous]
    public async Task<IActionResult> GetOpen(Guid propertyId, CancellationToken ct) =>
        Ok(ApiResponse<List<VisitSlotDto>>.Success(await _service.GetOpenSlotsAsync(propertyId, User.GetUserIdOrNull(), ct)));

    [HttpGet("mine")]
    public async Task<IActionResult> GetMine(CancellationToken ct) =>
        Ok(ApiResponse<List<VisitSlotDto>>.Success(await _service.GetMyVisitsAsync(User.GetUserId(), ct)));

    [HttpGet("owner")]
    [Authorize(Roles = "Owner")]
    public async Task<IActionResult> GetOwner(CancellationToken ct) =>
        Ok(ApiResponse<List<VisitSlotDto>>.Success(await _service.GetOwnerSlotsAsync(User.GetUserId(), ct)));

    [HttpPost]
    [Authorize(Roles = "Owner")]
    public async Task<IActionResult> Create([FromBody] CreateVisitSlotDto dto, CancellationToken ct) =>
        Ok(ApiResponse<VisitSlotDto>.Success(await _service.CreateSlotAsync(User.GetUserId(), dto, ct)));

    [HttpPost("{id:guid}/book")]
    [Authorize(Roles = "Seeker,Tenant")]
    public async Task<IActionResult> Book(Guid id, CancellationToken ct) =>
        Ok(ApiResponse<VisitSlotDto>.Success(await _service.BookAsync(User.GetUserId(), id, ct)));

    [HttpPost("{id:guid}/cancel")]
    public async Task<IActionResult> Cancel(Guid id, CancellationToken ct)
    {
        await _service.CancelAsync(User.GetUserId(), id, ct);
        return Ok(ApiResponse<bool>.Success(true));
    }
}

[ApiController]
[Route("api/v1/client/insights")]
public class InsightsController : ControllerBase
{
    private readonly IRentInsightService _service;
    public InsightsController(IRentInsightService service) => _service = service;

    [HttpGet("rent-index")]
    public async Task<IActionResult> GetRentIndex([FromQuery] string? city, [FromQuery] string? area, CancellationToken ct) =>
        Ok(ApiResponse<List<RentIndexRowDto>>.Success(await _service.GetRentIndexAsync(city, area, ct)));

    [HttpGet("areas")]
    public async Task<IActionResult> GetAreas(CancellationToken ct) =>
        Ok(ApiResponse<List<AreaSummaryDto>>.Success(await _service.GetAreasAsync(ct)));

    [HttpGet("stats")]
    public async Task<IActionResult> GetStats(CancellationToken ct) =>
        Ok(ApiResponse<SiteStatsDto>.Success(await _service.GetSiteStatsAsync(ct)));

    [HttpGet("property/{id:guid}")]
    public async Task<IActionResult> GetListing(Guid id, CancellationToken ct) =>
        Ok(ApiResponse<ListingInsightDto>.Success(await _service.GetListingInsightAsync(id, ct)));
}

[ApiController]
[EnableRateLimiting("maps")]
[Route("api/v1/client/commute")]
public class CommuteController : ControllerBase
{
    private readonly ICommuteService _service;
    public CommuteController(ICommuteService service) => _service = service;

    [HttpGet("places")]
    public async Task<IActionResult> FindPlace([FromQuery] string? q, CancellationToken ct) =>
        Ok(ApiResponse<List<CommutePlaceDto>>.Success(await _service.FindPlaceAsync(q ?? string.Empty, ct)));

    [HttpGet("places/at")]
    public async Task<IActionResult> PlaceAt([FromQuery] double lat, [FromQuery] double lng, CancellationToken ct) =>
        Ok(ApiResponse<CommutePlaceDto?>.Success(await _service.PlaceAtAsync(lat, lng, ct)));

    [HttpPost("estimates")]
    public async Task<IActionResult> Estimate([FromBody] CommuteRequestDto request, CancellationToken ct) =>
        Ok(ApiResponse<List<CommuteResultDto>>.Success(await _service.EstimateAsync(request, ct)));
}

[ApiController]
[Authorize]
[Route("api/v1/client/privacy")]
public class PrivacyController : ControllerBase
{
    private readonly IPrivacyService _service;
    public PrivacyController(IPrivacyService service) => _service = service;

    [HttpGet("export")]
    public async Task<IActionResult> Export(CancellationToken ct) =>
        Ok(ApiResponse<Dictionary<string, object?>>.Success(await _service.ExportAsync(User.GetUserId(), ct)));

    [HttpPost("delete-account")]
    [EnableRateLimiting("maps")]
    public async Task<IActionResult> Delete([FromBody] DeleteAccountDto dto, CancellationToken ct)
    {
        await _service.DeleteAccountAsync(User.GetUserId(), dto.Password, ct);
        return Ok(ApiResponse<bool>.Success(true));
    }
}

[ApiController]
[Authorize]
[Route("api/v1/client/push")]
public class PushController : ControllerBase
{
    private readonly IPushNotificationService _service;
    public PushController(IPushNotificationService service) => _service = service;

    [HttpGet("public-key")]
    [AllowAnonymous]
    public IActionResult GetPublicKey() => Ok(new ApiResponse<string> { Data = _service.PublicKey });

    [HttpPost("subscribe")]
    public async Task<IActionResult> Subscribe([FromBody] PushSubscribeDto dto, CancellationToken ct)
    {
        await _service.SubscribeAsync(User.GetUserId(), dto, ct);
        return Ok(ApiResponse<bool>.Success(true));
    }

    [HttpPost("unsubscribe")]
    public async Task<IActionResult> Unsubscribe([FromBody] PushSubscribeDto dto, CancellationToken ct)
    {
        await _service.UnsubscribeAsync(User.GetUserId(), dto.Endpoint, ct);
        return Ok(ApiResponse<bool>.Success(true));
    }
}
