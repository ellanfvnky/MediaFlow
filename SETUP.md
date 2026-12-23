# MediaFlow – Electron Setup Guide

## Struktur Folder

```
MediaFlow-Electron/
├── bin/
│   ├── ffmpeg.exe
│   ├── ffprobe.exe
│   └── yt-dlp.exe
├── electron/                        ← Main process (Node.js)
│   ├── constants/
│   │   └── paths.js                 ← Path & direktori app
│   ├── ipc/                         ← Handler IPC per fitur
│   │   ├── converter.js
│   │   ├── devCenter.js
│   │   ├── download.js
│   │   ├── file.js
│   │   ├── history.js
│   │   ├── platform.js
│   │   ├── search.js
│   │   ├── settings.js
│   │   ├── stats.js
│   │   ├── telegram.js
│   │   └── updater.js
│   ├── services/                    ← Business logic backend
│   │   ├── converterService.js
│   │   ├── downloaderService.js
│   │   ├── ffmpegService.js
│   │   ├── historyService.js
│   │   ├── remoteConfigService.js
│   │   ├── settingsService.js
│   │   ├── statsService.js
│   │   ├── telegramService.js
│   │   ├── updaterService.js
│   │   └── ytdlpService.js
│   ├── tray/
│   │   └── tray.js
│   ├── utils/
│   │   ├── constants.js             ← APP_VERSION, NO_WINDOW
│   │   ├── platformDetect.js
│   │   └── safeSend.js
│   ├── windows/
│   │   ├── createWindow.js
│   │   └── createUserSimWindow.js
│   ├── main.js                      ← Entry point Electron
│   └── preload.js                   ← Bridge main ↔ renderer
├── public/
│   ├── icon.ico
│   ├── logo.png
│   ├── soundcloud.png
│   ├── tiktok.png
│   └── youtube.png
├── src/                             ← Renderer process (React)
│   ├── components/                  ← Reusable UI components
│   │   ├── AnnouncementPopup.jsx
│   │   ├── BugReportModal.jsx
│   │   ├── HelpDropdown.jsx
│   │   ├── MaintenancePopup.jsx
│   │   ├── Sidebar.jsx
│   │   ├── SplashScreen.jsx
│   │   ├── StatsBar.jsx
│   │   ├── TitleBar.jsx
│   │   ├── TourOverlay.jsx
│   │   └── UpdateModal.jsx
│   ├── constants/
│   │   ├── colors.js
│   │   └── typography.js
│   ├── devcenter/                   ← Developer Center (admin only)
│   │   ├── MediaFlowDevCenter.jsx
│   │   ├── components/
│   │   ├── constants/
│   │   └── pages/
│   ├── hooks/                       ← Custom React hooks
│   │   ├── useAISearch.js
│   │   ├── useDevCenter.js
│   │   ├── useLogs.js
│   │   └── usePerformance.js
│   ├── pages/                       ← Halaman utama app
│   │   ├── AISearchPage.jsx
│   │   ├── AudioToolsPage.jsx
│   │   ├── ConvertPage.jsx
│   │   ├── FilesPage.jsx
│   │   ├── HistoryPage.jsx
│   │   └── SettingsPage.jsx
│   ├── services/                    ← Service frontend (API calls)
│   │   └── aiSearchService.js
│   ├── styles/
│   │   └── globals.css
│   ├── App.jsx                      ← Root component
│   └── main.jsx                     ← Entry point React
├── .env                             ← Environment variables
├── index.html
├── jsconfig.json                    ← Alias @/ untuk VS Code
├── package.json
├── tailwind.config.js
└── vite.config.js
```

## Setup Steps

### 1. Install Node.js
Download dari https://nodejs.org (versi LTS, minimal v18)

### 2. Clone / download project
```bash
cd MediaFlow-Electron
```

### 3. Pastikan folder bin/ tersedia
```
bin/ffmpeg.exe
bin/ffprobe.exe
bin/yt-dlp.exe
```

### 4. Install dependencies
```bash
npm install
```

### 5. Jalankan development mode
```bash
npm run dev
```

### 6. Build installer
```bash
npm run build
```
Output: `dist/MediaFlow Setup x.x.x.exe`

## Import Alias

Project ini menggunakan alias `@/` yang menunjuk ke folder `src/`:

```js
// Contoh penggunaan
import { C } from '@/constants/colors'
import { useAISearch } from '@/hooks/useAISearch'
```

## Notes
- Node.js minimal v18
- Windows 10/11
- Internet required untuk yt-dlp auto-update
- File `.env` berisi konfigurasi private, jangan di-commit ke Git

---

## ⚠️ Disclaimer

MediaFlow adalah tools bantu yang memungkinkan pengguna mengunduh dan mengonversi media dari platform publik seperti YouTube, TikTok, dan SoundCloud.

**Pengguna sepenuhnya bertanggung jawab atas konten yang mereka unduh.**

Dengan menggunakan aplikasi ini, pengguna menyetujui bahwa:

- Penggunaan aplikasi ini hanya untuk keperluan pribadi dan non-komersial
- Pengguna tidak akan menggunakan hasil unduhan untuk melanggar hak cipta pihak lain
- Pengguna memahami dan mematuhi Terms of Service dari platform yang bersangkutan (YouTube, TikTok, SoundCloud, dll)
- Developer aplikasi ini tidak bertanggung jawab atas penyalahgunaan aplikasi oleh pengguna

MediaFlow tidak menyimpan, mendistribusikan, atau memonetisasi konten milik pihak lain. Semua proses berjalan secara lokal di perangkat pengguna.