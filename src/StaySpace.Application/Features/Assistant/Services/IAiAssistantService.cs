using StaySpace.Application.Features.Assistant.DTOs;

namespace StaySpace.Application.Features.Assistant.Services;

public interface IAiAssistantService
{
    Task<AiAssistResponseDto> AssistAsync(AiAssistRequestDto dto, CancellationToken ct = default);
}
