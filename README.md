# ⚡ Bill Bachao — Full-Stack Solar Sizing & WAPDA Bill Platform

**Made in Gujranwala for Pakistan.**  
A portfolio-ready, full-stack production web application that helps Pakistani households understand progressive WAPDA electricity slabs, track meter readings with photo uploads, size rooftop solar systems using local peak-sun-hour data (5.5 hrs/day, 1 kW ≈ 120 units/month), compare live solar panel prices, and manage real-time quotation approvals.

> Looking for the engineering write-up? Read [CASE_STUDY.md](./CASE_STUDY.md).  
> The original static HTML prototype is preserved in [`legacy-static/`](./legacy-static/).

---

## ✨ Capstone Requirements Coverage

| Requirement | Implementation |
| --- | --- |
| **4–5+ Distinct Pages/Views** | **10 views**: Landing (`/`), Login (`/login`), Register (`/register`), Dashboard (`/dashboard`), Meter Readings & Bill Predictor (`/readings`), Solar Calculator (`/calculator`), Plates Catalog (`/plates`), Quotations Manager (`/quotations`), Admin Console (`/admin`), Contact (`/contact`) |
| **Full CRUD on 2+ Related Resources** | **4 relational SQLite tables** with foreign keys: `plates` (Admin CRUD), `meter_readings` (Owner/Admin CRUD), `quotations` (linked to `users` + `plates` + optional `meter_readings`, full CRUD), plus `notifications` & `contact_inquiries` |
| **Real Database Persistence** | Relational SQLite (`node:sqlite` built into Node 24) with WAL mode, foreign keys, indexes, and idempotent seed script |
| **Auth + Protected Routes + RBAC** | `scrypt` salted password hashing + timing-safe comparison, signed JWT (`httpOnly` cookie + Bearer header), `<ProtectedRoute />`, `<AdminRoute />`, backend `requireAuth` & `requireRole('admin')`, ownership isolation |
| **Client + Server Validation** | Shared **Zod** schemas with inline field errors on frontend and structured 400 `fieldErrors` payloads from backend |
| **Loading / Error / Empty States** | Reusable `<LoadingState />`, retryable `<ErrorState />`, actionable `<EmptyState />`, toast feedback |
| **Responsive, Polished UI** | Mobile-first Tailwind CSS v4 design with glass cards, sticky navbar, mobile drawer, dark & light themes |
| **10+ Automated Tests** | **20 tests** across backend (`vitest` + `supertest`) and frontend (`vitest` + React Testing Library) |
| **Stretch Goals** | Charts dashboard (`recharts`), live search/filter/sort, meter photo uploads (`multer`), real-time WebSocket notifications (`ws`), dark/light mode, Docker & GitHub Actions CI |

---

## 🏗️ Architecture Overview

```mermaid
flowchart LR
  subgraph Client["React 19 + TypeScript + Vite"]
    UI["10 Views + Tailwind v4"]
    Charts["Recharts Analytics"]
    AuthCtx["AuthContext + WS Client"]
  end

  subgraph Server["Express 4 + TypeScript (Node 24)"]
    API["REST API (/api/*)"]
    AuthMW["JWT Auth + RBAC"]
    Zod["Zod Validation"]
    WS["WebSocket Hub (/ws)"]
    Multer["Multer Upload Service"]
  end

  subgraph Storage["Persistence"]
    DB[("SQLite (node:sqlite)")]
    Disk["/uploads Meter Photos"]
  end

  UI --> AuthCtx
  UI --> Charts
  AuthCtx -->|"HTTPS / Cookies + Bearer"| API
  AuthCtx <-->|"ws:// Token Auth"| WS
  API --> AuthMW --> Zod --> DB
  API --> Multer --> Disk
  API -->|"Real-time events"| WS
```

### Entity-Relationship Diagram

```mermaid
erDiagram
  USERS ||--o{ METER_READINGS : logs
  USERS ||--o{ QUOTATIONS : requests
  USERS ||--o{ NOTIFICATIONS : receives
  PLATES ||--o{ QUOTATIONS : powers
  METER_READINGS ||--o| QUOTATIONS : informs

  USERS {
    int id PK
    string name
    string email UK
    string password_hash
    string role
    string city
  }
  PLATES {
    int id PK
    string brand
    string model
    int wattage
    int price_pkr
    string panel_type
    real efficiency
    int stock_qty
  }
  METER_READINGS {
    int id PK
    int user_id FK
    real previous_reading
    real current_reading
    real units_consumed
    int estimated_bill_pkr
    string slab_status
    string reading_month
    string photo_url
  }
  QUOTATIONS {
    int id PK
    int user_id FK
    int plate_id FK
    int reading_id FK
    real system_kw
    int plates_count
    int estimated_cost_pkr
    int monthly_saving_pkr
    string status
  }
```

---

## 🔑 Demo Accounts (Seeded Automatically)

| Role | Email | Password |
| --- | --- | --- |
| **Admin** | `admin@billbachao.pk` | `Admin123!` |
| **User** | `ali@billbachao.pk` | `User123!` |
| **User** | `fatima@billbachao.pk` | `User123!` |

Quick-fill buttons are also available directly on the `/login` screen.

---

## 🚀 Local Setup

### Prerequisites
- **Node.js 22.5+ or 24+** (uses built-in `node:sqlite` — zero C++ build tools needed)
- **npm 10+**

### 1. Install dependencies
```bash
npm install
npm run install:all
```

### 2. Run in development (starts both API & Vite client)
```bash
npm run dev
```
- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:4000/api/health`
- WebSocket: `ws://localhost:4000/ws`

The SQLite database auto-initializes and seeds demo data on first server boot.

### 3. Run checks & automated tests
```bash
npm run typecheck
npm test
npm run build
```

---

## 🐳 Docker Deployment

Run the full production app (Express API + compiled React SPA) in a single container:

```bash
docker compose up --build
```
Open `http://localhost:4000`.

---

## 🌐 Live Deployment (GitHub + Render / Vercel)

1. **Create a public GitHub repository** and push this project:
   ```bash
   git init
   git add .
   git commit -m "feat: Bill Bachao full-stack capstone app"
   git branch -M main
   git remote add origin https://github.com/<your-username>/bill-bachao.git
   git push -u origin main
   ```
2. **Deploy unified full-stack app on Render (recommended):**
   - Click **New → Blueprint** on [Render](https://render.com) and select your GitHub repo.
   - Render automatically detects [`render.yaml`](./render.yaml) and builds the multi-stage [`Dockerfile`](./Dockerfile) with a persistent disk mounted at `/app/data` and auto-generated `JWT_SECRET`.
3. **Optional split deployment (Frontend on Vercel + Backend on Render):**
   - Deploy `client/` on Vercel (uses [`client/vercel.json`](./client/vercel.json) SPA rewrite).
   - Set Vercel environment variables: `VITE_API_URL=https://<your-api>.onrender.com/api` and `VITE_WS_URL=wss://<your-api>.onrender.com/ws`.
   - Set Render environment variable: `CLIENT_ORIGIN=https://<your-app>.vercel.app`.

---

## 📡 API Reference

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Health check |
| `GET` | `/api/solar/slabs` | Public | WAPDA progressive slab definitions |
| `GET` | `/api/solar/estimate?units=600` | Public | Quick bill + solar sizing estimate |
| `POST` | `/api/auth/register` | Public | Register user account |
| `POST` | `/api/auth/login` | Public | Authenticate & receive JWT |
| `POST` | `/api/auth/logout` | Public | Clear session cookie |
| `GET` | `/api/auth/me` | Auth | Fetch current user |
| `GET` | `/api/plates` | Public | Search, filter & sort solar plates |
| `POST/PUT/DELETE` | `/api/plates/:id?` | Admin | Manage solar plate catalog |
| `GET/POST/PUT/DELETE` | `/api/readings/:id?` | Auth (Owner/Admin) | Meter readings CRUD + slab calculation |
| `POST` | `/api/uploads/meter-photo` | Auth | Upload meter image (JPG/PNG/WebP, 5MB) |
| `GET/POST/PUT/DELETE` | `/api/quotations/:id?` | Auth (Owner/Admin) | Quotations CRUD & admin approval |
| `GET` | `/api/dashboard/summary` | Auth | User KPI metrics & monthly trend |
| `GET` | `/api/dashboard/admin` | Admin | Admin analytics, users, inquiries |
| `GET/POST/PATCH` | `/api/notifications/*` | Auth | Live notification feed & read state |
| `POST` | `/api/contact` | Public | Submit contact inquiry |
