<div align="center">
  <img src="public/logo.png" alt="MediaFlow" width="96" height="96" />
  <h1>MediaFlow</h1>
  <p><strong>Desktop Media Downloader &amp; AI Audio Workstation</strong></p>
  <p>
    Download from YouTube, TikTok, SoundCloud, and Spotify â€” plus isolate vocals/stems with 56 AI models, convert audio formats, edit ID3 metadata, and trim audio in one clean desktop app.
  </p>

  <p>
    <a href="https://github.com/ellanfvnky/MediaFlow/releases/latest">
      <img src="https://img.shields.io/github/v/release/ellanfvnky/MediaFlow?style=flat-square&color=7C3AED&label=Latest%20Release" alt="Latest Release" />
    </a>
    <a href="https://github.com/ellanfvnky/MediaFlow/releases">
      <img src="https://img.shields.io/github/downloads/ellanfvnky/MediaFlow/total?style=flat-square&color=6366F1&label=Downloads" alt="Total Downloads" />
    </a>
    <a href="LICENSE">
      <img src="https://img.shields.io/github/license/ellanfvnky/MediaFlow?style=flat-square&color=10B981" alt="GPL-3.0 License" />
    </a>
    <img src="https://img.shields.io/badge/Platform-Windows%20x64-0078D4?style=flat-square" alt="Windows x64" />
  </p>

  <p>
    <a href="https://github.com/ellanfvnky/MediaFlow/releases/latest"><strong>Download Latest Installer (.exe)</strong></a>
    &nbsp;Â·&nbsp;
    <a href="https://github.com/ellanfvnky/MediaFlow/issues/new?labels=bug">Report a Bug</a>
    &nbsp;Â·&nbsp;
    <a href="#development">Build from Source</a>
  </p>
</div>

---

## Features

- **Multi-Platform Downloader** â€” Download audio (`MP3` up to 320 kbps), video (`MP4` up to 4K 2160p), or cover `Artwork` from **YouTube**, **TikTok**, **SoundCloud**, and **Spotify** (with automatic ID3 metadata & high-res cover art embedding).
- **AI Stem Separator (56 Models)** â€” Local, offline vocal & instrument separation powered by `audio-separator` with **Mel-Band RoFormer Deux** as default, lossless **WAV / FLAC / MP3** output, and a unified 2-layer waveform mixer with DAW-style **Solo / Mute** and **Karaoke / Acapella** presets.
- **Audio Format Converter** â€” Convert local audio/video files to `WAV`, `FLAC`, `MP3`, `AAC`, `OGG`, or `OPUS` with bit-depth and bitrate presets.
- **ID3 Metadata Editor** â€” Automatically reads existing tags & embedded cover art on file drop, and lets you edit Title, Artist, Album, Year, Track, Disc, Genre, Composer, Comment, and custom cover art.
- **Visual Audio Trimmer** â€” Real waveform timeline with draggable start/end handles, live preview playback, and Fade-In / Fade-Out support.
- **Chord Finder** â€” Search and view guitar/piano song chords directly inside the app.
- **Smart File Library & Activity History** â€” Dedicated auto-saved folders per tool (`Audio Converter`, `AI Stems`, `Metadata`, `Trimmed`), instant file refresh, and unified Activity History.
- **4 Languages** â€” Full interface localization in **English**, **Indonesia**, **EspaÃ±ol**, and **æ—¥æœ¬èªž**.
- **In-App Auto-Updater** â€” Automatic update checks via GitHub Releases with live download progress and one-click **Restart & Install**, plus daily background `yt-dlp` updates.

---

## Screenshots

<img width="1200" height="820" alt="Screenshot 2026-12-23 171910" src="https://github.com/user-attachments/assets/86ee681a-911c-4bc0-997e-0bcb062d7c36" />


---

## Installation (Windows)

1. Download **`MediaFlow Setup 4.1.0.exe`** from the [Latest Release](https://github.com/ellanfvnky/MediaFlow/releases/latest).
2. Run the installer and follow the setup wizard.
3. Launch **MediaFlow**.

### System Requirements

- **OS:** Windows 10 / 11 (64-bit)
- **RAM:** 4 GB minimum *(8 GB+ recommended for AI Stem Separator)*
- **Storage:** 1 GB minimum *(additional space required if downloading AI models)*

---

## Development

### Prerequisites

- [Node.js](https://nodejs.org/) 18+
- Windows binaries placed in `bin/`:
  - `ffmpeg.exe` & `ffprobe.exe` (from [gyan.dev FFmpeg builds](https://www.gyan.dev/ffmpeg/builds/))
  - `yt-dlp.exe` (auto-downloaded on first launch if missing, or from [yt-dlp releases](https://github.com/yt-dlp/yt-dlp/releases))

### Run Locally

```bash
git clone https://github.com/ellanfvnky/MediaFlow.git
cd MediaFlow
npm install
npm run dev
```

### Build Production Installer

```bash
npm run build
```

The NSIS installer (`.exe`), `.blockmap`, and `latest.yml` will be generated in `dist/`.

---

## Tech Stack

- **Desktop:** Electron 28 + `electron-builder` + `electron-updater`
- **Frontend:** React 18 + Vite 5 + Tailwind CSS + Lucide Icons
- **Media & AI:** `yt-dlp`, `FFmpeg` / `FFprobe`, `node-id3`, `audio-separator` (Mel-Band RoFormer / BS-RoFormer / Demucs)

---

## License

Released under the [GNU GPL v3 License](LICENSE). Designed & developed by **Ellan Fvnky**.
