# NURE.UA Schedule 🎓

A modern, fast, and high-performance schedule interface for students and faculty of the Kharkiv National University of Radio Electronics (NURE).

## ✨ Key Features

- **👥 Any Group**: Pick any NURE group from a searchable list (by faculty or by name). The default group is `КІУКІу-25-1`; your choice is remembered in `localStorage`.
- **🧑‍🏫 Teacher Schedules**: Open any teacher's timetable from the search, from a lesson card or from the subjects list, and filter it by lesson type (for example, only labs) to find another group's lab to attend.
- **🔗 Shareable Links**: `?group=<id>` and `?teacher=<id>` open a specific schedule, and the browser back button returns to the previous one.
- **🚀 Zero-Delay Rendering**: Periods you have already opened render instantly. Fetched schedules are kept in an in-memory cache and refreshed in the background (stale-while-revalidate). The cache lives only for the current page session and is cleared on reload; `localStorage` stores the theme, your group and recently viewed schedules.
- **🎨 Premium UI Design**: Built with a "Typography-First" aesthetic using `shadcn/ui` components, featuring extra-bold headers, clean separators, and full theme support (Dark/Light).
- **⌛ High-Fidelity Skeletons**: Realistic loading states that mimic the actual schedule grid cards, ensuring a smooth and perceived fast loading experience.
- **📱 Robust Layout**: Multi-column flex grid with dedicated horizontal scrolling and safe padding to prevent shadow clipping on high-dpi displays.
- **📅 CIST Integration**: Reliable data fetching using the direct CIST NURE CSV export endpoint, with advanced parsing and backend-side caching.
- **🇺🇦 Full Ukrainian Support**: While documentation is in English, the application interface and schedule data are fully localized in Ukrainian.

## 🛠 Tech Stack

- **Frontend**: React 19, Vite, Tailwind CSS, Radix UI.
- **Backend**: Node.js, Express, iconv-lite (for Win-1251 decoding).

## 🚀 Getting Started

### 1. Backend Setup

Navigate to the backend directory and install dependencies:

```bash
cd backend
npm install
```

Create a `.env` file based on `.env.example` and set your preferred `PORT`.

Start the server:

```bash
node index.js
```

### 2. Frontend Setup

Navigate to the frontend directory and install dependencies:

```bash
cd frontend
npm install # or yarn install
```

Create a `.env.local` file based on `.env.example`:

```bash
VITE_API_URL=http://localhost:5000/api
```

Run the development server:

```bash
npm run dev # or yarn dev
```

## 📂 Project Structure

- `/frontend` — Main React application.
- `/backend` — Express proxy server for fetching and parsing CIST data.
- `/frontend/src/app/home/page.tsx` — The core schedule grid component logic.
- `/backend/index.js` — Server-side logic and CSV data processing.

## 📝 Configuration

The group is chosen in the app. The default group is set by `DEFAULT_GROUP` in `frontend/src/lib/target.ts`.

## 🔌 API

- `GET /api/schedule?groupId=<id>&firstDate=DD.MM.YYYY&lastDate=DD.MM.YYYY` returns `{ ok, name, lessons, legend }` for a group.
- `GET /api/schedule?teacherId=<id>&firstDate=...&lastDate=...` returns the same shape for a teacher.
- `GET /api/groups` returns all groups with their faculty.
- `GET /api/teachers` returns all teachers with their department.

## 💾 Offline Copy of the Schedule

CIST is often unavailable. The backend stores the latest copy of every schedule it fetched (one semester per group or teacher) in Upstash Redis. When CIST does not answer, it serves the saved copy and the app shows when that copy was taken. A daily Vercel Cron job (`/api/cron/refresh`) keeps the `КІУКІу-25-1` copy fresh even when nobody opens the site.

Set `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` (or connect Upstash for Redis to the Vercel project, which adds `KV_REST_API_URL` and `KV_REST_API_TOKEN`). Without them the backend keeps only an in-memory cache.
