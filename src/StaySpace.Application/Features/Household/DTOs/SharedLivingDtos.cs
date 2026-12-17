namespace StaySpace.Application.Features.Household.DTOs;

public record HomeGroupInput(string? Title, string? Area, string? City, string? ForWhom, int Size, decimal MaxShare, string? MoveInMonth);
public record HomeGroupMemberDto(string FirstName, bool Agreed, bool IsMe);
public record HomeGroupDto(Guid Id, string Title, string Area, string City, string ForWhom, int Size, decimal MaxShare, string MoveInMonth, string Status,
    Guid? PropertyId, string? PropertyTitle, decimal? PropertyRent, bool IsMember, bool IsCreator, List<HomeGroupMemberDto> Members);
public record ChooseHomeInput(Guid PropertyId);

public record SeatSwapInput(Guid PropertyId, string? WantArea, string? Note);
public record SeatSwapAskDto(Guid RequestId, string FirstName, Guid PropertyId, string Title, string Area, decimal Rent, string Status);
public record SeatSwapDto(Guid Id, string FirstName, Guid PropertyId, string Title, string Area, decimal Rent, string WantArea, string Note, string Status,
    bool IsMine, bool IAsked, List<SeatSwapAskDto> Asks);

public record BuddyInput(Guid PropertyId, decimal Reward, string? Note);
public record BuddyReportInput(string? VideoUrl, string? Report);
public record BuddyDto(Guid Id, Guid PropertyId, string Title, string Area, decimal Reward, string Note, string FirstName, string Status, string? BuddyName,
    string VideoUrl, string Report, bool IsMine, bool IAmBuddy);
public record BuddyBoardDto(bool CanHelp, List<BuddyDto> Requests);

public record TenantCardDto(string FirstName, bool IdentityChecked, DateTime MemberSince, int HomesLivedIn, int BillsPaid, int BillsOnTime, int BillsLate, int BillsOpen);
public record TenantCardStateDto(TenantCardDto Card, string? Token);

public record HomeRealityInput(int Water, int Power, int Rain, int Quiet, int Network);
public record HomeRealityDto(int People, double? Water, double? Power, double? Rain, double? Quiet, double? Network);

public class HandoverPhotoDto
{
    public Guid Id { get; set; }
    public Guid TenantId { get; set; }
    public string Stage { get; set; } = string.Empty;
    public string Room { get; set; } = string.Empty;
    /// <summary>Signed when it is sent, like every private file.</summary>
    public string Url { get; set; } = string.Empty;
    public string AuthorName { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }
    public bool CanDelete { get; set; }
}

public record HandoverPhotoInput(Guid? TenantId, string? Stage, string? Room, string? Url);
public record ResidentDto(Guid Id, string Name);

public record MeterInput(Guid TenantId, string? Month, decimal Previous, decimal Current, decimal UnitPrice);
public record MeterDto(Guid Id, Guid TenantId, string TenantName, string Month, decimal Previous, decimal Current, decimal UnitPrice, decimal Amount, bool InBill);
public record MeterBoardDto(List<ResidentDto> Residents, List<MeterDto> Readings);

public record MoneyMonthDto(int Month, decimal Billed, decimal Received, decimal Spent);
public record OwnerMoneyDto(int Year, List<MoneyMonthDto> Months);

public record MessDutyInput(string? Day, Guid? MemberId);
public record MessCutoffInput(int? Hour);
public record MessDutyDto(string Day, Guid MemberId);
