namespace Ronaldo.Api.Auth;

/// <summary>
/// Cho biết ai đang gửi request. Không đăng nhập thì UserId = Guid.Empty.
/// </summary>
public interface ICurrentUser
{
    Guid UserId { get; }

    bool IsSignedIn { get; }
}

