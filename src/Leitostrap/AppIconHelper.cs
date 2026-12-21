using System.Reflection;
using System.Runtime.InteropServices;

namespace Leitostrap;

internal static class AppIconHelper
{
    private const int WmSetIcon = 0x0080;
    private static readonly IntPtr IconSmall = IntPtr.Zero;
    private static readonly IntPtr IconBig = (IntPtr)1;

    private static Icon? cachedIcon;

    public static Icon? GetAppIcon()
    {
        if (cachedIcon is not null) return cachedIcon;

        try
        {
            var assembly = Assembly.GetExecutingAssembly();
            using var stream = assembly.GetManifestResourceStream("Leitostrap.Assets.LeitostrapXMAS.ico");
            if (stream is not null)
            {
                cachedIcon = new Icon(stream);
                return cachedIcon;
            }
        }
        catch
        {
        }

        try
        {
            var exePath = Environment.ProcessPath;
            if (!string.IsNullOrEmpty(exePath) && File.Exists(exePath))
            {
                cachedIcon = Icon.ExtractAssociatedIcon(exePath);
                return cachedIcon;
            }
        }
        catch
        {
        }

        return null;
    }

    public static void ApplyToForm(Form form)
    {
        var icon = GetAppIcon();
        if (icon is null) return;
        form.Icon = icon;
        form.ShowIcon = true;
        form.ShowInTaskbar = true;
        if (form.IsHandleCreated)
        {
            SendMessage(form.Handle, WmSetIcon, IconSmall, icon.Handle);
            SendMessage(form.Handle, WmSetIcon, IconBig, icon.Handle);
        }
        form.HandleCreated += (_, _) =>
        {
            SendMessage(form.Handle, WmSetIcon, IconSmall, icon.Handle);
            SendMessage(form.Handle, WmSetIcon, IconBig, icon.Handle);
        };
    }

    [DllImport("user32.dll", CharSet = CharSet.Auto)]
    private static extern IntPtr SendMessage(IntPtr hWnd, int msg, IntPtr wParam, IntPtr lParam);
}
