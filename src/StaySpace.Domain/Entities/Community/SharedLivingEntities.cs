using StaySpace.Domain.Common;

namespace StaySpace.Domain.Entities.Community;

/// <summary>People who do not know each other yet and want to rent one home together.</summary>
public class HomeGroup : BaseEntity
{
    public Guid CreatorId { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Area { get; set; } = string.Empty;
    public string City { get; set; } = string.Empty;
    /// <summary>Male | Female | Family</summary>
    public string ForWhom { get; set; } = "Male";
    public int Size { get; set; } = 3;
    /// <summary>The most each person can pay.</summary>
    public decimal MaxShare { get; set; }
    public string MoveInMonth { get; set; } = string.Empty;
    /// <summary>The home the group is voting on.</summary>
    public Guid? PropertyId { get; set; }
    /// <summary>Open | Sent | Closed</summary>
    public string Status { get; set; } = "Open";
}

public class HomeGroupMember : BaseEntity
{
    public Guid GroupId { get; set; }
    public Guid UserId { get; set; }
    /// <summary>The home this person has agreed to. Choosing another home asks everybody again.</summary>
    public Guid? AgreedPropertyId { get; set; }
}

public class SeatSwap : BaseEntity
{
    public Guid UserId { get; set; }
    public Guid PropertyId { get; set; }
    public string WantArea { get; set; } = string.Empty;
    public string Note { get; set; } = string.Empty;
    /// <summary>Open | Agreed | Closed</summary>
    public string Status { get; set; } = "Open";
}

public class SeatSwapRequest : BaseEntity
{
    public Guid FromSwapId { get; set; }
    public Guid ToSwapId { get; set; }
    /// <summary>Pending | Accepted | Declined</summary>
    public string Status { get; set; } = "Pending";
}

/// <summary>Somebody far away asks a verified person nearby to look at a home and film it.</summary>
public class VisitBuddyRequest : BaseEntity
{
    public Guid UserId { get; set; }
    public Guid PropertyId { get; set; }
    public decimal Reward { get; set; }
    public string Note { get; set; } = string.Empty;
    public Guid? BuddyId { get; set; }
    public string VideoUrl { get; set; } = string.Empty;
    public string Report { get; set; } = string.Empty;
    /// <summary>Open | Taken | Done | Closed</summary>
    public string Status { get; set; } = "Open";
}

/// <summary>A private link to a tenant's own rent record.</summary>
public class TenantCard : BaseEntity
{
    public Guid UserId { get; set; }
    public string Token { get; set; } = string.Empty;
}

/// <summary>What living there is really like, told by somebody who lives there. 1 is bad, 3 is good.</summary>
public class HomeReality : BaseEntity
{
    public Guid PropertyId { get; set; }
    public Guid UserId { get; set; }
    public int Water { get; set; }
    public int Power { get; set; }
    public int Rain { get; set; }
    public int Quiet { get; set; }
    public int Network { get; set; }
}

/// <summary>A photo of a room on the day of moving in or out.</summary>
public class HandoverPhoto : BaseEntity
{
    public Guid PropertyId { get; set; }
    public Guid TenantId { get; set; }
    public Guid AuthorId { get; set; }
    /// <summary>In | Out</summary>
    public string Stage { get; set; } = "In";
    public string Room { get; set; } = string.Empty;
    public string Url { get; set; } = string.Empty;
}

public class MeterReading : BaseEntity
{
    public Guid PropertyId { get; set; }
    public Guid TenantId { get; set; }
    /// <summary>"yyyy-MM"</summary>
    public string Month { get; set; } = string.Empty;
    public decimal Previous { get; set; }
    public decimal Current { get; set; }
    public decimal UnitPrice { get; set; }
    /// <summary>Set once, when the amount went into the month's bill.</summary>
    public Guid? InvoiceId { get; set; }
}

public class MessDuty : BaseEntity
{
    public Guid MessId { get; set; }
    public Guid MemberId { get; set; }
    public string Day { get; set; } = string.Empty;
}
