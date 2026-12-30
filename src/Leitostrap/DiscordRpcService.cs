using System.Diagnostics;
using System.IO.Pipes;
using System.Text;
using System.Text.Json;

namespace Leitostrap;

public sealed class DiscordRpcService : IDisposable
{
    private const string ClientId = "1477025781522759721";
    public const string LeitostrapLogoUrl = "https://cdn.discordapp.com/app-icons/1477025781522759721/bec718a2be84b2e93356bfc5530c9920.png?size=512";
    public const string RobloxLogoUrl = "https://upload.wikimedia.org/wikipedia/commons/thumb/3/3a/Roblox_player_icon_black.svg/500px-Roblox_player_icon_black.svg.png";

    private readonly object _gate = new();
    private NamedPipeClientStream? _pipe;
    private bool _handshakeSent;
    private bool _disposed;
    private bool _enabled = true;
    private readonly long _startEpochSeconds = DateTimeOffset.UtcNow.ToUnixTimeSeconds();
    private readonly System.Threading.Timer _reconnectTimer;

    private string _lastDetails = "Active in Home";
    private string _lastState = "FFlags Imported: 0";
    private string _lastImage = LeitostrapLogoUrl;
    private string _lastImageText = "Leitostrap V8.0.1";
    private string _lastSmallImage = "";
    private string _lastSmallText = "";
    private bool _showTimestamp = true;
    private bool _hasActivity;

    public DiscordRpcService()
    {
        _reconnectTimer = new System.Threading.Timer(_ => EnsureConnectedAndResend(), null, 3000, 10000);
    }

    public void Configure(bool enabled, bool showTimestamp)
    {
        lock (_gate)
        {
            var changed = _enabled != enabled || _showTimestamp != showTimestamp;
            _enabled = enabled;
            _showTimestamp = showTimestamp;
            if (!_enabled)
            {
                ClosePipe();
                return;
            }
            if (changed && _hasActivity)
            {
                SendActivityLocked();
            }
        }
    }

    public void UpdateActivity(string details, string state, string? largeImageUrl = null, string? largeText = null, string? smallImageUrl = null, string? smallText = null)
    {
        lock (_gate)
        {
            _lastDetails = string.IsNullOrWhiteSpace(details) ? "Leitostrap" : details;
            _lastState = state ?? "";
            _lastImage = largeImageUrl ?? "";
            _lastImageText = string.IsNullOrWhiteSpace(largeText) ? "Leitostrap V8.0.1" : largeText;
            _lastSmallImage = smallImageUrl ?? "";
            _lastSmallText = smallText ?? "";
            _hasActivity = true;

            if (!_enabled || _disposed) return;
            SendActivityLocked();
        }
    }

    private void EnsureConnectedAndResend()
    {
        lock (_gate)
        {
            if (_disposed || !_enabled) return;
            if (_pipe is null || !_pipe.IsConnected)
            {
                if (ConnectPipeLocked() && _hasActivity)
                {
                    SendActivityLocked();
                }
            }
        }
    }

    private bool ConnectPipeLocked()
    {
        ClosePipe();
        for (int i = 0; i < 10; i++)
        {
            try
            {
                var client = new NamedPipeClientStream(".", $"discord-ipc-{i}", PipeDirection.InOut, PipeOptions.Asynchronous);
                client.Connect(80);
                _pipe = client;
                _handshakeSent = false;
                var handshake = JsonSerializer.Serialize(new { v = 1, client_id = ClientId });
                WriteFrameLocked(0, handshake);
                _handshakeSent = true;
                DrainIncomingLocked();
                return true;
            }
            catch
            {
                ClosePipe();
            }
        }
        return false;
    }

    private void SendActivityLocked()
    {
        try
        {
            if (_pipe is null || !_pipe.IsConnected || !_handshakeSent)
            {
                if (!ConnectPipeLocked()) return;
            }

            var activity = new Dictionary<string, object>
            {
                ["details"] = _lastDetails,
                ["state"] = _lastState,
                ["instance"] = false
            };

            if (!string.IsNullOrWhiteSpace(_lastImage) || !string.IsNullOrWhiteSpace(_lastSmallImage))
            {
                var assets = new Dictionary<string, string>();
                if (!string.IsNullOrWhiteSpace(_lastImage))
                {
                    assets["large_image"] = _lastImage;
                    assets["large_text"] = _lastImageText;
                }
                if (!string.IsNullOrWhiteSpace(_lastSmallImage))
                {
                    assets["small_image"] = _lastSmallImage;
                    if (!string.IsNullOrWhiteSpace(_lastSmallText)) assets["small_text"] = _lastSmallText;
                }
                activity["assets"] = assets;
            }

            if (_showTimestamp)
            {
                activity["timestamps"] = new Dictionary<string, long>
                {
                    ["start"] = _startEpochSeconds
                };
            }

            var payload = JsonSerializer.Serialize(new
            {
                cmd = "SET_ACTIVITY",
                args = new
                {
                    pid = Environment.ProcessId,
                    activity
                },
                nonce = Guid.NewGuid().ToString("N")
            });

            WriteFrameLocked(1, payload);
            DrainIncomingLocked();
        }
        catch
        {
            ClosePipe();
        }
    }

    private void WriteFrameLocked(int opcode, string json)
    {
        if (_pipe is null || !_pipe.IsConnected) return;
        var jsonBytes = Encoding.UTF8.GetBytes(json);
        var packet = new byte[8 + jsonBytes.Length];
        BitConverter.GetBytes(opcode).CopyTo(packet, 0);
        BitConverter.GetBytes(jsonBytes.Length).CopyTo(packet, 4);
        Buffer.BlockCopy(jsonBytes, 0, packet, 8, jsonBytes.Length);
        _pipe.Write(packet, 0, packet.Length);
        _pipe.Flush();
    }

    private void DrainIncomingLocked()
    {
        try
        {
            if (_pipe is null || !_pipe.IsConnected) return;
            var header = new byte[8];
            var readTask = _pipe.ReadAsync(header, 0, 8);
            if (!readTask.Wait(40)) return;
            if (readTask.Result < 8) return;
            var len = BitConverter.ToInt32(header, 4);
            if (len > 0 && len < 65536)
            {
                var buf = new byte[len];
                _ = _pipe.ReadAsync(buf, 0, len).Wait(40);
            }
        }
        catch
        {
        }
    }

    private void ClosePipe()
    {
        _handshakeSent = false;
        try { _pipe?.Dispose(); } catch { }
        _pipe = null;
    }

    public void Dispose()
    {
        lock (_gate)
        {
            if (_disposed) return;
            _disposed = true;
            try { _reconnectTimer.Dispose(); } catch { }
            ClosePipe();
        }
    }
}
