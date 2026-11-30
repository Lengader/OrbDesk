<div align="center">

# OrbDesk

### Discord Quest Automation & Orbs Farming

A free Windows desktop app that accepts supported Discord Quests, processes the queue and collects available rewards. Track each task from one dashboard while earning Orbs toward Nitro credits and eligible profile cosmetics.

[![Latest release](https://img.shields.io/github/v/release/Lengader/OrbDesk?style=flat-square&color=ac8cff)](https://github.com/Lengader/OrbDesk/releases/latest)
[![Downloads](https://img.shields.io/github/downloads/Lengader/OrbDesk/total?style=flat-square&color=70dbb0)](https://github.com/Lengader/OrbDesk/releases)
![Windows x64](https://img.shields.io/badge/platform-Windows%20x64-5865F2?style=flat-square)

[Download for Windows](https://github.com/Lengader/OrbDesk/releases/latest) · [All releases](https://github.com/Lengader/OrbDesk/releases) · [Report an issue](https://github.com/Lengader/OrbDesk/issues)

[![Русский](https://img.shields.io/badge/Language-Русский-ac8cff?style=for-the-badge)](README.ru.md)

[What are Orbs?](#what-are-orbs) · [How it works](#how-a-session-works) · [Quest types](#supported-quest-types) · [FAQ](#faq)

</div>

## The dashboard

![OrbDesk 0.1.3 English dashboard](docs/preview.png)

The progress ring follows the current task. Under it, the session counters show discovered quests, successfully claimed rewards and elapsed time. The queue lists tasks from Discord, and recent events show connection updates and results without opening the full journal.

## What are Orbs?

Discord awards Orbs through eligible Quests and selected promotions. You can use them for items available through Discord's Orbs Shop.

| Reward category | What to check in Discord |
| --- | --- |
| Nitro credits | Available credit offers and their current Orb prices. |
| Avatar decorations and profile effects | Items displaying an Orb redemption option. |
| Other eligible Shop items | The offers currently available to your account. |

Prices and offers change, so check the Shop before choosing a reward. Orbs are tied to your account and cannot be exchanged for cash. See the official [Discord Orbs FAQ](https://support.discord.com/hc/en-us/articles/30593690165783-Discord-Orbs-FAQ) for current details.

## Features

- Automatic discovery of available quests and queue processing.
- Support for video, desktop play, streaming and activity tasks.
- Reward claiming with confirmation from Discord.
- Current task progress, reward count and session timer.
- Stop and skip controls, plus a journal with filters and log copying.
- Automatic waiting for Discord to load and sign in without clicking Start again.
- English by default, with an instant English / Russian switch in Settings.

## How a session works

1. **Connect.** OrbDesk looks for a local connection to your Discord desktop client. If needed, it locates the installed client, selects a free local port and restarts Discord.
2. **Wait for readiness.** It waits for the client modules and sign-in to become available. A window reload during startup triggers another connection attempt. The dashboard shows what it is waiting for.
3. **Load the queue.** It reads the client's non-expired quests, selects supported task types and accepts tasks that are not already enrolled.
4. **Process tasks.** Each task runs in sequence using its existing progress and configured target. A newly selected task appears in the dashboard with progress in seconds.
5. **Collect rewards.** Completed tasks are submitted for claiming. A successful claim response increases the session's reward counter. Failed claims are logged instead of counted as received.
6. **Continue checking.** After a processing pass, OrbDesk waits 20 seconds before reading the quest list again. While a task is running, that task remains the focus of the session.

Already claimed tasks are ignored. A task that fails or is skipped is deferred for five minutes, allowing other tasks to proceed first. Three minutes without reported progress also defers a task.

## Supported quest types

| Discord task | How OrbDesk handles it | Requirement or limitation |
| --- | --- | --- |
| `WATCH_VIDEO`, `WATCH_VIDEO_ON_MOBILE` | Submits timed video-progress updates toward the configured target. | Discord must accept the updates. |
| `PLAY_ON_DESKTOP`, `PLAY_ON_DESKTOP_V2` | Reports desktop game activity through the client's game handler and checks quest progress. | Requires a compatible game handler in the current Discord build. No game files are installed by OrbDesk. |
| `STREAM_ON_DESKTOP` | Supplies streaming activity metadata and listens for progress updates. | May require an actual screen share in a voice channel. |
| `PLAY_ACTIVITY` | Uses an available channel for activity progress updates. | A suitable channel must be available in the client. |

Recognizing a task type does not guarantee that Discord will accept its progress. Task conditions and client internals can change.

## Connection and account session

OrbDesk does not ask you to enter a Discord token. The desktop app connects to a debugging port on `127.0.0.1`, and quest requests run inside the Discord session you are already signed into.

The app looks for a running Discord process first, then checks installed Stable, PTB and Canary builds. It remembers the selected local port for later sessions. It does not install games or ask you to sign into a separate OrbDesk account.

## Requirements

**Vencord is not required.** Version 0.1.3 fixes module discovery on stock Discord when several bundled runtimes share the same chunk queue. Earlier builds could inspect only the last runtime and report missing modules even after Discord had finished loading.

- Windows x64.
- An installed Discord desktop client and a signed-in account.
- A working connection to Discord and its quest services.
- Node.js 22 or newer and npm only if running or building from source.

## Quick start

1. Download `OrbDesk-0.1.3-Windows-x64.zip` from the [latest release](https://github.com/Lengader/OrbDesk/releases/latest).
2. Extract the entire archive into a separate folder.
3. Open the Discord desktop app and sign in.
4. Launch `OrbDesk.exe` and click **Start**.

If the local connection is not ready, Discord will restart. OrbDesk automatically waits for the client to load. Keep the app open until your session is finished.

Some streaming tasks require a real screen share. Complete any CAPTCHA manually in Discord. Quest availability and reward delivery are controlled by Discord. Changes to the client's internal modules may require an OrbDesk update.

The download includes the runtime. You do not need Node.js to use the released Windows app. Keep the extracted folder intact rather than copying only the executable.

## Controls

| Control | Action |
| --- | --- |
| **Start** | Connect to Discord and begin the session. |
| **Stop** | End processing and clean up the current task. Discord remains open. |
| **Skip** | Defer the active task and move through the queue. |
| **Overview** | Show current progress, counters, queue and recent events. |
| **Journal** | Open the complete session event history. |
| **Warnings and errors** | Filter the journal to messages requiring attention. |
| **Copy / Clear** | Copy the session journal in the selected language or clear it. |
| **⚙ Settings** | Choose English or Russian. |
| **? Help** | Open the connection instructions. |

Closing OrbDesk ends its session. It does not keep processing tasks in the background after exit.

## Languages

New installations open in **English**. Click the **gear in the top bar**, select **English** or **Русский**, then close the settings dialog. The interface changes immediately and remembers your selection for the next launch.

Buttons, help, status messages and built-in journal messages follow the selected language. Quest names and diagnostics supplied by external components retain their original text.

![OrbDesk English language settings](docs/settings.png)

## FAQ

### Why does Discord restart when I click Start?

The client needs a local debugging connection. If OrbDesk cannot reuse one, it restarts Discord with a free local port. Wait for loading and sign-in to finish. The connection continues automatically.

### It is still waiting for modules or sign-in. What should I do?

Use version 0.1.3 or newer first, which fixes the stock-client module lookup. Check whether Discord has reached your account's main screen and whether the network connection works. During startup OrbDesk retries automatically. If its waiting period expires, the main dashboard displays an error. Copy the journal when reporting the issue.

### A quest stays at zero. Is the app frozen?

Progress depends on the task and Discord's response. Streaming tasks may need a real voice-channel stream. If no progress is reported for three minutes, the task is deferred so the queue can continue.

### What happens when Discord requests a CAPTCHA?

Complete it manually in Discord. OrbDesk does not solve CAPTCHAs. A failed claim is logged and left for a later attempt, rather than added to the reward counter.

### Does the reward counter show my Orb balance?

No. It counts successful reward claims during this session. It does not display your account's total Orb balance or the value of each reward. Check Quest Home or the Shop in Discord for your balance.

### Will it always find quests or earn enough Orbs for Nitro?

Available tasks, rewards and redemption offers depend on Discord and your account. OrbDesk does not generate quests, guarantee rewards or purchase Shop items for you.

### Can I use the browser version of Discord?

OrbDesk's connection and restart workflow targets the installed Windows desktop client. Opening Discord in a browser alone is not sufficient.

### Does changing language interrupt the current task?

No. Language changes update the display and existing journal entries. They do not restart the quest engine or reset the active task.

## Run from source

```sh
git clone https://github.com/Lengader/OrbDesk.git
cd OrbDesk
npm ci
npm start
```

## Build from source

You need Windows x64, Node.js 22 or newer, and npm.

```sh
npm ci
npm test
npm run build
```

The application folder will be created at `dist/OrbDesk-0.1.3`. The build also writes `dist/SHA256SUMS.txt` with hashes for packaged files. Distribute the complete application folder.

The app uses Electron 45.5.0 and Node.js's built-in WebSocket implementation. It connects to the client through a local debugging port on `127.0.0.1`. No additional networking libraries are required at runtime.

The checks cover engine startup, delayed modules and sign-in, reload recovery and reward responses. The Electron UI check in `scripts/check-ui.cjs` exercises language switching, saved preferences, error messages and the journal, and generates the screenshots used on this page.

## Feedback

When opening an [issue](https://github.com/Lengader/OrbDesk/issues), include your OrbDesk version, Discord client channel and the error text from the journal. Do not post tokens, private messages or account details.

## Custom Discord installations

Open **⚙ Settings → Choose Discord.exe** and select Discord.exe, DiscordPTB.exe or DiscordCanary.exe from your installation. The path is saved for later sessions. Select the actual client executable, not Update.exe. If it is inside an app-* directory, OrbDesk looks for the latest sibling version after updates. **Use auto-detection** clears this override. Stop an active session before changing the path.

The GitHub button in the title bar opens this repository. To report a problem, use the [bug report form](https://github.com/Lengader/OrbDesk/issues/new/choose).

## License

[MIT](LICENSE) · Copyright © 2026 Lengader.
