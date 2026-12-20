<div align="center">

<img src="docs/preview-hero.png" alt="NekoSeal 猫印：把一句话，锁进秘密。戴着头戴式耳机的奶油色猫咪坐在金黄色的圆形背景前。" width="100%">

**把一句话，锁进秘密。**

一只住在本机的 AES-256-GCM 小封印 —— 输入一句话，它会变成一串 Base64 密文；用同一把钥匙，就能把原文一字不差地带回来。

[![AES-256-GCM](https://img.shields.io/badge/AES--256--GCM-256_bit-ff6f9c?style=flat-square)](#加密设计)
[![依赖为零](https://img.shields.io/badge/dependencies-0-261e29?style=flat-square)](#快速开始)
[![离线可用](https://img.shields.io/badge/offline-ready-82c93d?style=flat-square)](#快速开始)
[![Windows EXE](https://img.shields.io/badge/Windows-x64_EXE-7c5cff?style=flat-square)](desktop/README.md)
[![MIT](https://img.shields.io/badge/license-MIT-ffd15c?style=flat-square)](LICENSE)

</div>

![NekoSeal 桌面端浅色界面：封印台、钥匙圈、实时信封拆解与速查](docs/preview-desktop.png)

## 这是什么

NekoSeal（猫印）是一枚**完全在浏览器里工作**的现代加密工具，也是一张可以带走的密码学小抄。

上一代 NyaCodec 把文字写成三进制猫叫；新版换了名字，也换了底盘：不再逐位把语言包装成“猫语”，而是直接使用真正的加密。界面里的每一个数字、色块、进度条和拆解图，都来自当前这次真实的封印 / 解封结果，不是写死的装饰。

- **真加密，不是换皮编码。** 随机 256-bit 密钥、AES-256-GCM、每次新生成 12 字节 nonce、16 字节认证标签。
- **原文只在本机。** 没有后端、没有账号、没有统计脚本，也不发起任何外部网络请求；六套字体随仓库离线携带，双击 `index.html` 即可使用。
- **钥匙自己管。** 在浏览器里生成 32 字节系统级随机密钥；`raw_key` 只在出生时展示一次，之后钥匙圈只保存不可导出的 `CryptoKey` 和公开指纹。
- **看得懂的密度。** 当前明文对应多少 UTF-8 字节、每个十六进制位、整只信封的 `key_id / nonce / ciphertext / tag` 各占多少字节，全部实时可视化。
- **两种方向、两套皮肤。** 浅色是“封印”，深色是“解封”；方向切换时会保留两边各自的草稿。
- **能出错，也能恢复。** 找错钥匙、改动密文、粘贴截断或非法字符、认证通过但不是合法 UTF-8……每一种失败都有具体解释与下一步动作。

> [!IMPORTANT]
> NekoSeal v1.0 是一个有趣、认真、但对密码学审计保持诚实的本地小工具。它使用浏览器标准 Web Crypto，而不是自创密码算法；但本项目没有经过独立安全审计，不应被当作保管高价值机密或唯一备份的工具。**请把 `raw_key` 抄到安全的地方：钥匙圈丢了它，本机就再也解不开对应密文。**

## 快速开始

### Windows 免安装 EXE

不想打开浏览器？直接下载 **[NekoSeal v1.0.0 · Windows x64](https://github.com/GUNDAM0308/NekoSeal/releases/download/v1.0.0-windows/NekoSeal-v1.0.0-win-x64.exe)**。约 **3.68 MB 的单个原生程序**，无需安装，内嵌完整界面、六套字体和 WebView2 SDK；首次启动把资源释放到 `%LOCALAPPDATA%\NekoSeal`，之后启动和使用都不需要联网。需要 Windows 10/11 x64，以及系统自带的 **Microsoft Edge WebView2 Runtime**（Windows 11 通常已有）。

SHA-256：`603833ba99971714579dc71ebb1af93a14e67dfa6a709c52119ec3504f4dcb3c`。这是**未签名**的个人项目构建，SmartScreen 可能提醒，请先核对哈希。数据位置、重建命令、许可与完整实测见 [桌面版说明](desktop/README.md)。

### 浏览器方式

**方式一：直接打开。** 下载或克隆本仓库，双击 [`index.html`](index.html)。不需要安装、不需要构建，也不依赖网络。已在 Microsoft Edge 中用 `file://` 实际验证，字体、生成钥匙、封印、解封均正常。

**方式二：本地静态服务器。** 如果所用浏览器限制了本地文件，可在项目目录运行：

```bash
python -m http.server 8080
# 然后访问 http://localhost:8080
```

也可以用任意静态服务器托管整个目录。建议使用较新的 Chrome、Edge、Firefox 或 Safari；运行时需要 `crypto.subtle`。本版本以 Microsoft Edge 实机自动化验证，其余现代浏览器未逐一测试。

### 封印一条秘密

1. 打开页面，点击 **生成一把钥匙**；可以点“复制 raw_key”，把它存进密码管理器或离线抄下。
2. 点“我已经抄好了，收进钥匙圈”。弹窗关闭后，`raw_key` 会立即从页面上抹掉。
3. 在封印台写下想藏起来的话，点击中间的圆形锁按钮（或按 `Ctrl + Enter`）。
4. 复制右侧的 Base64 信封，通过任意渠道发出去。对方需要**同一把钥匙的 raw_key**才能在本页解封。

### 解封一封信

打开页面 → 切到 **解封** → 粘贴完整 Base64 信封 → 点击解锁按钮。若信封头部的 `key_id` 在本机钥匙圈里，页面会自动找到它；否则会出现一个一次性输入框，可粘贴对应的 64 位十六进制 `raw_key` 临时解封，不会把它写进钥匙圈。

## 加密设计

```text
明文 text
  │  TextEncoder → UTF-8（拒绝不成对的 UTF-16 代理项，避免悄悄替换成 �）
  ▼
UTF-8 bytes ── AES-256-GCM（每次随机 12 B nonce）──▶ ciphertext || tag
                                                          │
   4 B key_id（大端）  ||  12 B nonce  ||  ciphertext  ||  16 B tag
                                                          │
                                                          ▼
                                        标准 Base64 文本（可含换行/空白粘贴）
```

解码后的信封布局：

| 偏移 | 长度 | 字段 | 含义 |
|---:|---:|---|---|
| `0` | 4 字节 | `key_id` | 大端无符号整数，1–4294967295；只用来在本地钥匙圈里选钥匙，是公开的寻址标签 |
| `4` | 12 字节 | `nonce` | 每次封印都由 `crypto.getRandomValues` 重新生成；同文两次密文不同 |
| `16` | 明文长度 `n` 字节 | `ciphertext` | AES-256-GCM 加密后的 UTF-8 明文字节 |
| `16 + n` | 16 字节 | `tag` | GCM 认证标签；钥匙不对或密文 / 标签被改动，解封就会认证失败 |

整只信封长度恒为 **`4 + 12 + n + 16 = n + 32` 字节**；Base64 后长度为 `4 × ceil((n + 32) / 3)` 个字符。空字符串也会生成一只合法信封（`n = 0`，共 32 字节），解封后得到真正的空字符串，而不是错误。

具体原语：

- **密钥生成**：`crypto.getRandomValues(new Uint8Array(32))`；32 字节 = 256 bit，不能自定义口令或缩短密钥，因此没有弱口令问题，也没有口令派生步骤。
- **导入**：`crypto.subtle.importKey("raw", keyBytes, { name: "AES-GCM" }, extractable, ["encrypt", "decrypt"])`；钥匙圈里 `extractable = false`。
- **加解密**：`crypto.subtle.encrypt/decrypt({ name: "AES-GCM", iv: nonce, tagLength: 128 }, key, …)`；浏览器返回 `ciphertext || tag`，再与 `nonce` 一起打包。
- **指纹**：`SHA-256(raw_key)` 的前 8 字节，以小写十六进制展示，共 16 位；它只是识别标签，不参与加解密。
- **文本**：只做无损 UTF-8 编解码。`TextDecoder` 使用 `fatal: true, ignoreBOM: true`；BOM 会作为普通字符保留，非法 UTF-8 会报错。HTML 文本域的换行会按浏览器规范归一为 LF。

这是一套对称加密信封，不是公钥加密，也不是密码管理器。知道 `raw_key` 的任何人都能解封；`key_id` 不提供保密性。Base64 只是文本运输包装，不提供额外的保密性。

## 钥匙与本地存储

| 数据 | 存在哪里 | 离开页面后还在吗 |
|---|---|---|
| 钥匙圈条目：`id`、指纹、创建时间、不可导出的 `CryptoKey` | 本机浏览器的 IndexedDB | 在，同一浏览器 / 同一来源可使用 |
| `raw_key`（64 位十六进制） | 只放在生成当下的内存里，供弹窗展示 / 复制 | **不保存**；关掉弹窗立即从页面清除 |
| 封印与解封结果的封皮 `nonce / ciphertext / tag / key_id` | 仅当前页面内存 | 刷新即清空；不会自动保存明文或密文 |
| 当前草稿与钥匙选择偏好 | `sessionStorage` | 当前标签页刷新后仍在；关闭标签页清除 |

几个重要行为：

- **编号永不复用。** 新钥匙的 `id` 从 1 开始单调递增；删除一把钥匙只删掉它，之后即使刷新也不会回收该编号。
- **删除真的不可撤销。** 弹窗会先确认；被删除的钥匙无法再自动解封，只能靠你另外备份的 `raw_key` 恢复。网页不会保存可导出的备份。
- **钥匙圈只露指纹。** 指纹用于区分和展示，不是解密凭据；同一 `raw_key` 重新导入不会有任何后门或找回渠道。
- **IndexedDB 不可用时不冒充持久化。** 页面会明确警告并切换到“仅本次会话”的内存钥匙圈：仍可正常封印 / 解封，但刷新后钥匙必然消失，`raw_key` 请自己备份。
- **不要跨设备搬 IndexedDB。** 要带走的是 `raw_key`；其他设备上的 NekoSeal 粘贴同一份 `raw_key` 即可解封，只需在“找不到钥匙”的输入框里临时粘贴。
- **清站点数据、换浏览器、无痕窗口关闭** 都可能让钥匙圈消失，这是本机存储的正常边界。

## 可视化与界面

<table>
<tr>
<td width="50%"><img src="docs/preview-studio.png" alt="浅色封印台：左侧明文，右侧 Base64 信封"></td>
<td width="50%"><img src="docs/preview-mobile.png" alt="NekoSeal 移动端整页"></td>
</tr>
<tr>
<td colspan="2"><img src="docs/preview-decrypt.png" alt="深色解封台：粘贴密文后还原原文，拆解当前信封"></td>
</tr>
</table>

- **猫印工作台。** 左侧输入、右侧结果，中间的猫爪按钮是唯一的主动作；状态栏始终显示“实时编译 · 4 bit / 字节”或校验结果。提供 4 条示例、清空、复制、方向 tab，并在 `Ctrl + Enter` 时执行当前方向的操作。
- **钥匙圈。** 展示所有钥匙的编号、指纹、算法与创建时间；可以生成、切换当前封印钥匙、取下。一次性 `raw_key` 弹窗会显示 8 组方便抄写的十六进制，带焦点陷阱；点关闭、确认按钮或背景都会立即抹掉页面上的 `raw_key`，并在关闭后给出明确提示。
- **实时信封。** 每次封印或解封都会根据真实信封画出长度比例的 `ID | N | C | T` 段带、四张字段卡片、十六进制摘要，以及三个步骤：UTF-8 字节 → AES-GCM 封皮 → Base64 信封。空输入尚未生成信封时，这里也会如实说明。
- **速查小抄。** 四层信封尺寸、三条使用提醒，以及 `BASE64 / TOO_SHORT / KEY_MISSING / AUTH_FAILED` 等失败时的对号入座解释。
- **两套主题。** 浅色奶油纸张 + 粉 / 黄 / 青印章，深色紫墨底 + 亮粉 / 薄荷高光；切换方向时同步切换主题、标题、提示语和示例语气。
- **响应式 & 无障碍。** 1440 → 1280 → 1024 → 768 → 430 → 390 → 360 像素视口验证无横向溢出；工作台在窄屏纵向堆叠，弹窗可在小屏内部滚动。主要控件使用原生 `<button>`，表单有可访问名称，装饰图标对辅助技术隐藏，支持跳至正文与 `Esc` 关闭弹窗。

### 错误也可读

只要不是“解封成功”，右侧就不会冒充结果：它会变成一块带图标的说明面板，按原因给出下一步动作，并让复制按钮保持禁用。常见情况：

| 你看到的 | 真正发生了什么 | 可以怎么办 |
|---|---|---|
| “这封信的 key_id 是 #999，但本机钥匙圈里没有它” | Base64 解码成功、长度够，但本机没找到对应 `CryptoKey` | 输入封信时用过的 `raw_key` 临时解封；或确认是否选错了来源 / 清过站点数据 |
| `AUTH_FAILED` / “认证失败” | GCM 标签不匹配：钥匙错了，或 `nonce/ciphertext/tag` 被改过 | 检查钥匙编号；试试原始备份 `raw_key`；不要继续使用被改动的信封 |
| “Base64 信封看起来不完整” | 非法字符、长度不足、填充不对或非规范 Base64 | 重新复制完整密文；允许粘贴带换行和空格的文本 |
| “认证通过了，但解出来的字节不是合法 UTF-8” | 有人用正确钥匙封了任意字节，而非本页能表示的文本 | 确认发送方 / 钥匙来源；NekoSeal 只处理文本 |
| “有不成对的 UTF-16 代理项” | 明文含孤立代理项，无法无损转成 UTF-8 | 去掉异常字符后重试；它会在加密前被拒绝，而不是悄悄变成 `�` |

错误不会自动套用当前 UI 中不存在的结果；当方向、输入或钥匙变化时，过期的结果与拆解图也会立即失效。

## 项目结构

```text
nekoseal/
├─ index.html                 静态页面与所有内联猫猫 / 锁 / 图标 SVG
├─ assets/
│  ├─ styles.css              两套主题、响应式布局、动效与可访问性样式
│  ├─ seal.js                 加密核心（UMD，可在浏览器和 Node 里使用）
│  ├─ vault.js                钥匙圈：IndexedDB / 会话内存回退、CSPRNG、不可导出密钥
│  ├─ app.js                  UI 状态机、方向 / 主题、实时信封可视化、弹窗与复制
│  ├─ favicon.svg             粉红猫印图标
│  └─ fonts/                  随仓库携带的 woff2 字体及各自 OFL 许可证
├─ docs/                      README 使用的真实页面截图
├─ desktop/                   Windows 桌面版（win-x64 EXE + C# 外壳 / 构建脚本 / 说明）
├─ tests/core.test.mjs        零依赖测试：Node OpenSSL 独立对照 + 边界向量
├─ LICENSE                    MIT（项目代码）
└─ README.md
```

网页版没有打包器、没有 `package.json`、没有运行时第三方依赖。`assets/seal.js` 暴露全局 `NekoSeal`，也可 `require()`；UI 测试与文档截图均由真实浏览器产生。Windows 版仅额外内嵌了 Microsoft WebView2 SDK 的托管 / 原生包装组件，不改变密码学与界面代码。

## 测试与验证

仓库自带核心测试只需要 Node.js（使用内置 `node:assert` 与 OpenSSL，无需安装任何包）：

```bash
node tests/core.test.mjs
```

覆盖范围包括：

- `key_id` 大端打包 / 解包与上下界、最短信封、空明文信封；
- Node `crypto` OpenSSL AES-256-GCM 独立加密 → `NekoSeal.decryptText` 解出的互操作；
- `NekoSeal.encryptText` → Node OpenSSL 独立解密的互操作；
- 每次随机 `nonce`、同明文不同密文、指纹稳定性、`raw_key` 规范格式与大小写 / 空白；
- 篡改 nonce / ciphertext / tag、换错钥匙、截断、非规范 Base64、非法 UTF-8；
- 未配对代理项拒绝、BOM 保留、NUL、emoji（含 ZWJ 序列）、一万个汉字的多字节文本；
- 40 轮随机 Unicode 文本与 OpenSSL 双向互操作。

当前版本实测结果：

| 验证 | 结果 |
|---|---|
| 核心单元 / 互操作测试 `node tests/core.test.mjs` | **200 项通过** |
| 真实浏览器端到端（Edge headless，真实 Web Crypto + IndexedDB，UI 全流程） | **237 项通过**：空串、随机 nonce、首次钥匙弹窗与焦点陷阱、复制、raw_key / 错钥匙 / 篡改 / 截断 / 非法 UTF-8、表单边界、方向切换、删除与刷新持久化、控制台零报错 |
| 响应式、无障碍与降级（1440–360 px 七档、移动弹窗、IndexedDB 不可用会话回退） | **59 项通过**，无横向溢出 |
| 完全离线的 `file://` 打开（Edge） | 通过：六套字体加载、生成钥匙、封印、解封还原 |
| Windows 单文件 EXE（WebView2 实际进程，独立数据目录） | **88 项通过**：真实加解密、Windows 剪贴板、认证失败、未知钥匙、`raw_key` 回退、**彻底重启进程后持久钥匙仍能解封** |

浏览器与桌面进程的端到端脚本依赖本地 Playwright 运行环境，未作为零依赖单元测试随仓库分发；上表是发布前的实测记录。桌面版测试把一个只有 EXE 的副本放入隔离目录，以独立 `NEKOSEAL_DATA_DIR` 启动，并在结束一轮后关闭整个进程再重开验证 IndexedDB 中的不可导出 `CryptoKey`。欢迎用更多浏览器与真机补充验证。

## 安全边界与已知取舍

- **这是对称信封，不是登录、云同步或密码库。** 同一把钥匙既能加密也能解密，页面并不知道谁拥有它。请通过可信渠道分配密钥，不要把 `raw_key` 与密文放在同一公开消息里。
- **本机 XSS / 恶意扩展 / 被篡改的页面脚本** 仍可能读取页面里出现过的明文、`raw_key` 或调用 Web Crypto。离线单页减少了网络攻击面，但不能代替设备安全。
- **浏览器存储不是备份。** 无痕模式、清理站点数据、换域名 / 端口 / 浏览器、硬件故障都会让 IndexedDB 不可用。NekoSeal 把这件事直接写在界面上，而不是等出事才说。
- **认证标签边界。** `key_id` 不参与 GCM 认证，只是寻址提示；它被改了会导致自动解封选错钥匙而失败，但不会泄露明文。真正的完整性保护作用于 `nonce/ciphertext/tag`。如果使用原始 `raw_key`，程序不会把未认证的头部编号当成“已验证钥匙身份”。
- **GCM nonce 来自 CSPRNG，不是计数器。** 每把钥匙每次随机 12 字节；对随机 96-bit nonce，生日碰撞概率在正常使用规模下可忽略。不要在其他程序中把同一钥匙 / nonce 对复用到别的消息。
- **完整性 vs. 可用性。** 密文被改通常报 `AUTH_FAILED`；信封被截短或编码错误会报解析错误；它们都不返回半截明文。
- **文本输入边界。** 浏览器文本域会把换行统一为 LF，并且不能表示任意字节。需要封二进制或其他字符编码时请使用适合的工具，而不是把二进制硬塞进这里。
- **版本状态。** v1.0 的线上格式限定在上述 4 + 12 + n + 16 布局；将来若升级格式，应通过新的 `key_id` / 版本字段或单独工具保持兼容，而不是悄悄改变既有信封含义。

## 致谢与字体

NekoSeal 的猫猫、头戴式耳机、钥匙与锁等 SVG 插画均为本页内联手绘路径，延续前作 NyaCodec 的手账贴纸气质。

界面字体均以当地托管，许可证随附于 [`assets/fonts/licenses/`](assets/fonts/licenses/)：

- **ZCOOL KuaiLe**（站酷快乐体）— 中文大标题，SIL Open Font License 1.1
- **ZCOOL QingKe HuangYou**（站酷庆科黄油体）— 深色主题高密度标题 / 密文展示，SIL Open Font License 1.1
- **Fredoka** — 英文字标与数字，SIL Open Font License 1.1
- **Space Mono** — 指纹、十六进制、标签，SIL Open Font License 1.1

Windows 桌面包内嵌的 Microsoft WebView2 SDK（`1.0.4402.50`）遵循其 BSD 风格再分发许可；许可与第三方声明随附于 [`desktop/licenses/`](desktop/licenses/)。运行时 WebView2 Runtime 由用户系统提供，不随 EXE 捆绑。

## 许可

项目代码与原创插画以 [MIT License](LICENSE) 发布。字体文件遵循各自的 SIL Open Font License 1.1，Microsoft WebView2 SDK 组件遵循其随附许可（详见对应许可证原文）。

---

<div align="center">
<sub>NekoSeal v1.0 · 把一句话锁进秘密，再用同一把钥匙一字不差地带回来。</sub>
</div>
