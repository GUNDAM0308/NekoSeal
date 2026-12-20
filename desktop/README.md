# NekoSeal 猫印 · Windows 桌面版

把网页版 NekoSeal 装进一个真正的 Windows 窗口：**一个 3.68 MB 的原生 EXE**，不用开浏览器、不用本地服务器、不用安装 Node.js 或 Python，也不带 Electron。

> **下载：** [NekoSeal v1.0.0 · Windows x64](https://github.com/GUNDAM0308/NekoSeal/releases/download/v1.0.0-windows/NekoSeal-v1.0.0-win-x64.exe)
> **SHA-256：** `603833ba99971714579dc71ebb1af93a14e67dfa6a709c52119ec3504f4dcb3c`

## 它是什么

`NekoSeal.exe` 是一个很薄的 C# WinForms 外壳，里面打包了完整的 v1.0 网页界面和 WebView2 SDK：

```text
NekoSeal.exe（单文件，无旁置 DLL）
├─ WinForms 窗口 + 应用图标 + DPI/PerMonitorV2 清单
├─ 内嵌网页：index.html、styles.css、seal.js、vault.js、app.js、SVG、六套字体
├─ 内嵌托管 WebView2 SDK（Core + WinForms）
└─ 内嵌 x64 原生 WebView2Loader
```

首次启动时，程序把网页和 loader 释放到自己的用户数据目录，再用 `https://nekoseal.local` 这个虚拟安全来源加载。因此 Web Crypto、随机数、剪贴板和 IndexedDB 都和 HTTPS 网页版一样工作；**页面本身仍然完全离线，所有资源都从 EXE 内的嵌入资源读取。**

界面、格式与浏览器版完全相同：AES-256-GCM、256-bit 随机钥匙、一次性 `raw_key` 备份、钥匙圈指纹、实时信封拆解、深浅主题。详见[项目主 README](../README.md)。

## 运行要求

| 项目 | 要求 |
|---|---|
| 系统 | Windows 10 / 11 x64 |
| 运行时 | .NET Framework 4.8（Windows 10 1903+ / Windows 11 通常已自带） |
| 网页引擎 | Microsoft Edge WebView2 Runtime（Windows 11 通常已自带；旧版 Windows 10 可能需要安装） |
| 权限 | 普通用户权限即可，不需要管理员、不写注册表、不安装服务 |
| 网络 | 启动与使用不需要网络；只有点击外链时才会交给默认浏览器 |

如果缺少 WebView2 Runtime，程序会给出明确的中文提示和官方下载地址，然后退出，不会静默失败。

> [!NOTE]
> 当前 EXE **没有代码签名证书**。从互联网下载未签名程序时，Windows SmartScreen 可能显示“Windows 已保护你的电脑”；请先用下面的 SHA-256 核对文件，再决定是否运行。此版本是个人项目构建，不冒充受信任发行商签名。

## 使用

1. 下载 `NekoSeal-v1.0.0-win-x64.exe`，核对 SHA-256。
2. 双击运行。无需解压或安装，放在任意文件夹即可。
3. 第一次封印会自动生成钥匙 #1，并弹出只出现一次的 `raw_key` 备份窗口；**请先抄到安全的地方**，再点“我已经抄好了，收进钥匙圈”。
4. 和网页版一样输入明文、复制 Base64 信封；解封时切到深色“解封”，粘贴信封并点击猫印按钮。

### 数据在哪里

桌面版使用独立的本地来源，因此钥匙圈与浏览器里的网页版**不会自动共享**；需要搬钥匙时，请用 `raw_key` 临时解封或重新导入。

| 内容 | 位置 |
|---|---|
| 应用数据根目录 | `%LOCALAPPDATA%\NekoSeal` |
| 从 EXE 解出的网页（1.0.0） | `%LOCALAPPDATA%\NekoSeal\app\1.0.0` |
| 从 EXE 解出的 WebView2Loader | `%LOCALAPPDATA%\NekoSeal\runtime\webview2-1.0.4402.50` |
| IndexedDB 钥匙圈（不可导出 `CryptoKey`、指纹） | `%LOCALAPPDATA%\NekoSeal\WebView2` |

不保存明文、密文草稿或 `raw_key` 备份；关闭一次性弹窗后 `raw_key` 从界面清除。卸载时关闭程序，手动删除 `%LOCALAPPDATA%\NekoSeal` 即可；**删除前请确认已备份 `raw_key`，站点数据删掉后钥匙无法恢复。**

便携或隔离测试可通过环境变量覆盖数据根目录：

```powershell
$env:NEKOSEAL_DATA_DIR = 'D:\NekoSeal-Portable'
.\NekoSeal.exe
```

## 实测记录

发布前在隔离数据目录中，对一个**独立复制的单文件 EXE** 通过 WebView2 DevTools 端点做了真实桌面进程端到端测试：

| 验证 | 结果 |
|---|---|
| 打包 EXE 在全新数据目录启动、加载内嵌界面 | 通过：窗口标题、页面标题、字体、安全上下文、IndexedDB 均正常 |
| 单文件隔离运行（单独复制 EXE，无旁置 DLL） | 通过：自动释放内嵌资源并正常呈现完整界面 |
| 首次封印 / raw_key 弹窗 / 指纹 / 剪贴板 / nonce 随机化 / 复制密文 | 通过 |
| 桌面端实际解封中文 + emoji 明文，以及 Windows 剪贴板回读 | 通过，无损还原 |
| 单比特篡改标签、未知 key_id、非法 raw_key、一次性 raw_key 回退 | 全部给出正确错误或恢复路径，认证失败不泄露半截明文 |
| 关闭整个 EXE 进程后重新启动，再用已保存的钥匙解封重启前的信封 | 通过：证明 `CryptoKey` 真正持久化在独立的 WebView2 profile，且无需 `raw_key` |
| 资源与网络边界 | 重载期间资源均来自 `https://nekoseal.local` 的嵌入文件，无外部请求；`raw_key` 未进入 IndexedDB 或重载后的 DOM |
| 自动化断言总数 | **88 项通过**（首轮 72 项 + 完全重启后 16 项） |

同版本的网页端另有 200 项核心 / OpenSSL 互操作测试、237 项浏览器 E2E 和 59 项响应式 / 无障碍 / 降级测试全部通过。EXE 测试使用本机安装的 WebView2 Runtime `159.0.4402.72`；没有在每一代 Windows 上逐一实机安装验证。

### 构建信息

- 版本：`1.0.0`（FileVersion `1.0.0.0`，ProductVersion `1.0.0+windows-exe`）
- 文件大小：`3,683,328` 字节
- SHA-256：`603833ba99971714579dc71ebb1af93a14e67dfa6a709c52119ec3504f4dcb3c`
- WebView2 SDK：`1.0.4402.50`（仅作为原生包装组件，不改变 NekoSeal 的密码学实现）
- 最低权限：`asInvoker`，DWM DPI 感知 PerMonitorV2
- 已禁用：页面内 DevTools、状态栏、自动填充、密码保存、内置错误页
- 外链只允许 `http/https` 且交给系统默认浏览器打开；虚拟主机映射使用 `DenyCors`

## 从源码重新构建

需要 Windows、.NET Framework 4.x 自带的 `csc.exe`，以及一次下载 WebView2 SDK 的网络（产物缓存后可离线重复构建）。不需要安装完整 Visual Studio 或 .NET SDK。

```powershell
cd nekoseal
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\desktop\build.ps1
```

脚本会：

1. 下载 NuGet 包 `Microsoft.Web.WebView2.1.0.4402.50.nupkg` 到 `desktop\.build`（被 `.gitignore` 排除），解压并解除 DLL 的 Mark-of-the-Web；
2. 用系统 `csc.exe` 编译 `desktop\src\Program.cs` 与 `AssemblyInfo.cs`；
3. 将两个托管 WebView2 DLL、原生 loader、网页与字体作为资源嵌入；
4. 输出 `desktop\dist\NekoSeal.exe` 与 `desktop\dist\NekoSeal.exe.sha256`。

清理并重建：`.\desktop\build.ps1 -Clean`。
如果本机 PowerShell 执行策略拦截脚本，请保留上面的 `-ExecutionPolicy Bypass`（仅本次进程生效）。

构建结果应为表中的文件大小和哈希；若源码有改动，哈希会变化，以新生成的 `NekoSeal.exe.sha256` 为准并同步更新本页与 Release 说明。

## 目录

```text
desktop/
├─ README.md                    本文件
├─ build.ps1                    固定版本 SDK 下载 + csc 编译 + 内嵌资源
├─ assets/NekoSeal.ico          由网页 favicon 渲染的 256px Windows 图标
├─ src/
│  ├─ Program.cs                WinForms + WebView2 外壳、资源释放、虚拟安全来源
│  ├─ AssemblyInfo.cs           程序集与版本信息
│  └─ app.manifest              普通权限、DPI、Windows 10/11 兼容性
├─ licenses/
│  ├─ WebView2-LICENSE.txt      Microsoft WebView2 SDK 再分发许可
│  └─ WebView2-NOTICE.txt       SDK 随附第三方声明
└─ dist/
   ├─ NekoSeal.exe              已构建的 Windows x64 免安装程序
   └─ NekoSeal.exe.sha256       对应校验值
```

## 已知边界

- **依赖系统 WebView2 Runtime**：不是自带 Chromium 的 Electron 程序，因此体积很小；代价是极旧的 Windows 10 可能需要先安装免费 Runtime。
- **未签名**：SmartScreen 可能警告，本仓库没有伪造证书；请核对发布页的 SHA-256。
- **仅 Windows x64**：没有 ARM64 或 32 位构建。
- **安全边界与网页版相同**：AES-256-GCM + 本机不可导出钥匙是认真的，但项目未经过独立密码学审计；不要把它当唯一备份或高保密等级密码库。丢失 `raw_key` 且数据目录损坏 / 被删除时，密文无法恢复。
- **数据不自动同步**：桌面版与网页端的 IndexedDB 属于不同 profile；迁移靠 `raw_key`。
- 原生外壳不发起业务网络请求，也不收集遥测；页面的外链由系统默认浏览器打开。

## 许可

桌面外壳源码与原创资源沿用项目 [MIT License](../LICENSE)。内嵌的 Microsoft WebView2 SDK 组件按 Microsoft 的 BSD 风格许可再分发，许可与第三方声明原文见 [`licenses/`](licenses/)。WebView2 Runtime 本身由用户系统提供，不随 EXE 捆绑。
