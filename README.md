# Personal Routine OS ⚡

A private, local-first personal-space web application combining a YouTube-style video lecture library, card-based markdown and mind-map notes library, and an intelligent routine & productivity operating system with an AI schedule planner.

## ✨ Core Pillars & Features

- **Smart Dashboard**: Real-time routine timeline, top priority tasks with deadline risk warnings, habit checklist, study momentum ring, and Routine Health Score (/100) with detailed factor breakdown.
- **"What should I do now?"**: Context-aware intelligence engine that balances current schedule blocks, pending deadlines, energy level, and cognitive state to recommend the highest-leverage immediate action with 1-click focus start.
- **Vertical Routine Timeline**: 15-minute snap resolution, profile switching (Bootcamp, College, Exam, Work, Vacation), and adaptive rescheduling when sessions are missed with plain-English human explanations.
- **AI Schedule Planner**: Natural-language input ("I have college 10–8 and need 2 hours for Python") with structured preview, conflict detection (overlaps, impossible totals, lack of sleep), and confirmation before applying.
- **Study Mode (40-Day AI Engineer Bootcamp)**: Seeded 40-day curriculum with 5 phases, 160 sessions (s1..s4), live progress tracking, and 1/3/7/14/30-day spaced repetition revision scheduling.
- **YouTube-Style Lectures Library**: Paste any YouTube URL (auto-fetched thumbnail, title, duration), view cards with duration badges and watched progress bars, and take timestamped notes in a synchronized side panel.
- **Notes & Mind Maps**: Discover Mind Maps card aesthetics, Markdown editor with live preview, code syntax highlighting, [[links]], checklists, and visual node tree architecture.
- **Deep Work Focus Mode**: Distraction-free Pomodoro timer (configurable 25/5), ambient pink noise generator (Web Audio API), task switcher, and session logging.
- **Local-First & Offline PWA**: Powered by Dexie (IndexedDB) with full offline support, service worker caching, and one-click JSON backup & restore.
- **Privacy & Security**: Optional 4-digit passcode lock. No account or remote tracking required.

---

## 🛠️ Tech Stack

- **Frontend**: React 19, TypeScript, Tailwind CSS, Vite, Zustand
- **Local Storage**: Dexie (IndexedDB) with 19 structured tables
- **PWA**: `vite-plugin-pwa` with auto-updating Service Worker & Web App Manifest
- **AI Backend**: Express server proxy with `@google/genai` (Gemini 3.8 Flash)
- **Audio & Animations**: Web Audio API (synthetic pink noise), `canvas-confetti`

---

## 🚀 Getting Started

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment (Optional for AI features)
Copy `.env.example` to `.env` and configure your `GEMINI_API_KEY`:
```bash
GEMINI_API_KEY="your-gemini-api-key"
```
*(Note: If no key is set, Personal Routine OS gracefully runs using intelligent heuristic scheduling and local algorithms).*

### 3. Start Development Server
```bash
npm run dev
```
Open `http://localhost:3000` in your browser.

---

## ⌨️ Keyboard Shortcuts

- <kbd>N</kbd> — Quick add new task with natural language parsing
- <kbd>F</kbd> — Jump immediately to Deep Work Focus Mode
- <kbd>/</kbd> — Focus global search bar

---

## 🧪 Unit Tests

Run the deterministic test suite verifying the Routine Health Score, Adaptive Rescheduler, and Deadline Risk formulas:
```bash
npx tsx -e "import { runAllUnitTests } from './src/utils/tests'; runAllUnitTests();"
```
