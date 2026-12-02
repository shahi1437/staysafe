using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using StaySpace.Application.Common.Models;
using StaySpace.Application.Features.Search.DTOs;
using StaySpace.Application.Features.Search.Services;
using Swashbuckle.AspNetCore.Annotations;

namespace StaySpace.API.Controllers.Client;

[ApiController]
[AllowAnonymous]
[Route("api/v1/client/[controller]")]
[Produces("application/json")]
public class SearchController : ControllerBase
{
    private readonly ISearchEngineService _searchService;

    public SearchController(ISearchEngineService searchService)
    {
        _searchService = searchService;
    }

    [HttpGet]
    [SwaggerOperation(Summary = "High-speed real-time database search for properties, rooms, and seats")]
    [ProducesResponseType(typeof(ApiResponse<PagedResult<PropertySearchResultDto>>), StatusCodes.Status200OK)]
    public async Task<IActionResult> Search([FromQuery] PropertySearchFilter filter, CancellationToken ct)
    {
        var result = await _searchService.ExecuteSearchAsync(filter, ct);
        return Ok(ApiResponse<PagedResult<PropertySearchResultDto>>.Success(result));
    }
}

