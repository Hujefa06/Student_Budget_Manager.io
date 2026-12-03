# Spend Wise – Smart Student Budget Manager

**Spend Wise** (`Student_Budget_Manager.io`) is an offline-first, Progressive Web App (PWA) built for students to track daily expenses and income, manage monthly category budgets, monitor savings goals, and analyze spending patterns with interactive charts.

## Features

- **8 Complete Views**:
  1. **Landing Page** — Overview, 3D glassmorphic wallet preview, quick-start onboarding, and optional student sample dataset.
  2. **Dashboard** — Animated counters for Available Balance, Monthly Income, Monthly Expenses, Remaining Budget, and Total Savings, plus budget alerts, recent transactions, charts, and real-data smart insights.
  3. **Add Transaction** — Add or edit expenses and income across student-friendly categories (`Food`, `Education`, `Transportation`, `Shopping`, `Entertainment`, `Healthcare`, `Bills`, `Other`) with strict input validation.
  4. **Transaction History** — Search, filter by type/category/date range, sort, edit, delete, export CSV, and import CSV with row-by-row validation.
  5. **Budget Planner** — Set monthly overall and category-wise budgets with live spent/remaining calculations, progress bars, and proactive warning notifications (`>= 80%` and `>= 100%`).
  6. **Savings Goals** — Create, edit, delete, and contribute to goals with animated circular progress rings and target date countdowns.
  7. **Analytics & Reports** — Interactive Recharts visualizations (Expense Category Pie, Monthly Spending Bar, Income vs Expense Area, Savings Progress Bar), deterministic Smart Spending Insights, and printable monthly reports.
  8. **Settings** — Dark (Deep Navy) & Light (Frost) themes, multi-currency switcher (**INR ₹** default + USD, EUR, GBP, JPY, CAD, AUD), student profile, JSON full backup/restore, and PWA/offline diagnostics.

- **Offline-First & Cloud Sync Architecture**:
  - Persistent local storage via **IndexedDB** (`spendwise_db`) for transactions, budgets, savings goals, settings, and an offline `sync_queue` isolated per authenticated user.
  - **Supabase Integration**: Authentication (sign up, sign in, logout, password reset), PostgreSQL persistence (`profiles`, `transactions`, `budgets`, `savings_goals`), Row Level Security (`auth.uid()`), and automatic online/offline synchronization.
  - Installable **PWA** powered by `vite-plugin-pwa` (Workbox service worker caching app shell & static assets).
  - Live **Online / Offline / Syncing / Synced / Sync failed** status indicator in the header.

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite 8
- **Styling**: Tailwind CSS v4 (glassmorphism, 3D tilt cards, dark/light themes)
- **Charts & Icons**: Recharts, Lucide React
- **Backend & Auth**: Supabase (`@supabase/supabase-js`, PostgreSQL + RLS)
- **Offline Storage & PWA**: Native IndexedDB wrapper + `vite-plugin-pwa`

## Supabase Setup

1. Copy `.env.example` to `.env` (never commit `.env`):
   ```bash
   cp .env.example .env
   ```
2. Add your Supabase Project URL (`VITE_SUPABASE_URL`) and Anon/Publishable Key (`VITE_SUPABASE_ANON_KEY`).
3. Run [`supabase/schema.sql`](supabase/schema.sql) in your Supabase **SQL Editor** to create tables, indexes, triggers, grants, and Row Level Security policies.
4. For GitHub Pages deployment, add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` as **Repository Secrets** in GitHub (`Settings -> Secrets and variables -> Actions`).

## Running Locally

### Prerequisites

- **Node.js** 20+ (tested on Node v26.13.0)
- **npm** 10+

### Installation & Development

```bash
# Install dependencies
npm install

# Start the development server
npm run dev
```

Open the local URL printed by Vite (typically `http://localhost:5173`).

### Lint, Type-Check & Production Build

```bash
# Run linter
npm run lint

# Type-check and build production bundle (including PWA service worker)
npm run build

# Preview production build locally (recommended for testing PWA offline caching)
npm run preview
```

## Project Structure

```text
src/
  components/
    charts/       # Recharts visualizations
    layout/       # Responsive AppShell (sidebar, topbar, mobile nav)
    ui/           # AnimatedBackground, TiltCard, AnimatedNumber, Modals, Toasts
  constants/      # Categories, currencies, defaults, navigation metadata
  context/        # FinanceContext reactive state & IndexedDB orchestration
  db/             # Native IndexedDB repository (`spendwise_db`) & sample dataset
  hooks/          # useAnimatedNumber, useOnlineStatus, usePwaInstall
  pages/          # All 8 application pages
  types/          # TypeScript interfaces & sync-ready entity types
  utils/          # Currency formatting, validation, calculations, insights, CSV
```
