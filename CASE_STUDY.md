# Bill Bachao — Engineering Case Study

## 1. The Problem

In Pakistan (especially high-heat cities like Gujranwala), residential electricity bills jump sharply once monthly consumption crosses **300 units**—moving from Rs 37/unit into the **Rs 48/unit** and **Rs 55/unit** progressive WAPDA slabs. Most homeowners only discover they crossed into an expensive slab *after* the printed bill arrives, and when they consider rooftop solar they face opaque panel quotes, guesswork sizing, and no single place to compare actual meter history against solar payback.

**Bill Bachao** solves this end to end: homeowners log meter readings (with optional meter photo uploads), see instant slab-by-slab cost breakdowns and overuse warnings, size a solar system against Gujranwala's real sunlight profile (`1 kW ≈ 120 units/month`, `5.5 peak sun hours`), pick a live solar panel from the catalog, and track a real-time quotation approval workflow with administrators.

---

## 2. Tech Choices & Why

| Layer | Choice | Why |
| --- | --- | --- |
| **Frontend** | React 19 + TypeScript + Vite + Tailwind CSS v4 | Fast developer loop, strict typing across API responses, responsive glass UI with zero-runtime CSS theming for dark/light modes. |
| **Charts** | Recharts | Composable responsive React components for the monthly WAPDA vs. Solar area chart, 5-year payback curve, and admin status pie chart. |
| **Backend** | Express 4 + TypeScript | Lightweight, battle-tested REST framework that makes middleware chains (`requireAuth`, `requireRole`, `validateBody`) transparent and easy to test with Supertest. |
| **Database** | Built-in `node:sqlite` (Node 24) with WAL mode & Foreign Keys | Eliminates native C++ compilation failures (`node-gyp`) across Windows/macOS/Linux while delivering a real ACID relational SQLite database with indexes and strict foreign-key integrity. |
| **Validation** | Zod (client + server) | Mirrors rules across both sides of the wire so users get instant inline errors while the API remains defensively validated against forged requests. |
| **Auth** | `scrypt` (`node:crypto`) + JWT (`httpOnly` cookie + Bearer) | Zero-dependency strong password hashing with per-user salts and timing-safe comparison. Accepting both cookies and `Authorization` headers seamlessly supports browsers, cross-origin deploys, and automated API tests. |
| **Real-Time** | WebSockets (`ws`) | Pushes instant overuse slab alerts (>300 units) and admin quotation approval notifications without polling overhead. |
| **File Uploads** | `multer` with MIME filtering & size caps | Real image upload storage for meter proofs with strict JPG/PNG/WebP enforcement (5 MB cap). |

---

## 3. A Technical Challenge Hit & How I Solved It

**Challenge:** Supporting *both* reliable local setup on Windows (without native C++ build toolchains) *and* seamless real-time notifications + cross-origin authentication in production deployment, while keeping automated tests fast and completely isolated.

**How I solved it:**
1. **Database Portability & Test Isolation:** Instead of pulling in native-addon SQLite drivers that often fail to compile on student Windows machines, I used Node 24's built-in `node:sqlite` (`DatabaseSync`) behind a clean `initDatabase(customPath?)` factory. Production uses a file-backed WAL database (`/app/data/bill-bachao.db`), while every Vitest + Supertest integration test spins up a fresh `:memory:` database seeded with realistic demo fixtures—running the entire API test suite deterministically in under a second with zero side effects.
2. **Dual-Mode Auth + WebSocket Handshake:** Cookies work natively in same-origin proxies and production browsers, whereas WebSocket upgrade handshakes and automated API tests are simpler with explicit tokens. Returning a signed JWT in both an `httpOnly` cookie *and* the JSON body (used for Bearer requests and `?token=` WebSocket authentication) kept security strict while avoiding broken real-time connections across Vite dev proxy and deployed origins.
3. **Referential Integrity on Delete:** Deleting a solar panel that existing quotations reference would normally break historical cost records. I modeled `plate_id` with `ON DELETE RESTRICT` and handled linked records gracefully with a `409 Conflict` API response explaining how many quotations depend on that panel, guiding admins to mark it out of stock instead.

---

## 4. Results & Next Steps

- **Full-stack MVP + 6 stretch goals delivered** (charts dashboard, search/filter/sort, file uploads, WebSocket notifications, dark/light mode, Docker + CI/CD).
- **20 automated tests** covering slab calculations, auth, RBAC, CRUD flows, cross-user isolation, file upload validation, protected routing, and form validation.
- **Next steps:** Integrate real OCR (e.g., Tesseract or Vision API) on uploaded meter photos to pre-fill numeric readings automatically, add payment gateway support (JazzCash/EasyPaisa) for site-survey deposits, and add PDF export for approved quotations.
