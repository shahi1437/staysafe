using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using StaySpace.Application.Common.Models;
using StaySpace.Application.Features.Assistant.DTOs;
using StaySpace.Application.Features.Assistant.Services;
using Swashbuckle.AspNetCore.Annotations;

namespace StaySpace.API.Controllers.Client;

[ApiController]
[AllowAnonymous]
[EnableRateLimiting("ai")]
[Route("api/v1/client/ai")]
[Produces("application/json")]
public class AiController : ControllerBase
{
    private readonly IAiAssistantService _aiAssistantService;

    public AiController(IAiAssistantService aiAssistantService)
    {
        _aiAssistantService = aiAssistantService;
    }

    [HttpPost("assist")]
    [SwaggerOperation(Summary = "Optional hybrid AI assistant endpoint (returns enabled=false in zero-cost local NLU mode)")]
    [ProducesResponseType(typeof(ApiResponse<AiAssistResponseDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> Assist([FromBody] AiAssistRequestDto dto, CancellationToken ct)
    {
        var result = await _aiAssistantService.AssistAsync(dto, ct);
        return Ok(ApiResponse<AiAssistResponseDto>.Success(result));
    }
}
