namespace StaySpace.Application.Features.Household.DTOs;

public record HomeRequestInput(string? Area, string? City, string? Kind, string? ForWhom, decimal MaxRent, string? MoveInMonth, string? Note);
public record HomeOfferInput(Guid PropertyId, string? Message);
public record HomeOfferDto(Guid PropertyId, string PropertyTitle, string Area, decimal Rent, string? Photo, string OwnerName, string Message, DateTime CreatedAt);
public record HomeRequestDto(Guid Id, string FirstName, string Area, string City, string Kind, string ForWhom, decimal MaxRent, string MoveInMonth,
    string Note, string Status, DateTime CreatedAt, bool IsMine, int OfferCount, List<HomeOfferDto> Offers);

public record ComingHomeDto(Guid PropertyId, string Title, string Area, string City, string PropertyType, string GenderTarget, decimal Rent, string? Photo,
    string FreeFrom, bool FreeNow, int Waiting, bool IWait);

public record HouseRulesDto(string Bachelors, string Guests, string Cooking, string Pets, string Smoking, string? GateClosesAt, string? Note);
public record RentChangeDto(decimal OldRent, decimal NewRent, DateTime ChangedAt);
public record HomeFactsDto(HouseRulesDto? Rules, List<RentChangeDto> RentChanges);

public record MyHomeDto(Guid Id, string Title, string Address, bool IsOwner);
public record HomeLogInput(string? Day, string? Title, decimal Cost, string? PaidBy);
public record HomeLogDto(Guid Id, string Day, string Title, decimal Cost, string PaidBy, string AuthorName, bool CanDelete);
public record HomeNoticeInput(string? Title, string? Body, int Days);
public record HomeNoticeDto(Guid Id, string Title, string Body, DateTime CreatedAt, DateTime EndsAt, bool CanDelete);
public record HomeBoardDto(List<HomeNoticeDto> Notices, List<HomeLogDto> Log, HouseRulesDto? Rules);

public record FamilyHomeDto(string Title, string Area, string City, bool OwnerVerified, string RentStatus);
public record FamilyViewDto(string FirstName, string Month, List<FamilyHomeDto> Homes);

public record MovePlanDto(string MoveDate, List<string> DoneTasks);
public record MovePostInput(string? Kind, string? Title, string? Area, string? ToArea, string? Day, decimal Price);
public record MovePostDto(Guid Id, string Kind, string Title, string Area, string ToArea, string Day, decimal Price, string FirstName, DateTime CreatedAt, bool IsMine, bool IAsked);
