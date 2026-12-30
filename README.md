<div align="center">
  <img src="Leitostrap.png" alt="Leitostrap V8.0.1" width="120">
  <h1>Leitostrap V8.0.1</h1>
  <p><i>Next-generation Roblox FastFlags bootstrapper &amp; customization suite — single-executable C# + WebView2 runtime, live Discord Rich Presence, global Top 100 leaderboard, 42 static &amp; animated themes, and Minecraft-style HUD overlay.</i></p>

  <a href="https://leitostrap.netlify.app/">Website</a> ·
  <a href="https://github.com/Leitostrap-Corporation/Leitostrap/releases/latest">Latest Release</a> ·
  <a href="https://discord.gg/tdJ3qemESs">Discord</a> ·
  <a href="https://github.com/Leitostrap-Corporation/Leitostrap">Source Code</a>

  <br><br>

  <img src="https://img.shields.io/github/v/release/Leitostrap-Corporation/Leitostrap?style=flat-square&label=Release&color=ef4444" alt="Release">
  <img src="https://img.shields.io/badge/Platform-Windows%2010%20%2F%2011-5865f2?style=flat-square" alt="Platform">
  <img src="https://img.shields.io/github/stars/Leitostrap-Corporation/Leitostrap?style=flat-square&label=Stars&color=ef4444" alt="Stars">
</div>

---

## What's New in V8.0.1

### Single-Executable Auto-Updater & Version Lock
- **Standalone `Leitostrap.exe`** — Embedded web assets and runtime packaging for one-click launch.
- **GitHub Releases Auto-Update** — Automatically checks `Leitostrap-Corporation/Leitostrap` and updates directly in place.
- **Outdated Version Lock** — Ensures outdated builds cannot bypass required updates.
- **Automatic Windows Defender Exclusions** — Configures clean exclusions for `%LocalAppData%\Leitostrap` and `%LocalAppData%\Roblox` on first install.

### Global Supabase Sync, Events & Top 100 Leaderboard
- **Global Top 100 Leaderboard** — Live global rankings across **Usage Time**, **FFlags Imported**, and **Candies** (`Today`, `Weekly`, `Monthly`, `Lifetime`).
- **Cloud Account Persistence** — Discord OAuth2 sign-in persists usage hours, unlocked frames, name effects, Advent rewards, and 24h UTC missions globally via Supabase.
- **Christmas Event** — 25-day Advent Calendar, 24h synchronized global missions, and **Candy Roulette** with animated SVG Avatar Frames and Name Styles.

### Live Offsets, Roblox Game Tracker & Mods
- **Offsets Database (`FFlags.hpp`)** — Fetches live offsets & client version to automatically show `Supported` or `Unsupported` status, paired with a one-click **Install Latest** button.
- **Continue Game Tracker** — Detects recent Roblox sessions, server status, and thumbnails with one-click Rejoin & Details.
- **FFlag Table Editor & Community Hub** — Clean tabular FFlag editor (`Name`, `Value`, `Type`) plus Popular, Community, and 46 Default game-ready FFlag presets.
- **Mods Suite (`Custom Sky`, `Custom Avatar`, `Custom Ambient`, `Overlay HUD`)** — Includes a transparent, click-through topmost **Overlay HUD** with live **Keystrokes + Mouse CPS**, **Roblox FPS & Ping**, and **Spotify Now Playing** (press `RightShift` to unlock & drag anywhere).

### Themes, Discord Rich Presence & Full Localization
- **42 Themes** — 22 Static palettes + 20 GPU/Canvas Animated themes including **Christmas Snow**, plus custom PNG/GIF/URL backgrounds.
- **Discord Rich Presence** — Live IPC status showing your active section or currently playing Roblox game + thumbnail, FFlag count, and Roblox version — localized automatically.
- **Multi-Language Support** — Full UI + Discord RPC translation with in-app language switching in `Settings → Behavior`.

---

## How to Install & Use

1. Download the single `Leitostrap.exe` from [Latest Release](https://github.com/Leitostrap-Corporation/Leitostrap/releases/latest).
2. Run `Leitostrap.exe` (approve the Windows Defender exclusion prompt on first setup if shown).
3. Choose your language and sign in with Discord.
4. Configure FFlags in **FFlag Hub** or **FFlag Editor**, customize **Overlay** in **Mods**, and click **Launch** in **Settings → Roblox**.

---

## Links

- [Website](https://leitostrap.netlify.app/)
- [Discord Server](https://discord.gg/tdJ3qemESs)
- [GitHub Repository](https://github.com/Leitostrap-Corporation/Leitostrap)
- [Latest Release](https://github.com/Leitostrap-Corporation/Leitostrap/releases/latest)
