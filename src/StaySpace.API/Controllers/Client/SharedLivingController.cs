using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using StaySpace.API.Extensions;
using StaySpace.Application.Common.Exceptions;
using StaySpace.Application.Common.Models;
using StaySpace.Application.Features.Household.DTOs;
using StaySpace.Infrastructure.Services;

namespace StaySpace.API.Controllers.Client;

[ApiController]
[Authorize]
[Route("api/v1/client/together")]
public class SharedLivingController : ControllerBase
{
    private readonly SharedLivingService _service;
    public SharedLivingController(SharedLivingService service) => _service = service;

    private Guid? Viewer => User.Identity?.IsAuthenticated == true ? User.GetUserId() : null;

    private async Task<IActionResult> Done(Task work)
    {
        await work;
        return Ok(ApiResponse<bool>.Success(true));
    }

    [HttpGet("groups")]
    [AllowAnonymous]
    public async Task<IActionResult> Groups(CancellationToken ct) => Ok(ApiResponse<List<HomeGroupDto>>.Success(await _service.GetGroupsAsync(Viewer, ct)));

    [HttpPost("groups")]
    [Authorize(Roles = "Seeker,Tenant")]
    public async Task<IActionResult> CreateGroup([FromBody] HomeGroupInput dto, CancellationToken ct) =>
        Ok(ApiResponse<Guid>.Success(await _service.CreateGroupAsync(User.GetUserId(), dto, ct)));

    [HttpPost("groups/{id:guid}/join")]
    [Authorize(Roles = "Seeker,Tenant")]
    public Task<IActionResult> Join(Guid id, CancellationToken ct) => Done(_service.JoinGroupAsync(User.GetUserId(), id, ct));

    [HttpPost("groups/{id:guid}/leave")]
    public Task<IActionResult> Leave(Guid id, CancellationToken ct) => Done(_service.LeaveGroupAsync(User.GetUserId(), id, ct));

    [HttpPost("groups/{id:guid}/home")]
    public Task<IActionResult> ChooseHome(Guid id, [FromBody] ChooseHomeInput dto, CancellationToken ct) => Done(_service.ChooseHomeAsync(User.GetUserId(), id, dto.PropertyId, ct));

    [HttpPost("groups/{id:guid}/agree")]
    public async Task<IActionResult> Agree(Guid id, CancellationToken ct) => Ok(ApiResponse<bool>.Success(await _service.AgreeAsync(User.GetUserId(), id, ct)));

    [HttpGet("swaps")]
    [AllowAnonymous]
    public async Task<IActionResult> Swaps(CancellationToken ct) => Ok(ApiResponse<List<SeatSwapDto>>.Success(await _service.GetSwapsAsync(Viewer, ct)));

    [HttpPost("swaps")]
    public Task<IActionResult> CreateSwap([FromBody] SeatSwapInput dto, CancellationToken ct) => Done(_service.CreateSwapAsync(User.GetUserId(), dto, ct));

    [HttpPost("swaps/{id:guid}/close")]
    public Task<IActionResult> CloseSwap(Guid id, CancellationToken ct) => Done(_service.CloseSwapAsync(User.GetUserId(), id, ct));

    [HttpPost("swaps/{id:guid}/ask")]
    public Task<IActionResult> AskSwap(Guid id, CancellationToken ct) => Done(_service.AskSwapAsync(User.GetUserId(), id, ct));

    [HttpPost("swap-requests/{id:guid}/{answer:regex(^(accept|decline)$)}")]
    public Task<IActionResult> AnswerSwap(Guid id, string answer, CancellationToken ct) => Done(_service.AnswerSwapAsync(User.GetUserId(), id, answer == "accept", ct));

    [HttpGet("buddies")]
    public async Task<IActionResult> Buddies(CancellationToken ct) => Ok(ApiResponse<BuddyBoardDto>.Success(await _service.GetBuddyBoardAsync(User.GetUserId(), ct)));

    [HttpPost("buddies")]
    public Task<IActionResult> AskBuddy([FromBody] BuddyInput dto, CancellationToken ct) => Done(_service.AskBuddyAsync(User.GetUserId(), dto, ct));

    [HttpPost("buddies/{id:guid}/take")]
    public Task<IActionResult> TakeBuddy(Guid id, CancellationToken ct) => Done(_service.TakeBuddyAsync(User.GetUserId(), id, ct));

    [HttpPost("buddies/{id:guid}/report")]
    public Task<IActionResult> ReportBuddy(Guid id, [FromBody] BuddyReportInput dto, CancellationToken ct) => Done(_service.ReportBuddyAsync(User.GetUserId(), id, dto, ct));

    [HttpPost("buddies/{id:guid}/close")]
    public Task<IActionResult> CloseBuddy(Guid id, CancellationToken ct) => Done(_service.CloseBuddyAsync(User.GetUserId(), id, ct));
}

[ApiController]
[Authorize]
[Route("api/v1/client/records")]
public class HomeRecordController : ControllerBase
{
    private readonly HomeRecordService _service;
    private readonly IWebHostEnvironment _env;
    private readonly PrivateFiles _privateFiles;

    public HomeRecordController(HomeRecordService service, IWebHostEnvironment env, PrivateFiles privateFiles) =>
        (_service, _env, _privateFiles) = (service, env, privateFiles);

    private async Task<IActionResult> Done(Task work)
    {
        await work;
        return Ok(ApiResponse<bool>.Success(true));
    }

    [HttpGet("card")]
    public async Task<IActionResult> MyCard(CancellationToken ct) => Ok(ApiResponse<TenantCardStateDto>.Success(await _service.GetMyCardAsync(User.GetUserId(), ct)));

    [HttpPost("card")]
    public async Task<IActionResult> ShareCard(CancellationToken ct) => Ok(ApiResponse<string>.Success(await _service.ShareCardAsync(User.GetUserId(), ct)));

    [HttpDelete("card")]
    public Task<IActionResult> StopCard(CancellationToken ct) => Done(_service.StopCardAsync(User.GetUserId(), ct));

    [HttpGet("card/{token}")]
    [AllowAnonymous]
    [EnableRateLimiting("auth")]
    public async Task<IActionResult> Card(string token, CancellationToken ct) => Ok(ApiResponse<TenantCardDto>.Success(await _service.GetCardAsync(token, ct)));

    [HttpGet("homes/{id:guid}/reality")]
    [AllowAnonymous]
    public async Task<IActionResult> Reality(Guid id, CancellationToken ct) => Ok(ApiResponse<HomeRealityDto>.Success(await _service.GetRealityAsync(id, ct)));

    [HttpGet("homes/{id:guid}/reality/mine")]
    public async Task<IActionResult> MyReality(Guid id, CancellationToken ct) => Ok(ApiResponse<HomeRealityInput?>.Success(await _service.GetMyRealityAsync(User.GetUserId(), id, ct)));

    [HttpPut("homes/{id:guid}/reality")]
    public Task<IActionResult> SaveReality(Guid id, [FromBody] HomeRealityInput dto, CancellationToken ct) => Done(_service.SaveRealityAsync(User.GetUserId(), id, dto, ct));

    [HttpGet("homes/{id:guid}/photos")]
    public async Task<IActionResult> Photos(Guid id, CancellationToken ct) => Ok(ApiResponse<List<HandoverPhotoDto>>.Success(await _service.GetPhotosAsync(User.GetUserId(), id, ct)));

    [HttpPost("homes/{id:guid}/photos")]
    public Task<IActionResult> AddPhoto(Guid id, [FromBody] HandoverPhotoInput dto, CancellationToken ct) =>
        Done(_service.AddPhotoAsync(User.GetUserId(), id, dto, Uploaded(_privateFiles, dto.Url), ct));

    [HttpDelete("photos/{id:guid}")]
    public Task<IActionResult> RemovePhoto(Guid id, CancellationToken ct) => Done(_service.RemovePhotoAsync(User.GetUserId(), id, ct));

    /// <summary>Photos and voice messages for people who are signed in. They open only through signed links.</summary>
    [HttpPost("upload")]
    [EnableRateLimiting("ai")]
    [RequestSizeLimit(3 * 1024 * 1024 + 65536)]
    public async Task<IActionResult> Upload(IFormFile file, CancellationToken ct)
    {
        var url = file?.ContentType.StartsWith("audio/", StringComparison.OrdinalIgnoreCase) == true
            ? await UploadSecurityHelper.SaveValidatedVoiceAsync(file, _env.WebRootPath, _env.ContentRootPath, "documents", ct)
            : (await UploadSecurityHelper.SaveValidatedImageAsync(file!, _env.WebRootPath, _env.ContentRootPath, "documents", 3 * 1024 * 1024, ct)).Url;
        return Ok(ApiResponse<string?>.Success(_privateFiles.Sign(url)));
    }

    /// <summary>Only a file that was just uploaded can be attached, never somebody else's path typed by hand.</summary>
    internal static string Uploaded(PrivateFiles files, string? url) =>
        files.IsValidLink(url) ? PrivateFiles.GetPath(url)! : throw new ValidationException("ছবিটি আবার আপলোড করুন। / Please upload the file again.");

    [HttpGet("homes/{id:guid}/meter")]
    public async Task<IActionResult> Meter(Guid id, CancellationToken ct) => Ok(ApiResponse<MeterBoardDto>.Success(await _service.GetMeterAsync(User.GetUserId(), id, ct)));

    [HttpPost("homes/{id:guid}/meter")]
    public async Task<IActionResult> SaveMeter(Guid id, [FromBody] MeterInput dto, CancellationToken ct) =>
        Ok(ApiResponse<bool>.Success(await _service.SaveMeterAsync(User.GetUserId(), id, dto, ct)));

    [HttpGet("money/{year:int}")]
    [Authorize(Roles = "Owner")]
    public async Task<IActionResult> Money(int year, CancellationToken ct) => Ok(ApiResponse<OwnerMoneyDto>.Success(await _service.GetMoneyAsync(User.GetUserId(), year, ct)));
}
