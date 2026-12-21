using System.Collections.Concurrent;
using Ronaldo.Api.Data;
using Ronaldo.Api.Services.Push;

namespace Ronaldo.Api.Tests;

/// <summary>
/// Thay cho bộ gửi thật: không gửi gì ra ngoài, chỉ ghi lại để test kiểm tra.
/// IsConfigured = false để vòng lặp chạy ngầm của ReminderService không tự chạy trong lúc test;
/// test tự gọi RunOnceAsync với thời điểm mình chọn.
/// </summary>
public class FakePushSender : IPushNotificationSender
{
    public ConcurrentQueue<(Guid userId, PushMessage message)> SentMessages { get; } = new();

    public bool IsConfigured => false;


    public Task<PushSendResult> SendToUserAsync(AppDbContext db, Guid userId, PushMessage message, CancellationToken cancellationToken = default)
    {
        SentMessages.Enqueue((userId, message));

        return Task.FromResult(new PushSendResult(1, []));
    }


    public List<PushMessage> MessagesFor(Guid userId)
    {
        return SentMessages.Where(sent => sent.userId == userId).Select(sent => sent.message).ToList();
    }
}
