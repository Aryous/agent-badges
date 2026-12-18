<p align="center">
  <img src="assets/banner.png" alt="Agent Badges：Claude Code 和 Codex 的 3D 成就徽章" width="880" />
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/agent-badges"><img src="https://img.shields.io/npm/v/agent-badges?color=e8b45a&label=npm" alt="npm 版本" /></a>
  <a href="https://github.com/Aryous/agent-badges/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/Aryous/agent-badges/ci.yml?branch=main&label=CI" alt="CI 状态" /></a>
  <img src="https://img.shields.io/node/v/agent-badges?color=5b8def" alt="Node.js 版本" />
  <a href="LICENSE"><img src="https://img.shields.io/npm/l/agent-badges?color=8f8b82" alt="MIT 许可" /></a>
  <a href="https://aryous.github.io/agent-badges/demo/?lang=zh"><img src="https://img.shields.io/badge/demo-在线演示-e8b45a" alt="在线演示" /></a>
  <a href="https://github.com/Aryous/agent-badges/stargazers"><img src="https://img.shields.io/github/stars/Aryous/agent-badges?style=flat&color=f0eee6" alt="GitHub stars" /></a>
</p>

<p align="center">
  <a href="README.md">English</a> · <b>简体中文</b> · <a href="https://aryous.github.io/agent-badges/?lang=zh">官网</a> · <a href="https://aryous.github.io/agent-badges/demo/?lang=zh">徽章墙演示</a> · <a href="https://aryous.github.io/agent-badges/year.html?lang=zh">留痕 · 2026</a>
</p>

Agent Badges 用 Claude Code 和 Codex 的本地记录，为你生成一面 **3D 徽章墙**和一本可以离线收藏的年度画册 **《留痕》**。只用过其中一款工具也可以。

**打开徽章墙**，看看最近解锁了什么，离下一枚徽章还有多远。

```bash
npx agent-badges
```

**生成 2026 年的《留痕》**，画册会自动在浏览器中打开。

```bash
npx agent-badges@latest year 2026
```

两条命令都需要 **Node.js 22.15 或更高版本**。日志在本机处理，提示词和代码不会被保存或上传。[隐私说明](#隐私) · [安装插件](#在-claude-code-和-codex-里用) · [命令速查](#快速开始)

## 留痕

[**翻开 2026 示例年册**](https://aryous.github.io/agent-badges/year.html?lang=zh) · 使用合成数据，无需安装。

[![2026 示例年册的开场，日光越过雪峰，河流蜿蜒穿过森林](assets/traces-hero-zh.jpg)](https://aryous.github.io/agent-badges/year.html?lang=zh)

每月的活跃天数和用量勾勒出山脊，连续活跃的日子让林木更密，清晨和深夜的对话改变了天光。往下滚动，穿过徽章环绕的星空，你会在手记封面的纪念币上认出那座山。

<p align="center">
  <a href="https://aryous.github.io/agent-badges/year.html?lang=zh"><img src="assets/traces-orbit-zh.jpg" alt="徽章星环，示例中有 258 天留下了对话" width="32%" /></a>
  <a href="https://aryous.github.io/agent-badges/year.html?lang=zh"><img src="assets/traces-rivers-zh.jpg" alt="合流，两条河流之间的金线标出两款工具都有对话的日子" width="32%" /></a>
  <a href="https://aryous.github.io/agent-badges/year.html?lang=zh"><img src="assets/traces-spread-zh.jpg" alt="翻开的手记，左页是山川版画，右页是十二枚月章" width="32%" /></a>
</p>

每个人翻到的章节会有所不同。在「合流」里，青色的河代表 Codex，金色的河代表 Claude Code。当天和前后各三天的对话越多，河面越宽。金线连起两边都有对话的日子。只用过一款工具，画册就会跳过这一章。

- [装好插件](#在-claude-code-和-codex-里用)后，对 Claude Code 或 Codex 说「**帮我生成一份 2026 年的年度报告**」。说「今年」时，以电脑上的当前年份为准。
- 在**本机徽章墙**的热力图上选好年份和工具，点「留痕」就能预览，喜欢再保存。预览沿用当前记录，无需重新扫描。公开和导出的徽章墙没有这个入口。
- 在**终端**运行上面的年册命令，文件默认保存在 `~/.agent-badges/yearbooks/traces-2026.html`。再次生成时会从 `traces-2026-2.html` 开始编号，保留原件。

**完整的 HTML 请留给自己。** 里面有每日用量、徽章日期，以及按月汇总的时段分布、计划天数和子代理调用次数。想分享风景，点开场右下角的 **Traces**，导出的 PNG 只保留画面、题名和年份。

<details>
<summary><b>回看往年、只看一个工具、读取已有账本或指定文件名</b></summary>

```bash
npx agent-badges@latest year                                    # 最近有记录的一年
npx agent-badges@latest year 2025 --from-ledger                 # 只读已有账本
npx agent-badges@latest year 2026 --brand codex                 # 只看 Codex
npx agent-badges@latest year 2026 --out ./Traces.html --lang zh # 指定新文件和中文
npx agent-badges@latest year --sample                           # 只用合成示例数据
```

`year` 不会更新账本、缓存或徽章进度。来源读取失败时，可用 `--brand` 选择可用工具，或用 `--from-ledger` 仅读取已保存的账本。所选年份没有记录时，命令会停止。早期记录可能只有用量，无法还原对话次数。年历空白也可能是记录缺失。

设置了 `AGENT_BADGES_HOME` 时，画册保存在该目录下的 `yearbooks/`。使用 `--out` 时，请指定尚不存在的 `.html` 文件。加上 `--no-open` 可只保存文件。

</details>

## 主要功能

徽章墙的灵感来自 Apple Watch 的健身徽章。从「最近获得」的展台上选一枚徽章，拖动翻面就能看到背面的刻字。两款工具都用过的话，点顶栏的 Claude Code 或 Codex 图标就能切换收藏。

<p align="center">
  <img src="assets/spin.gif" alt="三枚旋转的徽章：Claude Code 初次相遇、Agent Badges 标志、Codex 初次启动" width="720" />
</p>

- **62 枚徽章。** Claude Code 32 枚，Codex 30 枚，涵盖里程碑、连续使用与习惯、功能探索和节日限定四个系列，其中部分为隐藏成就。分级徽章随进度从铜级升至银级、金级。Token 里程碑另设白金级，最高等级解锁时会获得三款设计中的一款。
- **3D 徽章展示。** three.js 实时渲染徽章的珐琅、抛光金属、拉丝金属、陶瓷、全息和水晶等材质。
- **收藏进度。** 每解锁一枚徽章，全解锁铸币上的马赛克图案就更完整。解锁比例达到 25%、50% 和 75% 时，锡质外圈依次升级为铜、银和金。展台下方还能看到累计 Token 用量、活跃天数、最长连续活跃天数和即将解锁的徽章。
- **年度热力图。** 每个圆点代表一天，颜色越浓，Token 用量越高。双色圆点表示当天两款工具都用过。点一下带金边的圆点，就能打开那天解锁的徽章。在本机徽章墙选好年份和工具后，可以直接预览[《留痕》](#留痕)。
- **年度铸币套装。** 点击热力图底部的拉环，或向上拖动它，就能看到每个活跃月份的 3D 月章。每颗珐琅珠代表一天。以当年 Token 用量最高的月份为基准，月用量达到 25%、50% 和 75% 时，锡质外圈依次升级为铜、银和金。拿起一枚月章，翻到背面就能看到月桂环绕的月份。
- **导出与分享。** 单枚徽章和月章可导出为 2048 像素的 PNG，支持透明或深色背景。分享海报可展示单个工具的收藏，也可并列展示两个工具的收藏。今年的热力图和徽章可以放到 GitHub 个人主页，完整的徽章墙可发布到 GitHub Pages。
- **中英双语。** 徽章墙默认跟随浏览器语言。徽章墙和年册都可以在顶栏切换语言。

徽章墙默认跟随系统主题。点顶栏的日月按钮，可以在[日光](https://aryous.github.io/agent-badges/demo/?lang=zh&theme=light)和[午夜](https://aryous.github.io/agent-badges/demo/?lang=zh&theme=dark)之间切换。

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/screenshot-wall.png" />
  <img src="assets/screenshot-wall-light.png" alt="Claude Code 徽章墙，展示最近获得的徽章、收藏进度和第一排里程碑" />
</picture>

<p align="center">
  <img src="assets/screenshot-proof-set.png" alt="年度铸币套装中有活动的月份已铸成月章，其余月份留有空位" width="49%" />
  <img src="assets/screenshot-medal.png" alt="5 月月章及其 Token 用量、活跃天数和徽章解锁记录" width="49%" />
</p>

<details>
<summary><b>全部徽章</b></summary>

**Claude Code**

![全部 Claude Code 徽章](assets/gallery-claude-code.png)

**Codex**

![全部 Codex 徽章](assets/gallery-codex.png)

`???` 表示尚未解锁的隐藏成就，名称会在解锁后显示。

</details>

## 快速开始

需要 **Node.js 22.15 或更高版本**。CLI 已在 macOS、Windows 和 Linux 上通过安装和运行测试。首次使用时，`npx` 可能提示从 npm 下载安装包。

```bash
npx agent-badges                    # 采集本机使用记录并打开徽章墙
npx agent-badges@latest year 2026   # 生成并打开 2026 年度画册
npx agent-badges collect            # 在终端显示采集结果
npx agent-badges collect --json     # 以 JSON 格式输出采集结果
npx agent-badges export ./my-wall   # 导出可离线查看的徽章墙，包含个人统计及已启用的头像
npx agent-badges publish            # 查看发布计划，确认后更新 GitHub 个人主页
npx agent-badges shelf              # 生成 GitHub 主页图：今年的热力图和已解锁的徽章
npx agent-badges avatar             # 确认后获取 GitHub 头像，用于分享海报
```

| 选项 | 用途 |
| --- | --- |
| `--brand claude-code\|codex` | 选择要查看的工具 |
| `--port <端口>` | 指定本地页面端口，默认 `4747`。端口被占用时自动尝试后续端口 |
| `--no-open` | 只保存年册或启动本机服务，不自动打开浏览器 |
| `--from-ledger` | `year` 只读已有账本，不扫描会话日志 |
| `--sample` | `year` 使用合成示例，不读取个人记录。单独使用，不指定年份、工具或账本 |
| `--json` | 以 JSON 格式输出 `collect` 汇总结果 |
| `--lang en\|zh` | 设置输出语言。终端汇总和年度画册默认跟随系统语言，主页图默认使用英文 |
| `--out <文件>` | 为 `year` 指定新建的 `.html` 文件，或指定 `shelf` 的图片路径（浅色版文件名加 `-light`） |
| `--yes` | 跳过 `publish` 的发布确认或 `avatar` 的头像获取确认 |
| `--remove` | 与 `avatar` 配合使用，删除已保存的头像 |
| `--name <名字>` | 设置主页图和公开徽章墙的显示名称（默认是 GitHub 用户名） |

| 环境变量 | 默认值 |
| --- | --- |
| `AGENT_BADGES_HOME` | `~/.agent-badges`（本地账本、缓存和年册目录） |
| `CLAUDE_CONFIG_DIR` | `~/.claude` |
| `CODEX_HOME` | `~/.codex` |

首次采集会扫描已有的会话记录，耗时取决于记录总量。再次采集时，未改动的 Codex 文件会沿用已缓存的统计。

## 在 Claude Code 和 Codex 里用

装好插件后，可以说「帮我生成一份 2026 年的年度报告」「打开我的 3D 徽章墙」或「看看我的徽章」。如果要把徽章放到 GitHub 个人主页，助手会先列出将公开的数据，等你确认后再发布。

<details>
<summary><b>让编程助手帮你安装技能</b></summary>

```text
请按 https://github.com/Aryous/agent-badges 的中文 README，选择适合当前环境的方式安装 skills/badges 技能。
安装后请用这个技能查询我的本地徽章，告诉我已经解锁了多少枚，以及哪一枚最接近解锁。
如果需要新开会话才能加载技能，请告诉我在新会话中输入什么。
```

</details>

```text
> 看看我的徽章

自上次查询以来，新解锁了「Bash 狂人」。
Claude Code 已解锁 27 / 32 枚徽章。
即将解锁：连接者 2 / 3 · 子代理指挥官 3 / 5 · Token 里程碑 4.8B / 10B。

要打开 3D 徽章墙，还是把徽章放到 GitHub 个人主页？
```

<sub>示例回复，使用演示数据。</sub>

### Claude Code

```text
/plugin install agent-badges --marketplace Aryous/agent-badges
```

较旧版本的 Claude Code 需要先运行 `/plugin marketplace add Aryous/agent-badges` 添加插件市场，再运行 `/plugin install agent-badges@agent-badges` 安装插件。

### Codex

```bash
codex plugin marketplace add Aryous/agent-badges
codex plugin add agent-badges@agent-badges
```

如需单独安装徽章技能，可在 Codex 中输入以下指令。

```text
$skill-installer install https://github.com/Aryous/agent-badges/tree/main/skills/badges
```

安装完成后，新建 Codex 会话即可使用技能。

### 其他 Agent

[`skills/badges`](skills/badges) 采用 [Agent Skills](https://agentskills.io) 目录格式，可复制到其他支持 `SKILL.md` 的 Agent 中。通过命令行集成时，Agent 也可以直接读取 [JSON 输出](#json-输出)。

### 技能调用与权限

- **调用方式。** 可以用自然语言查询，也可以在 Claude Code 中输入 `/agent-badges:badges`。在 Codex 中输入 `$` 后选择 `agent-badges:badges`。单独安装技能时，名称为 `$badges`。
- **查徽章**时运行 `npx -y agent-badges@latest collect --json`，更新本机账本。
- **生成年册**时优先使用本机支持 `year` 的 CLI，缺少或版本过旧时才用 `npx agent-badges@latest`。生成过程不会更新徽章进度。
- **执行权限。** Claude Code 技能预先允许更新本机账本的 `collect` 和不带 `--yes` 的 `publish` 检查。生成年册沿用常规命令权限，实际发布前仍需确认。Codex 在沙箱中运行命令，下载 npm 包或写入 `~/.agent-badges` 时可能需要授权。
- **查询与操作。** Agent 根据命令输出报告徽章名称、解锁日期和进度。打开徽章墙、生成图片或导出网页时，由用户选择是否执行。向 GitHub 主页仓库提交和推送前需要确认。

### JSON 输出

脚本和 Agent 可以通过以下命令获取结构化结果。

```bash
npx agent-badges collect --json --lang zh
```

```json
{
  "home": "/Users/you/.agent-badges",
  "brands": [
    {
      "id": "claude-code",
      "brand": "Claude Code",
      "unlocked": 27,
      "total": 32,
      "newUnlocks": [{ "id": "bash-maniac", "title": "Bash 狂人", "earnedAt": "2025-11-19" }],
      "recent": [{ "id": "anniversary", "title": "一周年", "earnedAt": "2026-03-02" }],
      "nearMiss": [{ "id": "tokens", "title": "Token 里程碑", "current": 48000000, "target": 100000000 }]
    }
  ],
  "failed": []
}
```

- `newUnlocks` 列出自上次运行以来新解锁或升级的徽章，首次运行时为空。分级徽章的 `tier` 可以是 `bronze`、`silver`、`gold` 或 `platinum`。达到最高等级时，该字段记录具体款式（`ivory-gold`、`onyx-gold` 或 `sapphire`）。升级记录带有 `upgrade: true`。
- `recent` 列出最近解锁的徽章，最多三枚。
- `nearMiss` 列出最接近解锁条件的徽章，最多三枚，并给出当前进度和目标值。
- `failed` 列出本次采集失败的工具 ID。失败原因输出到标准错误流（stderr）。全部成功时，该列表为空。
- 结果仅包含本机已安装的工具。使用 `--brand codex` 可限定工具范围，使用 `--lang en` 可输出英文徽章名称。

## 放到 GitHub 个人主页

要在 GitHub 个人主页展示徽章，可以请 Agent「把我的徽章放到 GitHub 主页」，也可以直接运行发布命令。

```bash
npx agent-badges publish --lang zh
```

发布后，个人主页 README 会显示一张主页图：上面是今年的热力图，下面是每个工具已解锁的徽章。点击图片即可打开托管在 GitHub Pages 上的 3D 徽章墙。[个人主页示例](https://github.com/Aryous) · [公开徽章墙示例](https://aryous.github.io/Aryous/)

发布前需要安装 [GitHub CLI（gh）](https://cli.github.com)，并运行 `gh auth login` 登录。工具使用当前登录凭据推送，无需修改 Git 配置。`publish` 会先检查仓库并显示发布计划，默认在确认后执行以下操作。

1. 检查个人主页仓库（`<用户名>/<用户名>`），如尚未创建，则新建公开仓库。
2. 在浏览器中渲染主页图（深色和浅色两版）。
3. 写入公开徽章墙和主页图，并更新主页 README 中 `<!-- agent-badges:start -->` 与 `<!-- agent-badges:end -->` 之间的内容。首次添加时，将该区段追加到 README 末尾。
4. 提交并推送变更，按需启用 GitHub Pages，然后检查页面是否可访问。

再次运行 `publish` 即可更新主页。工具在 `~/.agent-badges/profile/` 维护仓库副本。

**公开数据。** 徽章墙和主页图包含已解锁的徽章、等级、进度和解锁日期，绘制热力图所需的每日 Token 用量和对话轮数，以及每个工具的累计用量。更新时间仅精确到日期。详细账本保存在本机，具体使用时段、工具调用记录和模型名称均不随页面发布。

如果已通过 `npx agent-badges avatar` 启用头像，且头像属于当前发布所用的 GitHub 账号，主页图和分享海报还会显示这个头像。历史版本会保留在主页仓库的 Git 历史中。

**发布条件。** 主页仓库为私有仓库、GitHub Pages 已配置其他发布来源，或仓库根目录已有用户或其他工具维护的 `index.html` 时，`publish` 会停止并说明原因。如果任一工具采集失败，`publish`、`shelf` 和 `profile` 都会停止，以免用不完整的结果覆盖已有文件。

如需自行管理主页仓库，可在该仓库的根目录运行 `npx agent-badges profile .`。命令会在当前目录生成主页图和网页，并输出可加入 README 的引用代码。提交和推送由你自行完成。

### 只生成主页图

```bash
npx agent-badges shelf --out ./agent-badges-shelf.png --lang zh
```

`shelf` 会打开浏览器标签页，用 WebGL 渲染 3D 徽章，保存两张 PNG：午夜蓝珐琅版适配 GitHub 深色主题，象牙珐琅版适配浅色主题（`agent-badges-shelf-light.png`）。图的上半部分是总览：今年的热力图（解锁徽章的日子带金圈），以及每个工具的累计 Token、活跃天数和最长连续天数，旁边是它的全解锁铸币。下半部分每个工具一块陈列板，写着已解锁数和总数，并列出每枚已解锁的徽章、名称和等级。只有在你同意过（`npx agent-badges avatar`）时，图上才会显示 GitHub 用户名和头像；也可以用 `--name` 指定名字。徽章墙上的「GitHub 主页图」按钮可以生成深色版。

生成主页图需要桌面浏览器。在没有浏览器的远程机器上，可以加 `--no-open` 运行，再通过 SSH 端口转发（`ssh -L <端口>:127.0.0.1:<端口>`）在自己电脑的浏览器里打开命令输出的地址。

将以下代码加入主页 README，GitHub 会根据访客的主题显示相应图片。

```html
<picture>
  <source media="(prefers-color-scheme: light)" srcset="./agent-badges-shelf-light.png">
  <img src="./agent-badges-shelf.png" alt="Agent Badges" width="720">
</picture>
```

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: light)" srcset="assets/shelf-example-light.png" />
    <img src="assets/shelf-example.png" alt="主页图示例（示例数据）" width="600" />
  </picture>
</p>

## 隐私

Agent Badges 在本机解析会话记录并计算徽章进度。采集器按字段筛选元数据，对话正文、代码、工具参数和返回结果不会写入账本或缓存。

- **本地运行与联网。** 默认从 `~/.claude` 和 `~/.codex` 读取记录，将结果写入 `~/.agent-badges`。徽章墙仅监听 `127.0.0.1`，只向本机服务请求画册预览。已保存的画册可离线阅读。默认采集和展示无需上传数据。`publish` 会连接 GitHub，`avatar` 会在获得授权后联网获取头像。
- **官网访问统计。** 仅 GitHub Pages 上的 [Agent Badges 官网首页](https://aryous.github.io/agent-badges/?lang=zh)、徽章墙示例和年度画册示例使用 [Cloudflare Web Analytics](https://www.cloudflare.com/web-analytics/)，用于了解访问量、访问来源和页面性能。命令行工具、本地徽章墙、离线导出文件和你发布的个人主页均不含访问统计。
- **保留的字段。** 采集器从日志中提取时间戳、Token 数、工具名称和模式等统计字段。MCP 服务名和 Codex 模型名以哈希值保存。Claude 模型名只保留系列名，如 opus、sonnet、haiku、fable。Codex 以响应编号和筛选后元数据生成本地指纹，避免重复计算归档副本。
- **排除的文件。** Claude Code 采集器不打开 `settings.json`、`.credentials.json`、MCP 配置、`history.jsonl`、`shell-snapshots`、`session-env`、`paste-cache` 和 `file-history`。Codex 采集器不打开 `auth.json`、`config.toml`、`*.env`、`history.jsonl`、`transcription-history.jsonl`、`thread_history*.sqlite`、`logs*.sqlite`、`memories*`、`shell_snapshots` 和 `chatgpt-meetings`。
- **Codex 会话索引。** 采集器以只读方式打开 `state_*.sqlite`，仅查询创建时间、来源、会话类型、模型、推理强度和审批策略六列。标题、首条消息、预览、路径、Git 信息和账号 ID 均不在查询范围内。
- **账本与恢复。** 本地账本保存汇总统计、日期和哈希值。即使原工具清理了旧会话，账本仍保留已获得的徽章。每次更新先写临时文件，再替换账本，并将上一版保留为 `<工具>.ledger.json.bak`。检测到账本损坏时，命令会保留原文件，并给出备份恢复方法。
- **隐私测试。** 测试在模拟的 Claude Code 和 Codex 目录中写入测试密钥、对话文本、路径和会话标题，再执行采集和导出，检查这些内容是否出现在输出中。

在线演示使用示例数据，npm 包不包含个人使用记录。`year`、`export`、`shelf` 和 `profile` 可生成包含个人统计的本地文件。`profile` 与 `publish` 生成的网页采用相同的公开数据范围。[查看公开数据说明](#放到-github-个人主页)

## 统计口径

| 指标 | Claude Code | Codex |
| --- | --- | --- |
| 会话 / 线程 | 按主会话计数，排除子代理会话 | 按用户通过 VS Code、CLI 或 `exec` 发起的线程计数，排除子代理和自动审查线程 |
| Token | 输入、输出、缓存写入和缓存命中之和，口径与 ccusage 一致。包含子代理用量，同一条消息取最完整的记录，仅计一次 | 输入（含缓存命中）与输出之和。同一次响应仅计一次，分叉或子代理线程从父线程复制的记录也仅计一次 |
| 工具调用 | 统计主会话中的工具调用次数 | — |
| 夜猫子 / 早起鸟 | 按用户发送消息的本地时间判定，区间分别为 0 点至 5 点、5 点至 7 点 | 使用相同的时间区间，以用户发起一轮对话的时间为准 |
| 马拉松 | 累计单个会话的活跃时长。相邻记录间隔超过 30 分钟时，该段间隔不计入 | 同左 |
| 连续天数 | 连续有活动记录的天数 | 同左 |
| 协作时长 | 合并所有会话的活跃时段，重叠时间仅计一次。相邻记录间隔超过 30 分钟时，该段间隔不计入 | 同左，仅统计用户发起的线程 |
| 跨日夜战 | 同一会话在 23 点前和次日 2 点后均有活动，期间相邻记录的间隔均不超过 60 分钟 | 同左 |
| 高产日 / 多线并行 | 一天开启 20 个会话 / 同一时刻 3 个会话处于活跃状态，均排除子代理会话 | 同左，仅统计用户发起的线程 |
| 全勤月 | 自然月内每个工作日（周一至周五）均有活动记录 | 同左 |
| 子代理派遣 | 主会话派遣子代理的次数 | 用户发起的线程中调用 `spawn_agent` 的次数 |
| 联网检索 / 文件编辑 | 联网检索统计 `WebSearch` 和 `WebFetch`。文件编辑统计 `Edit`、`MultiEdit`、`Write` 和 `NotebookEdit`。两项均包含子代理调用 | — |
| 节日 | 在 1 月 1 日、农历正月初一、12 月 25 日或 Claude Code 发布日（2 月 24 日）有活动记录 | 节日口径同左，工具发布日为 Codex CLI 发布日（4 月 16 日） |

各工具的徽章定义见 [`src/brands`](src/brands)，统计规则见 `src/data/<工具>-metrics.js`。

## 参与贡献

欢迎通过 Issue 反馈问题，或提交 Pull Request 参与开发。开发环境、目录结构以及新增徽章和工具的步骤见英文[贡献指南](CONTRIBUTING.md)。

在本仓库中新增或重新设计徽章时，可以让编程助手使用贡献者技能 [`add-badge`](.agents/skills/add-badge/SKILL.md)。例如，「为 Codex 新增一枚节日徽章」。技能涵盖徽章设计、解锁规则、示例数据和测试。

## 致谢

- 徽章文字环采用 [Outfit Bold](https://fonts.google.com/specimen/Outfit) 字形，由 `node scripts/build-font.mjs` 提取，遵循 SIL Open Font License 1.1。
- Codex 标志的路径来自 [LobeHub Icons](https://github.com/lobehub/lobe-icons)（MIT）。
- Claude Code 像素角色依据 [Simple Icons](https://simpleicons.org/) 的 Claude Code 图标逐格绘制。
- 3D 场景由 [three.js](https://threejs.org/) 渲染。

## 免责声明

Agent Badges 是独立开发的非官方、非商业项目，与 Anthropic 或 OpenAI 无隶属关系，也未获两家公司的认可或赞助。Claude、Claude Code、Codex 及相关标志的商标权归各自权利人所有，在本项目中仅用于标识徽章对应的工具。MIT 许可适用于项目代码，不包含商标授权。

## 许可

[MIT](LICENSE) © 2026 Aryous
