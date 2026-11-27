<div align="center">

# OrbDesk

**Discord Quests in one window**

A Windows desktop app with an automatic quest queue, progress tracking and an event journal.

[Download for Windows](https://github.com/Lengader/OrbDesk/releases/latest) · [All releases](https://github.com/Lengader/OrbDesk/releases) · [Report an issue](https://github.com/Lengader/OrbDesk/issues)

[![Русский](https://img.shields.io/badge/Language-Русский-ac8cff?style=for-the-badge)](README.ru.md)

![OrbDesk](docs/preview.png)

</div>

## Features

- Automatic discovery of available quests and queue processing.
- Support for video, desktop play, streaming and activity tasks.
- Reward claiming with confirmation from Discord.
- Current task progress, reward count and session timer.
- Stop and skip controls, plus a journal with filters and log copying.
- Automatic waiting for Discord to load and sign in without clicking Start again.

## Quick start

1. Download `OrbDesk-0.1.0-Windows-x64.zip` from the [latest release](https://github.com/Lengader/OrbDesk/releases/latest).
2. Extract the entire archive into a separate folder.
3. Open the Discord desktop app and sign in.
4. Launch `OrbDesk.exe` and click **Начать** (Start).

If the local connection is not ready, Discord will restart. OrbDesk automatically waits for the client to load. Keep the app open until your session is finished.

Some streaming tasks require a real screen share. Complete any CAPTCHA manually in Discord. Quest availability and reward delivery are controlled by Discord. Changes to the client's internal modules may require an OrbDesk update.

The app interface is currently in Russian.

## Build from source

You need Windows x64, Node.js 22 or newer, and npm.

```sh
npm ci
npm test
npm run build
```

The application folder will be created at `dist/OrbDesk-0.1.0`. Use `npm start` to run in development mode.

The app uses Electron 45.5.0 and Node.js's built-in WebSocket implementation. It connects to the client through a local debugging port on `127.0.0.1`. No additional networking libraries are required at runtime.

## Feedback

When opening an [issue](https://github.com/Lengader/OrbDesk/issues), include your OrbDesk version, Discord client channel and the error text from the journal. Do not post tokens, private messages or account details.
