using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using StaySpace.API.Extensions;
using StaySpace.Application.Common.Models;
using StaySpace.Application.Features.Household.DTOs;
using StaySpace.Infrastructure.Services;

namespace StaySpace.API.Controllers.Client;

[ApiController]
[Authorize]
[Route("api/v1/client/market")]
public class MarketController : ControllerBase
{
    private readonly HomeMarketService _service;
    public MarketController(HomeMarketService service) => _service = service;

    private Guid? Viewer => User.Identity?.IsAuthenticated == true ? User.GetUserId() : null;
    private bool IsAdmin => User.IsInRole("SuperAdmin");
    private IActionResult Done() => Ok(ApiResponse<bool>.Success(true));

    [HttpGet("requests")]
    [AllowAnonymous]
    public async Task<IActionResult> Requests([FromQuery] string? area, CancellationToken ct) =>
        Ok(ApiResponse<List<HomeRequestDto>>.Success(await _service.GetRequestsAsync(Viewer, area, false, ct)));

    [HttpGet("requests/mine")]
    public async Task<IActionResult> MyRequests(CancellationToken ct) =>
        Ok(ApiResponse<List<HomeRequestDto>>.Success(await _service.GetRequestsAsync(User.GetUserId(), null, true, ct)));

    [HttpPost("requests")]
    [Authorize(Roles = "Seeker,Tenant")]
    public async Task<IActionResult> Ask([FromBody] HomeRequestInput dto, CancellationToken ct) =>
        Ok(ApiResponse<Guid>.Success(await _service.CreateRequestAsync(User.GetUserId(), dto, ct)));

    [HttpPost("requests/{id:guid}/close")]
    public async Task<IActionResult> Close(Guid id, CancellationToken ct)
    {
        await _service.CloseRequestAsync(User.GetUserId(), IsAdmin, id, ct);
        return Done();
    }

    [HttpPost("requests/{id:guid}/offers")]
    [Authorize(Roles = "Owner")]
    public async Task<IActionResult> Offer(Guid id, [FromBody] HomeOfferInput dto, CancellationToken ct)
    {
        await _service.OfferAsync(User.GetUserId(), id, dto, ct);
        return Done();
    }

    [HttpGet("coming")]
    [AllowAnonymous]
    public async Task<IActionResult> Coming(CancellationToken ct) =>
        Ok(ApiResponse<List<ComingHomeDto>>.Success(await _service.GetComingAsync(Viewer, ct)));

    [HttpPost("coming/{propertyId:guid}/wait")]
    public async Task<IActionResult> Wait(Guid propertyId, CancellationToken ct) =>
        Ok(ApiResponse<bool>.Success(await _service.ToggleWaitAsync(User.GetUserId(), propertyId, ct)));

    [HttpGet("moving-posts")]
    [AllowAnonymous]
    public async Task<IActionResult> Posts([FromQuery] string? kind, CancellationToken ct) =>
        Ok(ApiResponse<List<MovePostDto>>.Success(await _service.GetPostsAsync(Viewer, kind, ct)));

    [HttpPost("moving-posts")]
    public async Task<IActionResult> AddPost([FromBody] MovePostInput dto, CancellationToken ct) =>
        Ok(ApiResponse<Guid>.Success(await _service.CreatePostAsync(User.GetUserId(), dto, ct)));

    [HttpPost("moving-posts/{id:guid}/close")]
    public async Task<IActionResult> ClosePost(Guid id, CancellationToken ct)
    {
        await _service.ClosePostAsync(User.GetUserId(), IsAdmin, id, ct);
        return Done();
    }

    [HttpPost("moving-posts/{id:guid}/interest")]
    [EnableRateLimiting("auth")]
    public async Task<IActionResult> Interest(Guid id, CancellationToken ct)
    {
        await _service.ShowInterestAsync(User.GetUserId(), id, ct);
        return Done();
    }
}

[ApiController]
[Authorize]
[Route("api/v1/client/home-life")]
public class HomeLifeController : ControllerBase
{
    private readonly HomeLifeService _service;
    public HomeLifeController(HomeLifeService service) => _service = service;

    private IActionResult Done() => Ok(ApiResponse<bool>.Success(true));

    [HttpGet("facts/{propertyId:guid}")]
    [AllowAnonymous]
    public async Task<IActionResult> Facts(Guid propertyId, CancellationToken ct) =>
        Ok(ApiResponse<HomeFactsDto>.Success(await _service.GetFactsAsync(propertyId, ct)));

    [HttpGet("homes")]
    public async Task<IActionResult> Homes(CancellationToken ct) =>
        Ok(ApiResponse<List<MyHomeDto>>.Success(await _service.GetMyHomesAsync(User.GetUserId(), ct)));

    [HttpGet("homes/{propertyId:guid}")]
    public async Task<IActionResult> Board(Guid propertyId, CancellationToken ct) =>
        Ok(ApiResponse<HomeBoardDto>.Success(await _service.GetBoardAsync(User.GetUserId(), propertyId, ct)));

    [HttpPut("homes/{propertyId:guid}/rules")]
    public async Task<IActionResult> Rules(Guid propertyId, [FromBody] HouseRulesDto dto, CancellationToken ct)
    {
        await _service.SaveRulesAsync(User.GetUserId(), propertyId, dto, ct);
        return Done();
    }

    [HttpPost("homes/{propertyId:guid}/notices")]
    public async Task<IActionResult> AddNotice(Guid propertyId, [FromBody] HomeNoticeInput dto, CancellationToken ct)
    {
        await _service.AddNoticeAsync(User.GetUserId(), propertyId, dto, ct);
        return Done();
    }

    [HttpDelete("notices/{id:guid}")]
    public async Task<IActionResult> RemoveNotice(Guid id, CancellationToken ct)
    {
        await _service.RemoveNoticeAsync(User.GetUserId(), id, ct);
        return Done();
    }

    [HttpPost("homes/{propertyId:guid}/log")]
    public async Task<IActionResult> AddLog(Guid propertyId, [FromBody] HomeLogInput dto, CancellationToken ct)
    {
        await _service.AddLogAsync(User.GetUserId(), propertyId, dto, ct);
        return Done();
    }

    [HttpDelete("log/{id:guid}")]
    public async Task<IActionResult> RemoveLog(Guid id, CancellationToken ct)
    {
        await _service.RemoveLogAsync(User.GetUserId(), id, ct);
        return Done();
    }

    [HttpGet("family-link")]
    public async Task<IActionResult> FamilyLink(CancellationToken ct) =>
        Ok(ApiResponse<string?>.Success(await _service.GetFamilyTokenAsync(User.GetUserId(), ct)));

    [HttpPost("family-link")]
    public async Task<IActionResult> NewFamilyLink(CancellationToken ct) =>
        Ok(ApiResponse<string>.Success(await _service.RenewFamilyLinkAsync(User.GetUserId(), ct)));

    [HttpDelete("family-link")]
    public async Task<IActionResult> StopFamilyLink(CancellationToken ct)
    {
        await _service.StopFamilyLinkAsync(User.GetUserId(), ct);
        return Done();
    }

    [HttpGet("family/{token}")]
    [AllowAnonymous]
    [EnableRateLimiting("auth")]
    public async Task<IActionResult> FamilyView(string token, CancellationToken ct) =>
        Ok(ApiResponse<FamilyViewDto>.Success(await _service.GetFamilyViewAsync(token, ct)));

    [HttpGet("move-plan")]
    public async Task<IActionResult> MovePlan(CancellationToken ct) =>
        Ok(ApiResponse<MovePlanDto?>.Success(await _service.GetMovePlanAsync(User.GetUserId(), ct)));

    [HttpPut("move-plan")]
    public async Task<IActionResult> SaveMovePlan([FromBody] MovePlanDto dto, CancellationToken ct)
    {
        await _service.SaveMovePlanAsync(User.GetUserId(), dto, ct);
        return Done();
    }
}
