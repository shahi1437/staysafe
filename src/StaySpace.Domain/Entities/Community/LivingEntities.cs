using StaySpace.Domain.Common;

namespace StaySpace.Domain.Entities.Community;

/// <summary>A to-let turned round: somebody says what they need, and owners answer.</summary>
public class HomeRequest : BaseEntity
{
    public Guid UserId { get; set; }
    public string Area { get; set; } = string.Empty;
    public string City { get; set; } = string.Empty;
    /// <summary>Seat | Room | Flat</summary>
    public string Kind { get; set; } = "Seat";
    /// <summary>Male | Female | Family</summary>
    public string ForWhom { get; set; } = "Male";
    public decimal MaxRent { get; set; }
    /// <summary>Month of moving in, "yyyy-MM".</summary>
    public string MoveInMonth { get; set; } = string.Empty;
    public string Note { get; set; } = string.Empty;
    /// <summary>Open | Closed</summary>
    public string Status { get; set; } = "Open";
}

public class HomeOffer : BaseEntity
{
    public Guid RequestId { get; set; }
    public Guid OwnerId { get; set; }
    public Guid PropertyId { get; set; }
    public string Message { get; set; } = string.Empty;
}

/// <summary>Somebody who wants to know when a home becomes free.</summary>
public class VacancyWait : BaseEntity
{
    public Guid PropertyId { get; set; }
    public Guid UserId { get; set; }
    public DateTime? NotifiedAt { get; set; }
}

/// <summary>House rules in the owner's own choice. Each answer is Yes | No | Ask.</summary>
public class HouseRules : BaseEntity
{
    public Guid PropertyId { get; set; }
    public string Bachelors { get; set; } = "Ask";
    public string Guests { get; set; } = "Ask";
    public string Cooking { get; set; } = "Ask";
    public string Pets { get; set; } = "Ask";
    public string Smoking { get; set; } = "Ask";
    /// <summary>"HH:mm", or empty when the gate is never locked.</summary>
    public string GateClosesAt { get; set; } = string.Empty;
    public string Note { get; set; } = string.Empty;
}

public class HomeLogEntry : BaseEntity
{
    public Guid PropertyId { get; set; }
    public Guid AuthorId { get; set; }
    /// <summary>"yyyy-MM-dd"</summary>
    public string Day { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public decimal Cost { get; set; }
    /// <summary>Owner | Tenant | Shared</summary>
    public string PaidBy { get; set; } = "Owner";
}

public class HomeNotice : BaseEntity
{
    public Guid PropertyId { get; set; }
    public Guid AuthorId { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Body { get; set; } = string.Empty;
    public DateTime EndsAt { get; set; }
}

public class RentChange : BaseEntity
{
    public Guid PropertyId { get; set; }
    public decimal OldRent { get; set; }
    public decimal NewRent { get; set; }
}

/// <summary>A private link the tenant may give to the family. One per person; a new one replaces the old.</summary>
public class FamilyLink : BaseEntity
{
    public Guid UserId { get; set; }
    public string Token { get; set; } = string.Empty;
}

public class MovePlan : BaseEntity
{
    public Guid UserId { get; set; }
    /// <summary>"yyyy-MM-dd"</summary>
    public string MoveDate { get; set; } = string.Empty;
    /// <summary>Comma separated keys of finished tasks.</summary>
    public string DoneTasks { get; set; } = string.Empty;
    /// <summary>The smallest "days left" already announced.</summary>
    public int RemindedAtDays { get; set; } = 999;
}

/// <summary>Sharing a pick-up van, or selling things that stay behind.</summary>
public class MovePost : BaseEntity
{
    public Guid UserId { get; set; }
    /// <summary>Pickup | Item</summary>
    public string Kind { get; set; } = "Item";
    public string Title { get; set; } = string.Empty;
    public string Area { get; set; } = string.Empty;
    public string ToArea { get; set; } = string.Empty;
    public string Day { get; set; } = string.Empty;
    public decimal Price { get; set; }
    public string Status { get; set; } = "Open";
}

public class MoveInterest : BaseEntity
{
    public Guid PostId { get; set; }
    public Guid UserId { get; set; }
}
