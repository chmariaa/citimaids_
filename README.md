# CitiMaids 

> **Professional Cleaning Services Platform — Abu Dhabi, UAE**

A full-stack web platform for CitiMaids, a premium cleaning service company. It includes a customer-facing website, an internal admin panel, and a RESTful API — all in one monorepo.

---

## Features

### Customer Portal
- Browse **Cleaning & outdoor maintenance services** across Residential, Commercial, Specialized, and Outdoor categories
- **Smart booking wizard** with category tab filters, territory/city rules, dynamic field requirements, rate units, and task checklists
- **WhatsApp dispatch** — booking details formatted directly for the business WhatsApp workflow
- **Live booking tracker** — 4-step dispatch timeline lookup on `/track-booking`
- **Project Portfolio showcase** — filterable completed work gallery (`/portfolio`) with photos and MP4 video walkthroughs
- **Hero video & Before/After sliders** — 1-to-1 matched transformation comparisons
- **3-Language localization** — dynamic English (`en`), Arabic (`ar` with RTL layout), and Filipino (`fil`) UI switching, plus Maintenance Mode support
- **Legal pages** — dedicated Terms of Service (`/terms`) and Privacy Policy (`/privacy`) routes linked from the footer
- Fully responsive, mobile-first design

### Admin Panel
- **Live dashboard** — revenue, bookings, dispatch schedule, inquiries, and client KPIs at a glance
- **Booking management** — view, filter, customize workflow statuses, and update appointments
- **Billing & payment tracking** — auto-generated invoices, payment status updates, refunds, and transaction ledger
- **Client CRM** — full booking history and spend metrics per client
- **Service catalogue editor** — add, edit, toggle active/inactive, and drag-to-reorder services
- **Portfolio Studio** — draft/preview/publish showcase items with multi-image/MP4 upload and preset templates
- **Reviews & Inquiries management** — moderate customer testimonials and track contact inquiries
- **Operational analytics reports** — overview, bookings, clients, services, and revenue views with PostgreSQL/MySQL support
- **Settings & Access Control** — manage admin roles (`EnsureAdminRole`), email 2FA & recovery codes, session inactivity timeout (`EnforceSessionTimeout`), login history audit trail, notification logs, scheduled reminders (`routes/console.php`), localization/currency, and booking rules

---

## Architecture

```
citimaids_/
├── citimaids-api/        ← Laravel 13 REST API (Sanctum, Eloquent, Docker)
├── citimaids-frontend/   ← React 19 + Vite 8 SPA (Customer + Admin)
├── docs-site/            ← Docusaurus 3 Developer Documentation
├── postman/              ← Postman CitiMaids API Collection & Environments
├── QA_CHECKLIST.md       ← Daily, PR, Weekly, and Pre-Demo QA Routine
├── README.md
└── WALKTHROUGH.md
```

The frontend communicates with the API over HTTP (Axios). Admin routes use Laravel Sanctum token-based authentication with optional email 2FA, role checks, and configurable inactivity expiration.

---

## Tech Stack

| Layer | Technology |
|---|---|
| **Backend** | Laravel 13 (PHP 8.3 / 8.4) |
| **Auth & Security** | Laravel Sanctum, Email 2FA + Recovery Codes, RBAC (`EnsureAdminRole`), Session Timeout |
| **Database** | MySQL 8 (local dev), PostgreSQL (Render production), SQLite `:memory:` (automated tests) |
| **Frontend** | React 19 + Vite 8 |
| **Styling** | TailwindCSS 4 |
| **Routing** | React Router 7 |
| **HTTP Client** | Axios |
| **Testing & QA** | PHPUnit, Laravel Pint, Larastan, Vitest, Playwright + Axe, ESLint, Prettier, GitHub Actions CI |
| **Containerization** | Docker (Render deployment) |
| **API & Docs** | Postman Collections + Docusaurus 3 |

---

## Quick Start

### Prerequisites

- PHP 8.3+, Composer 2.x
- Node.js 20+ (CI uses Node 22), npm 10+
- MySQL 8+ or PostgreSQL (automated PHPUnit tests run in-memory on SQLite)

### 1. Clone

```bash
git clone https://github.com/Cloyd-glitch/citimaids_.git
cd citimaids_
```

### 2. Backend (API)

```bash
cd citimaids-api
composer install
cp .env.example .env
php artisan key:generate
# Configure DB credentials in .env, then:
php artisan migrate
php artisan db:seed
php artisan serve
# → http://localhost:8000
```

### 3. Frontend

```bash
cd citimaids-frontend
npm install
# Set VITE_API_URL=http://localhost:8000/api in .env
npm run dev
# → http://localhost:5173
```

##  Documentation

Full developer documentation is available in the `docs-site/` Docusaurus site:

```bash
cd docs-site
npm install
npm start
# → http://localhost:3000
```

| Section | Description |
|---|---|
| [Getting Started](docs-site/docs/getting-started/introduction.md) | Installation, prerequisites, project structure |
| [Backend API](docs-site/docs/backend/overview.md) | Laravel architecture, models, API routes reference |
| [Database Schema](docs-site/docs/backend/database.md) | All tables, columns, and ER diagram |
| [Frontend](docs-site/docs/frontend/overview.md) | React architecture, pages, and components |
| [Deployment](docs-site/docs/deployment/api-deploy.md) | Production deployment guides (Docker, VPS, static hosting) |
| [Contributing](docs-site/docs/contributing/guide.md) | Branching, commit conventions, code style |

---

## Project Structure (Overview)

<details>
<summary>citimaids-api (Laravel 13)</summary>

```
citimaids-api/
├── app/
│   ├── Http/Controllers/Api/   ← 14 controllers (Auth, AdminAccount, Booking, Client, Dashboard, Portfolio, Reports, etc.)
│   ├── Http/Middleware/        ← EnsureAdminRole, EnforceSessionTimeout
│   ├── Models/                 ← 14 models (Booking, Client, LoginHistory, NotificationLog, Payment, PortfolioProject, Service, etc.)
│   └── Services/               ← BookingNotificationService, SecurityService, AdcbPacePayService (stub)
├── database/
│   ├── migrations/             ← 30 migrations (MySQL, PostgreSQL & SQLite compatible)
│   └── seeders/                ← 8 seeders (Admin, Services, Settings, Portfolio, Demo data)
├── routes/
│   ├── api.php                 ← Public & Sanctum-protected REST endpoints
│   └── console.php             ← Scheduled notification reminders & digests (Asia/Dubai)
├── tests/                      ← Feature & Unit test suites
└── Dockerfile                  ← Render container build definition
```

</details>

<details>
<summary>citimaids-frontend (React 19)</summary>

```
citimaids-frontend/
├── src/
│   ├── pages/                  ← 11 customer pages (12 routes, including Portfolio & LegalPage) + 12 admin pages
│   ├── components/             ← Navbar, Footer, BeforeAfterSlider, ErrorBoundary, etc.
│   ├── hooks/                  ← useServices, useSettings, usePortfolio, useReviews
│   ├── context/                ← AuthContext
│   └── utils/                  ← i18n (en/ar/fil), formatters, bookingStatuses, bookingForm, portfolio, whatsapp
├── e2e/                        ← Playwright E2E + Axe WCAG accessibility tests
└── public/                     ← Video, images, favicon, brand badge
```

</details>

---

## API & Postman Reference

Key public and admin REST endpoints are documented in [`docs/backend/routes.md`](docs-site/docs/backend/routes.md) and bundled as an importable workspace under [`postman/collections/CitiMaids API/`](postman/collections/CitiMaids%20API).

| Group | Key Endpoints | Access |
|---|---|---|
| **Auth & Security** | `POST /api/auth/login`, `POST /api/auth/two-factor/verify`, `POST /api/auth/logout-all`, `GET /api/auth/login-history` | Public login / Sanctum |
| **Catalog & Showcase** | `GET /api/services`, `GET /api/portfolio`, `GET /api/portfolio/media/{filename}`, `GET /api/settings`, `GET /api/reviews` | Public |
| **Bookings & Tracking** | `GET /api/bookings/availability`, `POST /api/bookings`, `GET /api/bookings/track` | Public |
| **Admin Operations** | `/api/dashboard/stats`, `/api/bookings/*`, `/api/clients/*`, `/api/payments/*`, `/api/transactions/*`, `/api/reports/*` | Sanctum Auth |
| **Governance & RBAC** | `PUT /api/settings`, `/api/admin/users/*`, `/api/admin/notifications/*`, `/api/admin/portfolio/*` | Sanctum + Admin Role (`EnsureAdminRole` for Settings/Users/Logs) |

---

## 🧪 Testing & Quality Assurance

> 📋 **Team Routine Checklist**: See [QA_CHECKLIST.md](QA_CHECKLIST.md) for our daily coding checklist, pull request review steps, and pre-demo verification guide.

CitiMaids includes a full suite of quality assurance, testing, and static analysis tools across both backend and frontend layers.

### 1. Backend Testing & Quality (`citimaids-api`)

Navigate to `citimaids-api` before running:

```powershell
cd citimaids-api

# Run PHPUnit tests (uses fast, non-destructive SQLite in-memory)
composer test
# or: vendor/bin/phpunit

# Check PHP code style with Laravel Pint
composer lint
# or: vendor/bin/pint --test

# Automatically fix code formatting with Laravel Pint
composer lint:fix
# or: vendor/bin/pint

# Run static analysis with Larastan (PHPStan for Laravel)
composer phpstan

# Run dependency security audit
composer audit
```

### 2. Frontend Testing & Quality (`citimaids-frontend`)

Navigate to `citimaids-frontend` before running:

```powershell
cd citimaids-frontend

# Run Vitest unit & component tests
npm run test

# Run Vitest in interactive watch mode (reruns on file changes)
npm run test:watch

# Run Playwright End-to-End (E2E) & accessibility tests
npm run test:e2e

# Run Playwright with interactive visual UI
npm run test:e2e:ui

# Check code formatting with Prettier
npm run format:check

# Automatically fix formatting with Prettier
npm run format

# Run ESLint linter
npm run lint

# Run security audit on npm dependencies
npm run audit
```

### 3. Continuous Integration (CI)

A GitHub Actions pipeline (`.github/workflows/ci.yml`) runs automatically on every push and pull request to `main`, `master`, and `develop` branches:
- **Backend Job**: Sets up PHP 8.4, verifies Laravel Pint formatting, runs Larastan (PHPStan) static analysis, and executes PHPUnit against in-memory SQLite.
- **Frontend Job**: Sets up Node 22, checks Prettier formatting, runs Vitest component tests, and builds the Vite production bundle. *(ESLint is available locally via `npm run lint`.)*
- **E2E Job**: Boots the Vite server and runs Playwright Chromium browser tests with automated Axe accessibility audits.

---

## Current Scope & Pre-Client Handover Roadmap

Before migrating hosting, domain, and database ownership into the client's commercial accounts, the following production hardening items are tracked on the handover checklist:

- **Legal Copy Sign-Off:** `/terms` and `/privacy` routes currently present draft UAE cleaning-service policies; replace with final business-owner-approved legal copy before live commercial launch.
- **Payment Gateway Status:** Online bookings default to WhatsApp dispatch coordination and cash/invoice settlement; [`AdcbPacePayService.php`](citimaids-api/app/Services/AdcbPacePayService.php) is a sandbox stub requiring official merchant credentials if live card payments are enabled later.
- **Booking & Tracker Hardening:** Move quote calculation strictly server-side in `BookingController::store()`, require an unguessable tracking verification code on `BookingController::track()`, and add route rate-limiting (`throttle:`) across public submission endpoints.
- **Production Infrastructure & Security:** Restrict `cors.php` to `FRONTEND_URL`, add proxy trust configuration for HTTPS behind Render, upgrade Composer packages (`composer update`), move off Render Free PostgreSQL (which expires after 30 days) onto a paid backed-up database plan, run a non-ephemeral web server, and provide a plain-language Owner Guide.

---

## Contributing

Contributions are welcome! Please read the [Contributing Guide](docs-site/docs/contributing/guide.md) before submitting a pull request.

1. Fork the repository
2. Create your branch: `git checkout -b feature/my-feature`
3. Commit using [Conventional Commits](https://www.conventionalcommits.org/)
4. Push and open a Pull Request against `main`

---

##  License

This project is proprietary software owned by CitiMaids. All rights reserved.

---

##  Contact

**CitiMaids — Professional Cleaning Services**
- 📍 Aljazeera Tower, Room 45, Hamdan St, Abu Dhabi, UAE
- 📞 +971 52 634 9461 / +971 58 175 3958
- 📧 info@citi-maids.com
- 💬 [WhatsApp](https://wa.me/971526349461)
- 🌐 [citi-maids.com](https://citi-maids.com)
