using System.Net;
using System.Net.Sockets;
using System.Text;

namespace Leitostrap;

public sealed class StaticServer : IDisposable
{
    private static readonly Dictionary<string, string> MimeTypes = new(StringComparer.OrdinalIgnoreCase)
    {
        [".html"] = "text/html",
        [".css"] = "text/css",
        [".js"] = "text/javascript",
        [".json"] = "application/json",
        [".png"] = "image/png",
        [".jpg"] = "image/jpeg",
        [".jpeg"] = "image/jpeg",
        [".svg"] = "image/svg+xml",
        [".ico"] = "image/x-icon",
        [".webp"] = "image/webp",
        [".woff2"] = "font/woff2",
        [".woff"] = "font/woff",
        [".ttf"] = "font/ttf",
        [".txt"] = "text/plain",
        [".xml"] = "application/xml",
    };

    private readonly object _gate = new();
    private readonly string _root;
    private TcpListener? _listener;
    private bool _disposed;

    public StaticServer(string rootDirectory)
    {
        _root = Path.TrimEndingDirectorySeparator(Path.GetFullPath(rootDirectory));
    }

    public int Port { get; private set; }

    public void Start()
    {
        lock (_gate)
        {
            if (_disposed || _listener is not null)
            {
                return;
            }

            // Reuse the port from the last run so the WebView2 origin (and with it
            // every localStorage key) stays identical between launches.
            var preferred = AppPaths.ReadWebPort();
            var candidates = new List<int>();
            if (preferred > 0)
            {
                for (var offset = 0; offset < 8; offset++)
                {
                    candidates.Add(preferred + offset);
                }
            }
            candidates.Add(0);

            foreach (var candidate in candidates)
            {
                TcpListener? listener = null;
                try
                {
                    listener = new TcpListener(IPAddress.Loopback, candidate);
                    listener.Start();
                    var boundListener = listener;
                    _listener = boundListener;
                    Port = ((IPEndPoint)boundListener.LocalEndpoint).Port;
                    var thread = new Thread(() => AcceptLoop(boundListener));
                    thread.IsBackground = true;
                    thread.Name = "Leitostrap.StaticServer";
                    thread.Start();

                    // Persist the port we actually got: first run, an ephemeral
                    // fallback, or the preferred port itself.
                    if (preferred == 0 || Port == preferred || candidate == 0)
                    {
                        try { AppPaths.WriteWebPort(Port); } catch { }
                    }
                    return;
                }
                catch
                {
                    try
                    {
                        listener?.Stop();
                    }
                    catch
                    {
                    }

                    _listener = null;
                    Port = 0;
                }
            }
        }
    }

    public void Dispose()
    {
        lock (_gate)
        {
            if (_disposed)
            {
                return;
            }

            _disposed = true;
            try
            {
                _listener?.Stop();
            }
            catch
            {
            }

            _listener = null;
        }
    }

    private void AcceptLoop(TcpListener listener)
    {
        while (true)
        {
            TcpClient client;
            try
            {
                client = listener.AcceptTcpClient();
            }
            catch (SocketException)
            {
                return;
            }
            catch (ObjectDisposedException)
            {
                return;
            }
            catch (InvalidOperationException)
            {
                return;
            }
            catch (Exception)
            {
                return;
            }

            _ = Task.Run(() => HandleClient(client));
        }
    }

    private void HandleClient(TcpClient client)
    {
        using (client)
        {
            try
            {
                client.NoDelay = true;
                using var stream = client.GetStream();
                using var reader = new StreamReader(stream, new UTF8Encoding(false), false, 4096, true);
                var requestLine = reader.ReadLine();
                if (string.IsNullOrWhiteSpace(requestLine))
                {
                    return;
                }

                string? headerLine;
                do
                {
                    headerLine = reader.ReadLine();
                }
                while (!string.IsNullOrEmpty(headerLine));

                var parts = requestLine.Split(' ', StringSplitOptions.RemoveEmptyEntries);
                if (parts.Length < 2)
                {
                    WriteStatus(stream, "400 Bad Request", "Bad request");
                    return;
                }

                var method = parts[0];
                var target = parts[1];
                var isGet = string.Equals(method, "GET", StringComparison.OrdinalIgnoreCase);
                var isHead = string.Equals(method, "HEAD", StringComparison.OrdinalIgnoreCase);
                if (!isGet && !isHead)
                {
                    WriteStatus(stream, "405 Method Not Allowed", "Method not allowed");
                    return;
                }

                var filePath = ResolvePath(target);
                if (filePath is null || !File.Exists(filePath))
                {
                    WriteStatus(stream, "404 Not Found", "Not found");
                    return;
                }

                var info = new FileInfo(filePath);
                var contentType = GetContentType(filePath);
                var header = $"HTTP/1.1 200 OK\r\nContent-Type: {contentType}\r\nContent-Length: {info.Length}\r\nConnection: close\r\nCache-Control: no-store\r\nX-Content-Type-Options: nosniff\r\n\r\n";
                var headerBytes = Encoding.ASCII.GetBytes(header);
                stream.Write(headerBytes, 0, headerBytes.Length);
                if (isHead)
                {
                    stream.Flush();
                    return;
                }

                using var file = new FileStream(filePath, FileMode.Open, FileAccess.Read, FileShare.ReadWrite);
                var buffer = new byte[81920];
                int read;
                while ((read = file.Read(buffer, 0, buffer.Length)) > 0)
                {
                    stream.Write(buffer, 0, read);
                }

                stream.Flush();
            }
            catch (IOException)
            {
            }
            catch (ObjectDisposedException)
            {
            }
            catch (SocketException)
            {
            }
            catch (Exception)
            {
            }
        }
    }

    private string? ResolvePath(string target)
    {
        var path = target;
        var queryIndex = path.IndexOf('?');
        if (queryIndex >= 0)
        {
            path = path[..queryIndex];
        }

        var fragmentIndex = path.IndexOf('#');
        if (fragmentIndex >= 0)
        {
            path = path[..fragmentIndex];
        }

        path = Uri.UnescapeDataString(path);
        if (path.Length == 0 || path == "/")
        {
            path = "/index.html";
        }

        if (path.IndexOf('\0') >= 0)
        {
            return null;
        }

        path = path.Replace('/', Path.DirectorySeparatorChar);
        path = path.TrimStart(Path.DirectorySeparatorChar);
        if (path.Length == 0)
        {
            path = "index.html";
        }

        var combined = Path.GetFullPath(Path.Combine(_root, path));
        var rootWithSeparator = _root.EndsWith(Path.DirectorySeparatorChar) ? _root : _root + Path.DirectorySeparatorChar;
        if (combined.Equals(_root, StringComparison.OrdinalIgnoreCase) || combined.StartsWith(rootWithSeparator, StringComparison.OrdinalIgnoreCase))
        {
            return combined;
        }

        return null;
    }

    private static string GetContentType(string path)
    {
        var extension = Path.GetExtension(path);
        if (!string.IsNullOrEmpty(extension) && MimeTypes.TryGetValue(extension, out var contentType))
        {
            return contentType;
        }

        return "application/octet-stream";
    }

    private static void WriteStatus(Stream stream, string status, string message)
    {
        var body = Encoding.UTF8.GetBytes(message);
        var header = $"HTTP/1.1 {status}\r\nContent-Type: text/plain\r\nContent-Length: {body.Length}\r\nConnection: close\r\nCache-Control: no-store\r\nX-Content-Type-Options: nosniff\r\n\r\n";
        var headerBytes = Encoding.ASCII.GetBytes(header);
        stream.Write(headerBytes, 0, headerBytes.Length);
        stream.Write(body, 0, body.Length);
        stream.Flush();
    }
}
