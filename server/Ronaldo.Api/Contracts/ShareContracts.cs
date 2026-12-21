namespace Ronaldo.Api.Contracts;

public record AddShareRequest(string Email);


/// <summary>Một người được chia sẻ (hiện cho chủ deadline).</summary>
public record ShareRecipientResponse(Guid UserId, string Email, string Name);


/// <summary>Deadline người khác chia sẻ cho mình.</summary>
public record SharedDeadlineResponse(DeadlineResponse Deadline, string OwnerName);
