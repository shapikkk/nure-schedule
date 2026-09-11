# NURE.UA Schedule 🎓

A modern, fast, and high-performance schedule interface for students and faculty of the Kharkiv National University of Radio Electronics (NURE).

## ✨ Key Features

- **🚀 Zero-Delay Rendering**: Periods you have already opened render instantly. Fetched schedules are kept in an in-memory cache and refreshed in the background (stale-while-revalidate). The cache lives only for the current page session and is cleared on reload; `localStorage` stores just the selected theme and the group name.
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
VITE_GROUP_ID=11881850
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

The project identifies groups via a unique `VITE_GROUP_ID`. Ensure you provide the correct ID for your group in your environment variables or constants to see the relevant schedule information.
