<div align="center">

# RARA AI — MULTI DEVICE

**A Baileys-based (Node.js) multi-device WhatsApp bot with 6,700+ commands, 2,079+ plugins, and 54 categories — AI, RPG, downloads, Pterodactyl panel management, and automation in one bot.**

<p>
  <img src="https://img.shields.io/badge/Version-24.2.8-orange?style=flat-square&logo=git&logoColor=white">
  <img src="https://img.shields.io/badge/Plugin-2%2C079%2B-blue?style=flat-square&logo=fire">
  <img src="https://img.shields.io/badge/Command-6%2C700%2B-blueviolet?style=flat-square&logo=terminal">
  <img src="https://img.shields.io/badge/Categories-54-green?style=flat-square&logo=folder">
  <img src="https://img.shields.io/badge/Node.js-22%2B-339933?style=flat-square&logo=node.js&logoColor=white">
</p>

</div>

---

**CI/CD:**
![Release Zip](https://github.com/itsmeeaizat1/Rara-AI-Multi-Device/actions/workflows/release-zip.yaml/badge.svg)
![Auto Clean Session](https://github.com/itsmeeaizat1/Rara-AI-Multi-Device/actions/workflows/Auto-Clean-Session-Cache.yaml/badge.svg)

**Code Quality:**
![CodeQL](https://github.com/itsmeeaizat1/Rara-AI-Multi-Device/actions/workflows/codeql.yaml/badge.svg)

**Automation:**
![Keep Alive](https://github.com/itsmeeaizat1/Rara-AI-Multi-Device/actions/workflows/keep-alive.yaml/badge.svg)
![Auto Sync](https://github.com/itsmeeaizat1/Rara-AI-Multi-Device/actions/workflows/auto-sync.yaml/badge.svg)
![Feature Notifier](https://github.com/itsmeeaizat1/Rara-AI-Multi-Device/actions/workflows/Feature-notifier.yaml/badge.svg)
![Update Badge](https://github.com/itsmeeaizat1/Rara-AI-Multi-Device/actions/workflows/Update-badge.yaml/badge.svg)

---

## Table of Contents

- [Latest Updates](#latest-updates)
- [Key Features](#key-features)
- [Bot Statistics](#bot-statistics)
- [Architecture](#architecture)
- [Installation](#installation)
- [Configuration](#configuration)
- [Key Commands](#key-commands)
- [Server Requirements](#server-requirements)
- [Documentation](#documentation)
- [Contributing & License](#contributing--license)

---

## Latest Updates (October 2026)

- **Public Repository + API Key Template** — Aizat's proprietary license (not MIT). API keys are blank in the public template; add them with `.setkey` without editing code. Lookup priority: `.setkey` (database) → `apikeys.json` → environment variable.
- **Centralized API Keys** — all 79 keys previously spread across plugins and legacy config are now centralized in `src/lib/apikey/apikeys.json`, with `feature` and `web` labels for each key, and accessed through `getApiKey()`.
- **Experimental Feature Lab (`.lab`)** — control experimental features per chat or globally: enable, disable, and monitor per-feature telemetry; automatically disable a feature after five consecutive errors.
- **Bot Mood (`.botmood`)** — the bot's mood is calculated from real data (error rate, uptime, and activity), not randomly.
- **QA Stability Gates** — five required quality gates for every feature: integration tests against a real database, state/session tests (automatic reconnection after disconnects), rate limiting and concurrency, input validation (non-text messages must not crash the bot), and error boundaries with graceful shutdown (finish pending replies before restarting).
- **Anti-Ban Send Queue** — all replies go through a per-chat FIFO queue with human-like random delays; different chats are processed in parallel to reduce the risk of a WhatsApp ban.
- **Telegram & Discord Bridge (`.bridge`)** — run bot commands from Telegram or Discord, and send two-way notifications to Telegram groups and channels.
- **21 Rich AI Games (`.airichgame`)** — Sudoku, Minesweeper, sliding puzzles, Connect Four against a minimax AI, Hangman, mazes, Water Sort, and more. Games are delivered as interactive HTML and played directly in a mobile browser, with scrolling disabled.
- **APK Builder (`.buildapk`)** — build a web project into a real APK directly from the bot: automatically detects build.sh, Gradle, Flutter, or WebView projects and signs the APK.
- **Granular Panel Scopes (`.addaksescpanel`)** — restrict panel access by panel ID (resellers can grant access only to their own panels), with `.addcpanel` permission gating and `.cpanelprotect` safeguards for dangerous actions.
- **Doctor Family** — `.bootdoctor` (runs automatically on first pairing and can also be run manually), `.botdoctor` (self-healing), and `.autoapicheck` (24-hour API key monitoring).
- **Local 9Router** — a local AI gateway with 747 models that runs alongside the bot, with self-healing and automatic respawning. `.9routeragent` provides an AI agent with web search, browsing, and Rara command execution.
- **VPS Self-Service** — `.myvps` / `.gantipwvps` user registry, with a complete guide in [panduan/VPS-PANEL.md](panduan/VPS-PANEL.md) (panel and Wings installation, persistent tunnels, and troubleshooting).
- **Professional Message Cards** — all bot replies (menus, usage instructions, errors, and notifications) use full-width media cards with feature-specific thumbnails.

> Update lengkap per versi: lihat [commit history](https://github.com/itsmeeaizat1/Rara-AI-Multi-Device/commits/main).

---

## Key Features

### AI & Agent
- **Multi-Engine AI** — chat, image, audio, and video from dozens of models with automatic fallback; many free endpoints require no API key.
- **Smart AI Agent** — multi-step tasks with 4,727 skills (the skills.sh catalog), iterative work loops (plan → act → critique → correct), long-term per-user memory, and tiered member/premium/owner permissions.
- **9Router Agent** — a super-agent-level AI agent with live web search, web browsing, and direct execution of bot commands.
- **TTS & Voice** — multiple voices, voice cloning, song recognition, and natural-sounding voice notes.

### RPG & Games
- **Complete RPG System** — 150+ RPG games and features: adventures, hunting, fishing, the Thousand Door Tower, guild wars, a multi-currency economy, a gacha pity system, and global Time Capsule events.
- **21 Interactive Games** — HTML arcade games played directly in a mobile browser: Sudoku, Minesweeper, 2048, AI Connect Four, Tetris, Flappy Bird, Snake, and more.
- **Cinematic Animations** — every game has its own animations from a centralized animation library.

### Media & Downloader
- **Multi-Platform Downloader** — YouTube, TikTok, Instagram, Facebook, Spotify, SoundCloud, Threads, and more, with automatic platform detection and multi-provider fallback.
- **Stickers & Creative Tools** — stickers, image effects, 80+ AI styles (Ghibli, Disney, pixel art, etc.), and a creative canvas.
- **Place Search + Location Pins** — detailed results with reviews, opening hours, and native WhatsApp location pins.

### Automation & Real-Time Information
- **Daily Briefing** — a morning summary card with weather, earthquakes, team schedules, agenda, and RPG balance.
- **Early Warnings** — multi-provider earthquake alerts (BMKG, USGS, JMA, EMSC), severe weather, and tsunami warnings.
- **9 Automatic Notifiers** — weather, prayer times, BMKG, anime, movies, football schedules, crypto, job listings, and website monitoring, delivered to groups, DMs, or channels on schedule.
- **Auto-Order** — game top-ups, SMM, and premium accounts: pay with QRIS, let the bot process and track the order, and receive an automatic receipt.

### Panel & Infrastructure
- **100-Slot Pterodactyl Panel** — Owner > CEO > Reseller hierarchy, user auto-orders, automatic server creation, resource monitoring, and Drive backups.
- **APK Builder** — build APKs from web, Flutter, or Gradle projects directly from chat.
- **Jadibot Multi-Session Bots** — turn each number into a full bot with an isolated session and automatic restoration.
- **Telegram/Discord Bridge** — one bot across three platforms.

### Security & Stability
- **5 QA Gates** — every feature must pass integration tests, state/session tests, rate limiting, input validation, and error-boundary checks before release.
- **Anti-Ban Send Queue** — human-like random delays per chat, with parallel processing across chats.
- **Self-Healing** — automatic reconnection, automated diagnostics, respawning of dead processes, and graceful shutdown.

> The complete command list is available in the bot via `.allmenu` (54 categories).

---

## Bot Statistics

| Metric | Count |
|--------|--------|
| Total Plugins | 2,079 |
| Total Commands | 6,700+ (main + aliases) |
| Categories | 54 |
| AI Model (9router) | 747 |
| Game RPG & Interaktif | 255+ |
| Centralized API Keys | 79 providers |
| Panel Pterodactyl | 100 slot (28 plugin kontrol) |
| Automatic Notifiers | 9 |
| Agent Skills | 4,727 |
| Test Suite E2E | 115+ suite regresi |

---

## Architecture

```
Rara-AI-Multi-Device/
├── index.js                  # Entry point + graceful shutdown
├── config.js                 # Thin config aggregator (359+ plugins are imported through here)
├── src/
│   ├── connection.js         # Koneksi Baileys + reconnect + send queue
│   ├── lib/
│   │   ├── apikey/           # Central API key store: apikeys.json + getApiKey()
│   │   ├── rara-send-queue.js # Per-chat FIFO anti-ban queue
│   │   ├── rara-database.js  # JSON database + persistent key-value storage
│   │   ├── rara-plugins.js   # Plugin loader and registry
│   │   ├── panel/            # Klien Pterodactyl & provisioning server
│   │   └── rara-9router-local.js # Gateway AI lokal self-heal
│   └── database/             # Store runtime (template kosong di repo publik)
├── plugins/                  # 2,079+ plugins across 54 category folders
├── assets/                   # Feature thumbnails, HTML games, and media
├── panduan/                  # In-depth guides (VPS, 9router, AICALL...)
└── test/                     # 115+ E2E and regression suites
```

**Design principles:**
- **Centralized API keys** — `getApiKey('name')` uses `.setkey` (DB) → `apikeys.json` → env priority; the public repository contains blank templates.
- **Restart-resilient JSON database** — settings, sessions, and user data are automatically flushed to `settings/kv.json`.
- **Centralized message cards** — `raraWrap`/`raraCaption` generate consistent media cards with feature-specific thumbnails.

---

## Installation

> **Note:** this repository is a **public template with no API keys**. Most features work for free; premium features (certain AI models and resource-intensive downloads) require a key configured with `.setkey`.

### 1. Clone & Install

```bash
git clone https://github.com/itsmeeaizat1/Rara-AI-Multi-Device.git
cd Rara-AI-Multi-Device
npm install
```

### 2. Run & Pair

```bash
npm start
```

The bot will ask for its phone number, then display an **8-digit pairing code**. On your phone, open WhatsApp → *Linked devices* → *Link a device* → enter the code.

Alternatif langsung:

```bash
npm start 6281234567890          # start directly with the phone number
npm start -- --pairing 6281234567890
```

Press Enter without entering a number to use **QR Code** mode.

### 3. Pterodactyl Panel

1. Create a Node.js v22+ server with `node index.js` as the startup command.
2. Clone the repository on the server and run `npm install`.
3. Start the server — the pairing code will appear in the console.

### 4. Get Started

- `.menu` — quick menu; `.allmenu` — all 54 categories
- `.setkey <provider> <key>` — configure an API key without editing code
- `.switch` — enable or disable features per group
- `.bootdoctor` — check all APIs at once (owner only)

---

## Configuration

**Most-used settings:**

| Area | Command |
|------|---------|
| API key | `.setkey <provider> <key>` — priority: DB > apikeys.json > environment |
| WhatsApp channel | `.setsaluan <link>` |
| Pterodactyl panel | `.setpanel <id> <domain> <apikey>` |
| Moderation | `.anti18+ on`, `.antijudi on`, `.antilink on` |
| Store & payments | `.toko add`, `.setpayment add` |
| Automation | `.autoweather`, `.autoloker`, `.autosholat`, `.autobmkg` |
| Bridge | `.bridge ownerid add telegram <id>` → `.bridge on telegram` |
| Experimental features | `.lab on <feature>` — try a new feature in a chat |

**Jadibot (multi-session bots):**

| Command | Description |
|---------|--------|
| `.jadibot` | Turn your number into a bot (pairing code) |
| `.jadibot <phone-number>` | Set up another number as a bot |
| `.jadibot qr` | Use QR Code mode |
| `.stopjadibot` | Stop a session (saved and automatically restored on restart) |

---

## Key Commands

| Command | Description |
|---------|--------|
| `.menu` / `.allmenu` | Browse features |
| `.switch` | Centralized feature controls (per feature / bulk / master) |
| `.aisuperagent` / `.raraagent` | Multi-step AI agent with 4,727 skills |
| `.9routeragent` | Super-agent AI: web search + browsing + commands |
| `.sticker` | Create stickers from photos or videos |
| `.ytmp3` / `.ytmp4` / `.aio` | Download from multiple platforms |
| `.briefing` | Daily briefing: weather, earthquakes, schedules, and agenda |
| `.mapss` | Search for places and share location pins |
| `.wxalert` / `.bencanawatch` | Early warnings for severe weather, earthquakes, and tsunamis |
| `.airichgame` | 21 interactive games in a mobile browser |
| `.buildapk` | Build a project into an APK |
| `.cpanel` | Create Pterodactyl accounts and servers |
| `.addaksescpanel` | Grant panel access (scoped by panel ID) |
| `.lab` / `.botmood` | Experimental features and bot mood |
| `.bootdoctor` / `.botdoctor` | Bot health checks and self-healing |
| `.autoapicheck` | Automatic API key monitoring |
| `.bridge` | Telegram/Discord bridge |
| `.myvps` | View VPS information and change its password (self-service) |
| `.rpgprofile` / `.working` / `.daily` | RPG profile, work, and daily rewards |
| `.owner` / `.donasi` | Contact the owner and support the project |

---

## Server Requirements

| Resource | Minimum | Rekomendasi |
|----------|---------|-------------|
| CPU | 150% (1.5 vCore) | 400% (4 vCore) |
| RAM | 2 GB | 4 GB |
| Swap | 2 GB | 4 GB |
| Disk | 5 GB | 10 GB |
| Node.js | v22 | v22 LTS |

⚠️ **Absolute minimum: 2 GB RAM + 2 GB swap + 150% CPU + 5 GB disk** — below this, the bot may be unstable.

**Additional resources when extra features are enabled:**

| Enabled feature | Required resources |
|-------------|----------------|
| 9router (local AI gateway, 747 models) | 3 GB RAM · 250% CPU · 6 GB disk |
| Telegram/Discord bridge | 3 GB RAM · 200% CPU · 6 GB disk |
| 9router + bridge | 4 GB RAM · 300% CPU · 8 GB disk |

Runs on **Pterodactyl, VPS, Termux, and Docker**.

---

## Documentation

| Document | Contents |
|---------|-----|
| [panduan/VPS-PANEL.md](panduan/VPS-PANEL.md) | Pterodactyl panel and Wings installation, eggs, persistent tunnels, DNS, and troubleshooting |
| [panduan/9ROUTER.md](panduan/9ROUTER.md) | Local AI gateway with 747 models |
| [panduan/INSTALASI-BOT.md](panduan/INSTALASI-BOT.md) | Complete bot installation guide |
| [panduan/AICALL.md](panduan/AICALL.md) | AI voice-calling stack |
| [panduan/HIAI.md](panduan/HIAI.md) / [panduan/VOIPCALL.md](panduan/VOIPCALL.md) | MCP AI agents and phone/video calls |
| [panduan/WEBPANEL.md](panduan/WEBPANEL.md) | Web dashboard |

---

## Contributing & License

Copyright (c) 2024-2026 **Aizat** (github.com/itsmeeaizat1)  
All Rights Reserved. Made in Indonesia 🇮🇩

- **Royalty-free** — no royalties or license fees are charged for personal or commercial use; proper credit and attribution are required.
- **No modifications** — modifying files, feature structure, or features is PROHIBITED. Only three customizations are allowed: adding API keys, setting your own owner name, and adding contribution credit (Aizat's credit must remain).
- Some components are derivative works of the [Baileys (WhiskeySockets)](https://github.com/WhiskeySockets/Baileys) library under the MIT License.

See [LICENSE](LICENSE) for the complete terms.

- Found a bug? Open an [issue](https://github.com/itsmeeaizat1/Rara-AI-Multi-Device/issues).
- Want to contribute a feature? Open a pull request against a feature branch for the maintainer to review and merge.
- Do not commit API keys or user data — the repository uses blank templates and `.setkey`.

---

## About

I'm Aizat, the developer of this WhatsApp bot. Follow the project or get in touch with me on social media:

<p align="center">
  <a href="https://www.tiktok.com/@itsmee_aizat"><img src="https://img.shields.io/badge/TikTok-@itsmee_aizat-black?style=flat-square&logo=tiktok&logoColor=white"></a>
  <a href="https://www.instagram.com"><img src="https://img.shields.io/badge/Instagram-@itsmee_aizat-E4405F?style=flat-square&logo=instagram&logoColor=white"></a>
  <a href="https://github.com/itsmeeaizat1"><img src="https://img.shields.io/badge/GitHub-itsmeeaizat1-181717?style=flat-square&logo=github&logoColor=white"></a>
</p>

<div align="center">
  <p><b>Powered by:</b></p>
  <img src="https://img.shields.io/badge/Node.js-20--22-339933?style=flat-square&logo=node.js&logoColor=white">
  <img src="https://img.shields.io/badge/JavaScript-ES2023+-F7DF1E?style=flat-square&logo=javascript&logoColor=black">
  <img src="https://img.shields.io/badge/YAML-CI%20%7C%20Actions-CC1018?style=flat-square&logo=yaml&logoColor=white">
  <img src="https://img.shields.io/badge/Docker-Ready-2496ED?style=flat-square&logo=docker&logoColor=white">
  <img src="https://img.shields.io/badge/Baileys-MultiDevice-blue?style=flat-square&logo=whatsapp&logoColor=white">
  <img src="https://img.shields.io/badge/Tio_AI-34_Model-blueviolet?style=flat-square&logo=ai&logoColor=white">
  <img src="https://img.shields.io/badge/Open--Meteo-Weather-8E75B2?style=flat-square&logo=weather&logoColor=white">
  <img src="https://img.shields.io/badge/HTML5-Responsive-E34F26?style=flat-square&logo=html5&logoColor=white">
  <img src="https://img.shields.io/badge/Python-Automation-3776AB?style=flat-square&logo=python&logoColor=white">
  <img src="https://img.shields.io/badge/Automation-Bot%20Script-F7B93E?style=flat-square&logo=automation&logoColor=white">
</div>

<div align="center">
  <p><b>Sponsored:</b></p>
  <a href="https://openai.com"><img src="https://img.shields.io/badge/OpenAI-GPT--4%20%7C%20o3%20%7C%20o4-412991?style=flat-square&logo=openai&logoColor=white"></a>
  <a href="https://deepmind.google/technologies/gemini/"><img src="https://img.shields.io/badge/Google-Gemini%20Pro%20%7C%20Flash-8E75B2?style=flat-square&logo=googlegemini&logoColor=white"></a>
  <a href="https://www.anthropic.com/claude"><img src="https://img.shields.io/badge/Anthropic-Claude%20Sonnet%20%7C%20Haiku-D97757?style=flat-square&logo=anthropic&logoColor=white"></a>
  <a href="https://www.deepseek.com"><img src="https://img.shields.io/badge/DeepSeek-V4%20Flash%20%7C%20Pro-4D6BFF?style=flat-square&logo=deepseek&logoColor=white"></a>
  <a href="https://kimi.moonshot.cn"><img src="https://img.shields.io/badge/Kimi-K3%20%7C%20K2.6%20Moonshot-1A1A1A?style=flat-square&logo=moonshot&logoColor=white"></a>
  <a href="https://qwenlm.ai"><img src="https://img.shields.io/badge/Qwen-3.5%20(397B)%20%7C%203.6%20(35B)-615CED?style=flat-square&logo=alibaba&logoColor=white"></a>
  <a href="https://www.zhipuai.cn"><img src="https://img.shields.io/badge/GLM-5.2%20%7C%205.1%20Zhipu-3776AB?style=flat-square&logo=zhipu&logoColor=white"></a>
  <a href="https://www.minimaxi.com"><img src="https://img.shields.io/badge/MiniMax-M2.7-FF6B35?style=flat-square&logo=minimax&logoColor=white"></a>
  <a href="https://www.nvidia.com"><img src="https://img.shields.io/badge/NVIDIA-Nemotron%20Ultra%20%7C%20Super%20%7C%20Nano-76B900?style=flat-square&logo=nvidia&logoColor=white"></a>
  <a href="https://www.stepfun.com"><img src="https://img.shields.io/badge/StepFun-Step%203.7%20%7C%203.5-00C8B4?style=flat-square&logo=stepfun&logoColor=white"></a>
  <a href="https://www.tencent.com"><img src="https://img.shields.io/badge/Tencent-HY3-0052D9?style=flat-square&logo=tencent&logoColor=white"></a>
  <a href="https://www.xiaomi.com"><img src="https://img.shields.io/badge/Xiaomi-MiMo%20V2.5-FF6900?style=flat-square&logo=xiaomi&logoColor=white"></a>
  <a href="https://www.sensetime.com"><img src="https://img.shields.io/badge/SenseTime-SenseNova%206.7-1B6B93?style=flat-square&logo=sensetime&logoColor=white"></a>
  <a href="https://cohere.com"><img src="https://img.shields.io/badge/Cohere-North%20Mini%20Code-39594F?style=flat-square&logo=cohere&logoColor=white"></a>
  <a href="https://kilo.ai"><img src="https://img.shields.io/badge/Kilo_AI-Kilo%20Auto%20%2B%20Image-F26207?style=flat-square&logo=huggingface&logoColor=white"></a>
  <a href="https://www.base44.com"><img src="https://img.shields.io/badge/Superagent-Base44-FF6B35?style=flat-square&logo=data:image/svg%2Bxml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNCAyNCIgZmlsbD0id2hpdGUiPjxwYXRoIGQ9Ik0xMiAyTDIgN2wxMCA1IDEwLTV6bTAgMTBMMiAxN2wxMCA1IDEwLTV6Ii8%2BPC9zdmc%2B&logoColor=white"></a>
  <a href="https://github.com"><img src="https://img.shields.io/badge/GitHub-Copilot%20%7C%20Actions-181717?style=flat-square&logo=github&logoColor=white"></a>
  <a href="https://www.google.com"><img src="https://img.shields.io/badge/Google-Search%20%7C%20Cloud-4285F4?style=flat-square&logo=google&logoColor=white"></a>
  <a href="https://inceptionlabs.ai"><img src="https://img.shields.io/badge/Inception_Labs-Mercury_2_dLLM-00A884?style=flat-square&logo=ai&logoColor=white"></a>
  <a href="https://aistudio.google.com"><img src="https://img.shields.io/badge/Google_AI_Studio-Gemini%20Native-4285F4?style=flat-square&logo=google&logoColor=white"></a>
  <img src="https://img.shields.io/badge/Kuroneko_AI-Sora%20%7C%20nano--banana%20%7C%20TTS%2042-9333EA?style=flat-square&logo=ai&logoColor=white">
  <a href="https://free.ai"><img src="https://img.shields.io/badge/Free.ai-Qwen3_30B%20%2B%20SDXL%20Image-22C55E?style=flat-square&logo=openai&logoColor=white"></a>
  <a href="https://puter.com"><img src="https://img.shields.io/badge/Puter-SmartReply%20AI-7C3AED?style=flat-square&logo=puter&logoColor=white"></a>
  <a href="https://openrouter.ai"><img src="https://img.shields.io/badge/OpenRouter-Free%20Models-8B5CF6?style=flat-square&logo=openrouter&logoColor=white"></a>
  <a href="https://groq.com"><img src="https://img.shields.io/badge/Groq-Llama%20Ultra%20Fast-F55036?style=flat-square&logo=groq&logoColor=white"></a>
  <a href="https://www.blackbox.ai"><img src="https://img.shields.io/badge/Blackbox_AI-Chat%20Backup-000000?style=flat-square&logo=openai&logoColor=white"></a>
  <img src="https://img.shields.io/badge/imageprompt.org-Vision%20Describe%20(Gratis)-6366F1?style=flat-square&logo=ai&logoColor=white">
</div>

<div align="center">
  <p><b>Realtime Data & Public API:</b><br>
  <sub>BMKG · USGS · JMA · EMSC SeismicPortal · Open-Meteo · MET Norway · WeatherAPI · CoinGecko · AniList · Kitsu · Jikan · MyAnimeList · IMDbOT · Stremio Cinemeta · Cobalt · SoundCloud · ProxyScrape · Temp-Mail.io · Pixelcut · Unwatermark · Winbu</sub></p>
</div>

**Languages & Tech**

![JavaScript](https://img.shields.io/badge/-JavaScript-F7DF1E?style=flat-square&logo=javascript&logoColor=black)
![Node.js](https://img.shields.io/badge/-Node.js-339933?style=flat-square&logo=node.js&logoColor=white)
![JSON](https://img.shields.io/badge/-JSON-000000?style=flat-square&logo=json&logoColor=white)
![YAML](https://img.shields.io/badge/-YAML-CC1018?style=flat-square&logo=yaml&logoColor=white)
![Docker](https://img.shields.io/badge/-Docker-2496ED?style=flat-square&logo=docker&logoColor=white)
![Python](https://img.shields.io/badge/-Python-3776AB?style=flat-square&logo=python&logoColor=white)
![Bash](https://img.shields.io/badge/-Bash-4EAA25?style=flat-square&logo=gnubash&logoColor=white)
![HTML5](https://img.shields.io/badge/-HTML5-E34F26?style=flat-square&logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/-CSS3-1572B6?style=flat-square&logo=css3&logoColor=white)
![Markdown](https://img.shields.io/badge/-Markdown-000000?style=flat-square&logo=markdown&logoColor=white)
![MongoDB](https://img.shields.io/badge/-MongoDB-47A248?style=flat-square&logo=mongodb&logoColor=white)
![SQLite](https://img.shields.io/badge/-SQLite-003B57?style=flat-square&logo=sqlite&logoColor=white)
![REST API](https://img.shields.io/badge/-REST_API-FF6C37?style=flat-square&logo=fastapi&logoColor=white)
![WebSocket](https://img.shields.io/badge/-WebSocket-010101?style=flat-square&logo=socket.io&logoColor=white)
![Git](https://img.shields.io/badge/-Git-F05032?style=flat-square&logo=git&logoColor=white)
![GitHub Actions](https://img.shields.io/badge/-GitHub_Actions-2088FF?style=flat-square&logo=githubactions&logoColor=white)
![npm](https://img.shields.io/badge/-npm-CB3837?style=flat-square&logo=npm&logoColor=white)

## License

Copyright (c) 2024-2026 **Aizat** (github.com/itsmeeaizat1) — [Custom Proprietary License](LICENSE). Made in Indonesia 🇮🇩

---

## Donate

<p align="center">
  <a href="https://files.catbox.moe/zewra8.jpeg">
    <img src="https://img.shields.io/badge/Donate-QRIS-7B68EE?style=flat-square&logo=qrcode&logoColor=white">
  </a>
</p>

<div align="center">

---

<p align="center"><b>RARA AI — MULTI DEVICE</b><br>Made in Indonesia 🇮🇩</p>
