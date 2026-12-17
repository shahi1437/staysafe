using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using StaySpace.API.Extensions;
using StaySpace.Application.Common.Exceptions;
using StaySpace.Application.Common.Models;
using StaySpace.Application.Features.Verification.DTOs;
using StaySpace.Application.Features.Verification.Services;
using Swashbuckle.AspNetCore.Annotations;

namespace StaySpace.API.Controllers.Client;

[ApiController]
[Authorize(Roles = "Owner")]
[Route("api/v1/client/owner-verification")]
[Produces("application/json")]
public class OwnerVerificationController : ControllerBase
{
    private const long MaxPhotoBytes = 3 * 1024 * 1024;

    private readonly IOwnerVerificationService _service;
    private readonly IWebHostEnvironment _env;
    private readonly PrivateFiles _privateFiles;

    public OwnerVerificationController(IOwnerVerificationService service, IWebHostEnvironment env, PrivateFiles privateFiles)
    {
        _service = service;
        _env = env;
        _privateFiles = privateFiles;
    }

    [HttpGet]
    [SwaggerOperation(Summary = "Get the signed-in owner's NID verification status")]
    public async Task<IActionResult> GetMine(CancellationToken ct) =>
        Ok(ApiResponse<OwnerVerificationDto>.Success(await _service.GetMineAsync(User.GetUserId(), ct)));

    [HttpPost("photo")]
    [RequestSizeLimit(MaxPhotoBytes + 1024 * 64)]
    [SwaggerOperation(Summary = "Upload one NID photo (max 3 MB, JPG/PNG/WebP)")]
    public async Task<IActionResult> UploadPhoto(IFormFile file, CancellationToken ct)
    {
        var saved = await UploadSecurityHelper.SaveValidatedImageAsync(file, _env.WebRootPath, _env.ContentRootPath, "kyc", MaxPhotoBytes, ct);
        return Ok(ApiResponse<object>.Success(new { url = _privateFiles.Sign(saved.Url) }));
    }

    [HttpPut]
    [SwaggerOperation(Summary = "Send the NID number with front and back photos for verification")]
    public async Task<IActionResult> Submit([FromBody] SubmitOwnerNidDto dto, CancellationToken ct)
    {
        if (!dto.Consent)
            throw new ValidationException("জমা দেওয়ার আগে সম্মতির ঘরে টিক দিন। / Please agree to how your document is used first.");
        // Only a photo this person just uploaded can be attached, never someone else's path typed by hand.
        if (!_privateFiles.IsValidLink(dto.NidFrontUrl) || !_privateFiles.IsValidLink(dto.NidBackUrl))
            throw new ValidationException("ছবি দুটো আবার আপলোড করুন। / Please upload both photos again.");
        dto.NidFrontUrl = PrivateFiles.GetPath(dto.NidFrontUrl)!;
        dto.NidBackUrl = PrivateFiles.GetPath(dto.NidBackUrl)!;

        var saved = await _service.SubmitNidAsync(User.GetUserId(), dto, ct);
        return Ok(ApiResponse<OwnerVerificationDto>.Success(saved, "NID sent for verification."));
    }
}
