using StaySpace.Application.Common.Models;
using StaySpace.Application.Features.Search.DTOs;

namespace StaySpace.Application.Features.Search.Services;

public interface ISearchEngineService
{
    Task<PagedResult<PropertySearchResultDto>> ExecuteSearchAsync(PropertySearchFilter filter, CancellationToken cancellationToken = default);
}

