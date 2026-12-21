using System.Reflection;

namespace Leitostrap;

internal static class Program
{
    [STAThread]
    private static void Main()
    {
        ApplicationConfiguration.Initialize();
        Application.ThreadException += (_, e) => Fail(e.Exception.Message);
        var webRoot = AppPaths.SyncWebRoot(Assembly.GetExecutingAssembly());
        var server = new StaticServer(webRoot);
        server.Start();
        var bootstrap = new BootstrapForm(server);
        bootstrap.LaunchMain += () => LaunchMain(bootstrap, server);
        bootstrap.Cancelled += () => Application.Exit();
        bootstrap.Show();
        Application.Run();
    }

    private static void LaunchMain(Form bootstrap, StaticServer server)
    {
        try
        {
            var main = new MainForm(server);
            main.Show();
            bootstrap.Close();
        }
        catch (Exception ex)
        {
            Fail(ex.Message);
        }
    }

    private static void Fail(string message)
    {
        MessageBox.Show(message, "Leitostrap", MessageBoxButtons.OK, MessageBoxIcon.Error);
        Application.Exit();
    }
}
