<p align="center">
  <img src="assets/banner.png" alt="Agent Badges: 3D achievement badges for Claude Code and Codex" width="880" />
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/agent-badges"><img src="https://img.shields.io/npm/v/agent-badges?color=e8b45a&label=npm" alt="npm version" /></a>
  <a href="https://github.com/Aryous/agent-badges/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/Aryous/agent-badges/ci.yml?branch=main&label=CI" alt="CI status" /></a>
  <img src="https://img.shields.io/node/v/agent-badges?color=5b8def" alt="Node.js version" />
  <a href="LICENSE"><img src="https://img.shields.io/npm/l/agent-badges?color=8f8b82" alt="MIT license" /></a>
  <a href="https://aryous.github.io/agent-badges/demo/"><img src="https://img.shields.io/badge/demo-live-e8b45a" alt="Live demo" /></a>
  <a href="https://github.com/Aryous/agent-badges/stargazers"><img src="https://img.shields.io/github/stars/Aryous/agent-badges?style=flat&color=f0eee6" alt="GitHub stars" /></a>
</p>

<p align="center">
  <b>English</b> · <a href="README.zh-CN.md">简体中文</a> · <a href="https://aryous.github.io/agent-badges/">Website</a> · <a href="https://aryous.github.io/agent-badges/demo/">Badge wall demo</a> · <a href="https://aryous.github.io/agent-badges/year.html?lang=en">Traces 2026</a>
</p>

Agent Badges turns your local Claude Code and Codex history into a **3D badge wall** and **Traces**, a yearbook you can keep offline. You can use either tool or both.

**Open your badge wall** to see what you’ve earned and how close you are to the next badge.

```bash
npx agent-badges
```

**Make your 2026 yearbook** and open it in your browser.

```bash
npx agent-badges@latest year 2026
```

Both commands need **Node.js 22.15 or later**. They process logs locally without saving or uploading your prompts or code. [Privacy](#privacy) · [Install the plugin](#use-it-in-claude-code-and-codex) · [CLI reference](#quick-start)

## Traces

[**Open the 2026 sample yearbook**](https://aryous.github.io/agent-badges/year.html?lang=en) · Explore a full year of sample data in your browser. No installation needed.

[![A mountain range at sunrise and a winding river on the opening page of the 2026 sample yearbook](assets/traces-hero-en.jpg)](https://aryous.github.io/agent-badges/year.html?lang=en)

Your monthly activity shapes the ridgeline. Longer streaks thicken the forest, and conversations at dawn or late at night change the light. Scroll past the orbiting badges to find the same peaks on the coin set into your journal cover.

<p align="center">
  <a href="https://aryous.github.io/agent-badges/year.html?lang=en"><img src="assets/traces-orbit-en.jpg" alt="Badges orbit a ring marking 258 days of conversation in the sample year" width="32%" /></a>
  <a href="https://aryous.github.io/agent-badges/year.html?lang=en"><img src="assets/traces-rivers-en.jpg" alt="Confluence shows Codex and Claude Code as two rivers linked on days you used both" width="32%" /></a>
  <a href="https://aryous.github.io/agent-badges/year.html?lang=en"><img src="assets/traces-spread-en.jpg" alt="The open journal pairs the mountain print with twelve monthly medals" width="32%" /></a>
</p>

The chapters depend on your records. In **Confluence**, the blue river traces Codex and the gold river traces Claude Code. Each river widens with the number of conversation turns that day and the three days on either side. Gold threads mark days you talked to both tools. If you only used one tool, your book skips this chapter.

- **With the [plugin](#use-it-in-claude-code-and-codex)**, ask “Make my 2026 yearbook.” Asking for “this year” uses your computer’s calendar year.
- **On your local badge wall**, choose a year and tools on the heatmap, then open **Traces**. Preview and save a copy without scanning again. Public and exported walls have no personal yearbook access.
- **From the terminal**, the command above saves `~/.agent-badges/yearbooks/traces-2026.html`. Open it offline anytime. New copies get a number, starting with `traces-2026-2.html`.

**Keep the HTML private.** It contains daily usage, badge dates and monthly summaries of activity by hour, planning and sub-agent calls. To share just the landscape, select **Traces** on the opening page. The PNG contains only the artwork, title and year.

<details>
<summary><b>Other years, one tool, saved records and custom filenames</b></summary>

```bash
npx agent-badges@latest year                                    # latest year with records
npx agent-badges@latest year 2025 --from-ledger                 # saved records only
npx agent-badges@latest year 2026 --brand codex                 # Codex only
npx agent-badges@latest year 2026 --out ./Traces.html --lang en # new file, English
npx agent-badges@latest year --sample                           # synthetic data only
```

`year` leaves your ledger, cache and badge progress unchanged. If a source fails, select a working tool with `--brand` or use `--from-ledger`. If the year has no records, the command stops. Older records may contain usage without conversation counts, and a blank day can mean a missing record.

If you set `AGENT_BADGES_HOME`, look in its `yearbooks/` folder. With `--out`, choose an unused filename ending in `.html`. Add `--no-open` to save without opening a browser.

</details>

## What you get

The badge wall takes its inspiration from Apple Watch awards. Pick a badge from the recent collection and drag it to read the engraving on the back. If you use both tools, switch collections with the Claude Code and Codex icons at the top.

<p align="center">
  <img src="assets/spin.gif" alt="Three badges spinning: Claude Code First Session, the Agent Badges logo, Codex First Thread" width="720" />
</p>

- **62 badges across two tools.** 32 for Claude Code, 30 for Codex: milestones, streaks and habits, features to discover, holidays, and a few hidden ones. Tiered badges level up through bronze, silver and gold (the Token badges add platinum), and the top tier unlocks one of three special designs at random.
- **Real 3D.** Every badge is generated with three.js from a small config: enamel, polished and brushed metal, ceramic, holographic foil, crystal.
- **Collection progress.** Each badge you earn fills in a little more of the mosaic on the completionist coin. Its pewter rim turns bronze at 25%, silver at 50% and gold at 75%. Below your recent awards, you can see your total tokens, active days, longest streak and the badges you’re closest to unlocking.
- **Your year as a heatmap.** Each dot represents one day. The stronger the color, the more tokens you used. A split dot means you used both tools that day. Select a gold ring to open a badge you earned that day. On your local wall, choose a year and tools to preview [Traces](#traces).
- **Monthly medals.** Click the tab at the bottom of the heatmap or drag it upward to reveal a 3D medal for each active month. Each enamel bead marks one day. The rim starts in pewter and turns bronze, silver or gold at 25%, 50% or 75% of the year’s highest monthly token count. Pick up a medal and turn it over to see the month framed by laurels.
- **Sharing.** Export a badge or medal as a 2048 px PNG with a transparent or ink background. Make a poster for one tool or both, add your heatmap and badges to your GitHub profile, or publish your wall to GitHub Pages.
- **English and Chinese.** The wall follows your browser language. You can switch languages in both the wall and the yearbook.

The wall follows your system theme by default. Use the sun and moon button to switch between [Daylight](https://aryous.github.io/agent-badges/demo/?lang=en&theme=light) and [Midnight](https://aryous.github.io/agent-badges/demo/?lang=en&theme=dark).

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/screenshot-wall.png" />
  <img src="assets/screenshot-wall-light.png" alt="Claude Code badge wall showing recent awards, collection progress and the first row of milestones" />
</picture>

<p align="center">
  <img src="assets/screenshot-proof-set.png" alt="A tray of medals for active months, with empty slots for the remaining months" width="49%" />
  <img src="assets/screenshot-medal.png" alt="The May medal opened, with that month's tokens, active days and badges unlocked" width="49%" />
</p>

<details>
<summary><b>All badges</b></summary>

**Claude Code**

![All Claude Code badges](assets/gallery-claude-code.png)

**Codex**

![All Codex badges](assets/gallery-codex.png)

Badges shown as `???` are hidden achievements. They reveal themselves when you earn them.

</details>

## Quick start

Use **Node.js 22.15 or later**. CLI installation and commands are tested on macOS, Windows and Linux. On first use, `npx` may ask to download the package from npm.

```bash
npx agent-badges                    # collect local stats and open your badge wall
npx agent-badges@latest year 2026   # save and open your 2026 yearbook
npx agent-badges collect            # collect only, print a summary in the terminal
npx agent-badges collect --json     # the same summary as JSON
npx agent-badges export ./my-wall   # a static page you can open offline (contains your stats, and your avatar if you opted in)
npx agent-badges publish            # put your badges on your GitHub profile (asks first)
npx agent-badges shelf              # an image for your GitHub profile: this year's heatmap and your badges
npx agent-badges avatar             # show your GitHub avatar on the share poster (asks first)
```

| Option | |
| --- | --- |
| `--brand claude-code\|codex` | Only one tool |
| `--port <n>` | Local page port (default 4747; the next free one if taken) |
| `--no-open` | Don't open the browser |
| `--from-ledger` | Read saved ledgers only, without scanning logs (`year`) |
| `--sample` | Use synthetic data only (`year`). Omit the year, `--brand` and `--from-ledger`. |
| `--json` | Print the summary as JSON (`collect`) |
| `--lang en\|zh` | Language of the summary, yearbook and profile image. The summary and yearbook follow your system by default. The image defaults to English. |
| `--out <file>` | A new `.html` file for `year`, or the image path for `shelf` (the light version gets `-light`) |
| `--yes` | `publish`: go ahead without asking (only after you've seen the plan). `avatar`: fetch without asking |
| `--remove` | `avatar`: delete the saved avatar and stop showing it |
| `--name <name>` | Name on the profile image and the public badge wall (defaults to your GitHub username) |

| Environment variable | Default |
| --- | --- |
| `AGENT_BADGES_HOME` | `~/.agent-badges` (ledgers, cache and yearbooks) |
| `CLAUDE_CONFIG_DIR` | `~/.claude` |
| `CODEX_HOME` | `~/.codex` |

The first collection scans available session logs, which can take a while if you have gigabytes of Codex history. Later collections reuse cached counts for unchanged Codex files.

## Use it in Claude Code and Codex

Once the plugin is installed, try “Make my 2026 yearbook,” “Open my 3D badge wall,” or “What did I unlock recently?” If you ask to put badges on your GitHub profile, your agent shows what would become public and waits for confirmation.

<details>
<summary><b>Ask your coding agent to install the skill</b></summary>

```text
Follow the README at https://github.com/Aryous/agent-badges to install the skills/badges skill for my current environment.
Then use the skill to check my local badges. Tell me how many I've unlocked and which badge I'm closest to earning.
If I need to start a new session to load the skill, tell me what to ask in that session.
```

</details>

```text
> check my badges

New since last time: Bash Maniac.
Claude Code: 27 / 32 unlocked.
Almost there: MCP Connector 2 / 3 · Subagent Commander 3 / 5 · 10B Tokens 4.8B / 10B.

Want me to open the 3D badge wall, or put your badges on your GitHub profile?
```

<sub>An example reply, made from sample data.</sub>

### Claude Code

```text
/plugin install agent-badges --marketplace Aryous/agent-badges
```

On older versions, add the marketplace first with `/plugin marketplace add Aryous/agent-badges`, then run `/plugin install agent-badges@agent-badges`.

### Codex

```bash
codex plugin marketplace add Aryous/agent-badges
codex plugin add agent-badges@agent-badges
```

To install just the skill without the plugin, ask Codex:

```text
$skill-installer install https://github.com/Aryous/agent-badges/tree/main/skills/badges
```

Start a new Codex session afterwards so it picks up the skill.

### Other agents

The skill is a plain [Agent Skills](https://agentskills.io) folder, [`skills/badges`](skills/badges). Copy it into any agent that reads `SKILL.md` files, or have your agent call the CLI directly and read its [JSON output](#json-output).

### What the skill does

- **Calling it.** Just ask about your badges. To call it by hand, run `/agent-badges:badges` in Claude Code, or type `$` and pick `agent-badges:badges` in Codex (`$badges` if you installed only the skill).
- **Badge checks** run `npx -y agent-badges@latest collect --json` and update the local ledger.
- **Yearbooks** use an installed CLI that supports `year`, falling back to `npx agent-badges@latest` if needed. Generating a book leaves your badge progress unchanged.
- **Permissions.** The Claude Code skill pre-approves `collect`, which updates the local ledger, and the `publish` check without `--yes`. Generating a yearbook uses your usual command permissions. Publishing still requires confirmation. In Codex, the sandbox may request approval to download the npm package or write to `~/.agent-badges`.
- **No guessing.** The agent only reports what the CLI prints and never makes up badges, dates or numbers. Opening the badge wall, making a profile image or exporting a page are offered, not done on its own, and it asks before committing or pushing your profile repository.

### JSON output

For scripts, or for agents without the skill:

```bash
npx agent-badges collect --json --lang en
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
      "newUnlocks": [{ "id": "bash-maniac", "title": "Bash Maniac", "earnedAt": "2025-11-19" }],
      "recent": [{ "id": "anniversary", "title": "One Year", "earnedAt": "2026-03-02" }],
      "nearMiss": [{ "id": "tokens", "title": "100M Tokens", "current": 48000000, "target": 100000000 }]
    }
  ],
  "failed": []
}
```

- `newUnlocks`: badges earned since the previous run, empty on the first run. Tiered badges also carry `tier` (`bronze`, `silver`, `gold`, `platinum`, or at the top tier the design you got: `ivory-gold`, `onyx-gold`, `sapphire`) and `upgrade: true` when they moved up a tier.
- `recent`: the three most recently earned badges.
- `nearMiss`: up to three badges closest to unlocking.
- `failed`: ids of tools whose stats couldn't be collected this run (for example a damaged ledger), empty when all went well. The reason is printed on stderr.
- A tool that isn't installed is left out. Use `--brand codex` for one tool and `--lang zh` for Chinese titles.

## Show it on your GitHub profile

Ask your agent to "put my badges on my GitHub profile", or run:

```bash
npx agent-badges publish
```

Your profile shows this year's heatmap and the badges you've unlocked with each tool, and clicking the image opens your 3D badge wall on GitHub Pages. See it live: [github.com/Aryous](https://github.com/Aryous) → [aryous.github.io/Aryous](https://aryous.github.io/Aryous/).

It checks everything and prints a plan first. Once you confirm, it:

1. creates your profile repository (`<you>/<you>`, public) if you don't have one;
2. renders the profile image in a browser tab (dark and light versions);
3. writes the public badge wall and the image, and adds the image to your README between `<!-- agent-badges:start -->` and `<!-- agent-badges:end -->`. If you already have a profile README, the badges go at the end and nothing else in it changes;
4. commits, pushes, turns on GitHub Pages and waits until the page is live.

Run it again whenever you want to refresh your badges. It keeps its own copy of the repository in `~/.agent-badges/profile/`, so you don't need to clone anything.

**Requires** the [GitHub CLI](https://cli.github.com), signed in with `gh auth login`. Pushes borrow gh's login; your git config is left alone.

**What becomes public:** your unlocked badges and tiers, badge progress and unlock dates, your daily token counts and turns (the heatmap) and each tool's totals. If you agreed to show your avatar (`npx agent-badges avatar`) and it belongs to the same GitHub account, your avatar too, on the profile image and the share poster. The page embeds only what it shows: locked hidden badges are left out, the update time is just a date, and the detailed ledger (hours of the day, tool calls, model names) never leaves your machine. Old versions stay in the repository's git history.

It stops and tells you, without changing anything, if your profile repository is private, GitHub Pages already publishes from somewhere else, the repository root has an `index.html` it didn't write, or a tool's stats couldn't be collected this run (it says why; `shelf` and `profile` stop the same way, so an image missing a tool never replaces a complete one).

To manage the repository yourself, `npx agent-badges profile path/to/<you>` only writes the image and the page into that folder and prints the README line. Nothing is committed for you.

### Profile image only

```bash
npx agent-badges shelf --out path/to/<you>/agent-badges-shelf.png
```

The 3D badges need WebGL, so this opens a browser tab, draws the image and saves it as two PNGs: midnight-blue enamel for GitHub's dark theme and ivory enamel for the light theme (`agent-badges-shelf-light.png`). On top is an overview: this year's heatmap (a gold ring marks the days you unlocked a badge) and each tool's total tokens, active days and longest streak next to its completionist coin. Below it, one plate per tool shows how many badges you've unlocked out of the total and every unlocked badge with its name and tier. It shows your GitHub username and avatar only if you agreed to (`npx agent-badges avatar`); `--name` sets the name instead. The **GitHub image** button on your badge wall makes the dark version.

The image needs a desktop browser. On a remote machine without one, run it with `--no-open` and open the printed address in your own browser through SSH port forwarding (`ssh -L <port>:127.0.0.1:<port>`).

Reference it like this so visitors see the version that matches their theme:

```html
<picture>
  <source media="(prefers-color-scheme: light)" srcset="./agent-badges-shelf-light.png">
  <img src="./agent-badges-shelf.png" alt="Agent Badges" width="720">
</picture>
```

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: light)" srcset="assets/shelf-example-light.png" />
    <img src="assets/shelf-example.png" alt="Example profile image (sample data)" width="600" />
  </picture>
</p>

## Privacy

Agent Badges reads the logs Claude Code and Codex keep on your machine, so the rules are strict, and every one of them is covered by tests.

- **Local processing.** Agent Badges reads `~/.claude` and `~/.codex` and writes to `~/.agent-badges`. The badge wall listens only on `127.0.0.1`, so other devices on your network can't reach it. It requests yearbook previews only from this local server. Your saved yearbook opens offline. The CLI goes online only for `publish` and, if you agree, to fetch your GitHub avatar for the share poster (`npx agent-badges avatar`).
- **Website analytics.** Only the [Agent Badges homepage](https://aryous.github.io/agent-badges/) and its badge wall and yearbook demos on GitHub Pages use [Cloudflare Web Analytics](https://www.cloudflare.com/web-analytics/) to measure traffic, referrers and page performance. The CLI, local badge wall, offline exports and profile pages you publish include no analytics.
- **Metadata only.** Each log line is reduced to an allowlist of fields the moment it is parsed: timestamps, token counts, tool names, mode values. Prompts, code, tool inputs and outputs are dropped immediately and never stored. Names that could hint at what you work on (MCP server names, Codex model names) are hashed; Claude model names are reduced to the family (opus, sonnet, haiku, fable). Codex uses local fingerprints of response IDs and filtered metadata to count archived copies once.
- **Files it never opens.** Claude Code: `settings.json`, `.credentials.json`, MCP configs, `history.jsonl`, `shell-snapshots`, `session-env`, `paste-cache`, `file-history`. Codex: `auth.json`, `config.toml`, `*.env`, `history.jsonl`, `transcription-history.jsonl`, `thread_history*.sqlite`, `logs*.sqlite`, `memories*`, `shell_snapshots`, `chatgpt-meetings`.
- **Codex thread index.** `state_*.sqlite` is opened read-only and only six columns are selected (created time, source, thread type, model, reasoning effort, approval mode). Titles, first messages, previews, paths, git info and account ids are never read.
- **What is saved.** `~/.agent-badges` holds a per-day ledger of numbers, dates and hashes, so badges you earned stay earned even after the tools clean up old logs. Files are written to a temporary file first and then swapped in, so an interrupted run never leaves a half-written ledger, and the previous ledger is kept as `<tool>.ledger.json.bak`. If a ledger is ever damaged, the tool says which file it is and how to restore it from that copy, and never overwrites it.
- **Tested.** The test suite plants fake secrets, prompts, paths and thread titles in fake `~/.claude` and `~/.codex` folders, runs the real collector and export, and checks none of them appear in any output.

The public demo and the npm package contain no personal data. `year`, `export`, `shelf` and `profile` can write files about your usage. `publish` and `profile` make a page that is meant to be public. [Show it on your GitHub profile](#show-it-on-your-github-profile) lists exactly what it contains.

## How badges are counted

| | Claude Code | Codex |
| --- | --- | --- |
| Sessions / threads | Sessions in your Claude Code logs (sub-agent logs excluded) | Threads you started (VS Code, CLI, `exec`); sub-agents and auto-review excluded |
| Tokens | Input + output + cache writes + cache reads (same as ccusage), including sub-agent logs; each message once, with the most complete counts | Input (cache reads included) + output, each response once; history a forked or sub-agent thread copies from its parent counts once |
| Tool calls | Main session only (sub-agent calls excluded) | — |
| Night Owl / Early Bird | Local time of the messages you send (00:00–05:00 / 05:00–07:00) | Local time of the turns you start |
| Marathon | Active time in one session; gaps over 30 minutes don't count | Same |
| Streaks | Consecutive days with any activity | Same |
| Active hours | Time any session was active, merged across sessions (running in parallel counts once); gaps over 30 minutes don't count | Same, for threads you started |
| Past Midnight | One session active before 23:00 and still active after 02:00 the next day, with no gap over 60 minutes in between | Same |
| Productive Day / Multitasker | 20 sessions started in one day / 3 sessions active at the same moment (sub-agents excluded) | Same, for threads you started |
| Perfect Month | Every weekday (Monday to Friday) of a calendar month has activity | Same |
| Dispatches | Sub-agents launched from your main sessions | `spawn_agent` calls in threads you started |
| Web research / File edits | `WebSearch` + `WebFetch` / `Edit` + `MultiEdit` + `Write` + `NotebookEdit` calls, sub-agents included | — |
| Holidays | Any activity on January 1, Lunar New Year, December 25, or Claude Code's launch day (February 24) | Same, with Codex CLI's launch day (April 16) |

Badge definitions live in [`src/brands`](src/brands). Each tool's metrics are in `src/data/<tool>-metrics.js`.

## Contributing

Issues and pull requests are welcome. [CONTRIBUTING.md](CONTRIBUTING.md) covers the dev setup, the project layout, and how to add a badge or a tool.

When working in this repository, you can ask your coding agent to use the [`add-badge` contributor skill](.agents/skills/add-badge/SKILL.md) to create or redesign a badge. For example, “Add a holiday badge for Codex.” The skill covers the design, unlock rule, sample data, and tests.

## Credits

- Ring lettering uses glyphs from [Outfit](https://fonts.google.com/specimen/Outfit) Bold (SIL Open Font License 1.1).
- The Codex mark path comes from [LobeHub Icons](https://github.com/lobehub/lobe-icons) (MIT).
- The Claude Code pixel mascot is redrawn cell by cell from the Claude Code icon in [Simple Icons](https://simpleicons.org/).
- Rendering by [three.js](https://threejs.org/).

## Disclaimer

Agent Badges is an unofficial, non-commercial hobby project. It is not affiliated with, endorsed by, or sponsored by Anthropic or OpenAI. Claude, Claude Code, Codex and related logos are trademarks of their respective owners and are used here only to identify which tool each badge is for. The MIT license covers this project's code and grants no rights to those trademarks.

## License

[MIT](LICENSE) © 2026 Aryous
