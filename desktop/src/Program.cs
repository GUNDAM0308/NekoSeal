using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Reflection;
using System.Runtime.CompilerServices;
using System.Threading;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace NekoSeal.Desktop
{
    internal static class Program
    {
        internal const string AppVersion = "1.0.0";
        private const string VirtualHost = "nekoseal.local";
        private const string WebResourcePrefix = "NekoSeal.Web.";

        [STAThread]
        private static void Main(string[] args)
        {
            // The WebView2 managed assemblies travel inside this executable.
            // Hook resolution before the JIT needs any WebView2 type.
            AppDomain.CurrentDomain.AssemblyResolve += ResolveEmbeddedAssembly;
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            Application.SetUnhandledExceptionMode(UnhandledExceptionMode.CatchException);
            Application.ThreadException += delegate(object sender, ThreadExceptionEventArgs e)
            {
                ShowFailure(e.Exception);
            };

            try
            {
                Launch();
            }
            catch (Exception ex)
            {
                ShowFailure(ex);
            }
        }

        private static Assembly ResolveEmbeddedAssembly(object sender, ResolveEventArgs args)
        {
            string name = new AssemblyName(args.Name).Name;
            if (name != "Microsoft.Web.WebView2.Core" && name != "Microsoft.Web.WebView2.WinForms")
            {
                return null;
            }

            using (Stream stream = Assembly.GetExecutingAssembly().GetManifestResourceStream("NekoSeal.Lib." + name + ".dll"))
            {
                if (stream == null)
                {
                    return null;
                }

                return Assembly.Load(ReadAll(stream));
            }
        }

        [MethodImpl(MethodImplOptions.NoInlining)]
        private static void Launch()
        {
            string dataRoot = ResolveDataRoot();
            string webRoot = ExtractWebAssets(dataRoot);
            string loaderPath = ExtractNativeLoader(dataRoot);

            // Point the managed SDK at the loader extracted from this exe.
            CoreWebView2Environment.SetLoaderDllFolderPath(Path.GetDirectoryName(loaderPath));
            Application.Run(new MainForm(dataRoot, webRoot));
        }

        private static string ResolveDataRoot()
        {
            // NEKOSEAL_DATA_DIR is an optional override for testing or portable setups.
            string root = Environment.GetEnvironmentVariable("NEKOSEAL_DATA_DIR");
            if (string.IsNullOrWhiteSpace(root))
            {
                root = Path.Combine(
                    Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                    "NekoSeal");
            }

            root = Path.GetFullPath(root);
            Directory.CreateDirectory(root);
            return root;
        }

        private static string ExtractWebAssets(string dataRoot)
        {
            string webRoot = Path.Combine(dataRoot, "app", AppVersion);
            Directory.CreateDirectory(webRoot);

            Assembly assembly = Assembly.GetExecutingAssembly();
            foreach (string name in assembly.GetManifestResourceNames())
            {
                if (!name.StartsWith(WebResourcePrefix, StringComparison.Ordinal))
                {
                    continue;
                }

                string relative = name.Substring(WebResourcePrefix.Length);
                string destination = webRoot;
                foreach (string part in relative.Split(new char[] { '~' }, StringSplitOptions.RemoveEmptyEntries))
                {
                    destination = Path.Combine(destination, part);
                }

                ExtractResource(assembly, name, destination);
            }

            return webRoot;
        }

        private static string ExtractNativeLoader(string dataRoot)
        {
            string loaderPath = Path.Combine(dataRoot, "runtime", "webview2-1.0.4402.50", "WebView2Loader.dll");
            ExtractResource(Assembly.GetExecutingAssembly(), "NekoSeal.Native.WebView2Loader.dll", loaderPath);
            return loaderPath;
        }

        private static void ExtractResource(Assembly assembly, string resourceName, string destination)
        {
            Directory.CreateDirectory(Path.GetDirectoryName(destination));
            using (Stream source = assembly.GetManifestResourceStream(resourceName))
            {
                if (source == null)
                {
                    throw new InvalidOperationException("Missing embedded resource: " + resourceName);
                }

                if (File.Exists(destination) && new FileInfo(destination).Length == source.Length)
                {
                    return;
                }

                string temporary = destination + "." + Process.GetCurrentProcess().Id + ".tmp";
                using (FileStream target = new FileStream(temporary, FileMode.Create, FileAccess.Write, FileShare.None))
                {
                    source.CopyTo(target);
                }

                if (File.Exists(destination))
                {
                    try
                    {
                        File.Delete(destination);
                    }
                    catch (IOException)
                    {
                        // Another running instance may have the matching file open.
                        // Its length was checked above, so it is already usable.
                        File.Delete(temporary);
                        return;
                    }
                }

                File.Move(temporary, destination);
            }
        }

        private static byte[] ReadAll(Stream stream)
        {
            using (MemoryStream memory = new MemoryStream())
            {
                stream.CopyTo(memory);
                return memory.ToArray();
            }
        }

        private static void ShowFailure(Exception exception)
        {
            string message =
                "NekoSeal 猫印暂时没能打开。\n\n" +
                "桌面版调用系统自带的 Microsoft Edge WebView2 Runtime 来运行离线页面。" +
                "如果这套运行库尚未安装，可从 Microsoft 官网下载：\n" +
                "https://developer.microsoft.com/microsoft-edge/webview2/\n\n" +
                "错误信息：" + (exception == null ? "未知错误" : exception.Message);
            MessageBox.Show(message, "NekoSeal 猫印", MessageBoxButtons.OK, MessageBoxIcon.Error);
        }
    }

    internal sealed class MainForm : Form
    {
        private readonly string dataRoot;
        private readonly string webRoot;
        private readonly Label loadingLabel;
        private readonly WebView2 webView;

        internal MainForm(string dataRoot, string webRoot)
        {
            this.dataRoot = dataRoot;
            this.webRoot = webRoot;

            Text = "NekoSeal 猫印";
            ClientSize = new Size(1440, 960);
            MinimumSize = new Size(960, 640);
            StartPosition = FormStartPosition.CenterScreen;
            BackColor = Color.FromArgb(255, 248, 235);

            try
            {
                Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
            }
            catch
            {
                // The custom icon is cosmetic; the app still opens without it.
            }

            loadingLabel = new Label();
            loadingLabel.Dock = DockStyle.Fill;
            loadingLabel.TextAlign = ContentAlignment.MiddleCenter;
            loadingLabel.ForeColor = Color.FromArgb(67, 48, 62);
            loadingLabel.BackColor = BackColor;
            loadingLabel.Font = new Font("Microsoft YaHei UI", 18F, FontStyle.Bold);
            loadingLabel.Text = "NekoSeal 猫印\n\n正在整理信封…";
            loadingLabel.TabStop = false;

            webView = new WebView2();
            webView.Dock = DockStyle.Fill;
            webView.Visible = false;

            Controls.Add(webView);
            Controls.Add(loadingLabel);
            Shown += OnShown;
            FormClosed += OnFormClosed;
        }

        private async void OnShown(object sender, EventArgs e)
        {
            try
            {
                string userDataFolder = Path.Combine(dataRoot, "WebView2");
                Directory.CreateDirectory(userDataFolder);
                CoreWebView2Environment environment =
                    await CoreWebView2Environment.CreateAsync(null, userDataFolder, null);
                await webView.EnsureCoreWebView2Async(environment);

                CoreWebView2 core = webView.CoreWebView2;
                core.Settings.AreDevToolsEnabled = false;
                core.Settings.IsStatusBarEnabled = false;
                core.Settings.IsGeneralAutofillEnabled = false;
                core.Settings.IsPasswordAutosaveEnabled = false;
                core.Settings.IsBuiltInErrorPageEnabled = false;

                // Serve the embedded page from a private secure origin. This keeps
                // Web Crypto in a secure context and gives IndexedDB a stable origin.
                core.SetVirtualHostNameToFolderMapping(
                    "nekoseal.local",
                    webRoot,
                    CoreWebView2HostResourceAccessKind.DenyCors);
                core.NewWindowRequested += OnNewWindowRequested;
                core.NavigationCompleted += OnNavigationCompleted;
                core.Navigate("https://nekoseal.local/index.html");
            }
            catch (Exception ex)
            {
                loadingLabel.Text = "没能启动内置页面。\n\n请确认已安装 Microsoft Edge WebView2 Runtime。";
                MessageBox.Show(
                    this,
                    "没能打开 NekoSeal 猫印。\n\n" +
                    "桌面版需要系统已安装 Microsoft Edge WebView2 Runtime（Windows 11 通常已自带）。\n" +
                    "可从以下页面免费安装后重试：\n" +
                    "https://developer.microsoft.com/microsoft-edge/webview2/\n\n" +
                    "错误信息：" + ex.Message,
                    "NekoSeal 猫印",
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Error);
                Close();
            }
        }

        private void OnNavigationCompleted(object sender, CoreWebView2NavigationCompletedEventArgs e)
        {
            if (e.IsSuccess)
            {
                loadingLabel.Visible = false;
                webView.Visible = true;
                webView.BringToFront();
                webView.Focus();
                return;
            }

            loadingLabel.Text = "页面加载没有完成。\n\n请关闭窗口后重新打开 NekoSeal。";
        }

        private void OnNewWindowRequested(object sender, CoreWebView2NewWindowRequestedEventArgs e)
        {
            // Links that ask for a new window open in the user's default browser.
            e.Handled = true;
            Uri uri;
            if (Uri.TryCreate(e.Uri, UriKind.Absolute, out uri) &&
                (uri.Scheme == Uri.UriSchemeHttps || uri.Scheme == Uri.UriSchemeHttp))
            {
                try
                {
                    Process.Start(new ProcessStartInfo(uri.AbsoluteUri) { UseShellExecute = true });
                }
                catch
                {
                    // Opening an external browser is optional and must not break the app.
                }
            }
        }

        private void OnFormClosed(object sender, FormClosedEventArgs e)
        {
            webView.Dispose();
        }
    }
}
