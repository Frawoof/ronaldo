using System.Collections.Concurrent;
using System.Threading.Channels;

namespace Ronaldo.Api.Services.Realtime;

/// <summary>
/// Báo cho mọi thiết bị đang mở app của một người dùng rằng dữ liệu vừa thay đổi.
/// Mỗi tab / thiết bị đang mở là một "người nghe"; giữ trong bộ nhớ của server.
/// </summary>
public class ChangeNotifier
{
    /// <summary>userId → (listenerId → kênh gửi sự kiện)</summary>
    private readonly ConcurrentDictionary<Guid, ConcurrentDictionary<Guid, Channel<string>>> listenersByUser = new();


    public (Guid listenerId, ChannelReader<string> reader) Subscribe(Guid userId)
    {
        var listenerId = Guid.NewGuid();

        // Chỉ giữ sự kiện mới nhất: tab chậm không làm đầy bộ nhớ, và "đã thay đổi" gửi 1 lần là đủ
        var channel = Channel.CreateBounded<string>(new BoundedChannelOptions(1)
        {
            FullMode = BoundedChannelFullMode.DropOldest,
        });

        var userListeners = listenersByUser.GetOrAdd(userId, _ => new ConcurrentDictionary<Guid, Channel<string>>());
        userListeners[listenerId] = channel;

        return (listenerId, channel.Reader);
    }


    public void Unsubscribe(Guid userId, Guid listenerId)
    {
        if (listenersByUser.TryGetValue(userId, out var userListeners))
        {
            userListeners.TryRemove(listenerId, out _);
        }
    }


    public void NotifyUser(Guid userId, string changeType)
    {
        if (!listenersByUser.TryGetValue(userId, out var userListeners))
        {
            return;
        }

        foreach (var channel in userListeners.Values)
        {
            channel.Writer.TryWrite(changeType);
        }
    }
}
