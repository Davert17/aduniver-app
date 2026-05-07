# Проєкт: AdUniver CRM

## 1) Призначення
AdUniver CRM — внутрішня система рекламної агенції для повного циклу роботи з digital/offline рекламою:
- прийом заявок від клієнтів;
- постановка/супровід задач між ролями;
- створення та публікація рекламних сутностей;
- робота з білбордами, бронюваннями, балансом і фінансовою аналітикою;
- трекінг кліків і AI-генерація рекламних чернеток.

---

## 2) Технічний стек
- **Next.js 16.2.4** (App Router)
- **React 19**, **TypeScript**
- **MUI 9** + DataGrid + Charts
- **NextAuth (credentials + JWT)**
- **MongoDB + Mongoose**
- **Zod** для валідації payload
- **Docker / docker-compose**

---

## 3) Архітектура (по шарах)
### Presentation
- `src/app/**/page.tsx` — серверні сторінки.
- `src/components/**` — UI-компоненти, таблиці, форми, Kanban, карти, графіки.

### API
- `src/app/api/**/route.ts` — REST-like route handlers.
- `src/app/track/[token]/route.ts` — redirect + click tracking endpoint.

### Domain/Application services
- `src/lib/**`:
  - auth/roles/permissions;
  - ad accounts/domain rules;
  - simulator state aggregation;
  - click tracking;
  - AI generation (Gemini);
  - helper utils (zip, tracking token generation).

### Data
- `src/models/**` — Mongoose моделі.
- `src/lib/db.ts` — connection cache/pool для Mongo.

---

## 4) Поточна структура директорій
- `src/app` — сторінки, API, middleware-зони.
- `src/components` — reusable UI.
- `src/models` — доменні сутності БД.
- `src/lib` — бізнес-логіка і правила доступу.
- `src/theme` — MUI theme.
- `src/types` — розширення типів (в т.ч. next-auth).
- `docs` — UML-діаграми.

---

## 5) Доменні сутності (що реалізовано в БД)
- `User` (ролі, баланс, платіжні картки, активність)
- `AdRequest` (workflow-заявка)
- `AdRequestMessage` (чат по заявці)
- `LandingSiteAd`
- `OutdoorScreenAd`
- `SocialBannerAd`
- `Billboard`
- `PublicationBooking`
- `BalanceTopUp`
- `GoogleAdsAccount`
- `FacebookAdsAccount`
- `Click`

---

## 6) Ролі та доступ
Ролі: `admin`, `client`, `manager`, `developer`, `designer`.

Ключові правила:
- `client` створює **заявки**, але не створює ads напряму.
- `admin/manager` управляють більшістю операційних сутностей.
- `developer/designer` працюють із призначеними заявками/етапами.
- обмеження доступу інкапсульовані у `src/lib/*` (`ads-permissions`, `ad-requests`, `billboards`, `users-management`, `clicks`, `simulator`).

---

## 7) Реалізовані модулі
### 7.1 Авторизація та акаунт
- логін через NextAuth credentials (`/login`);
- JWT session з роллю;
- профіль користувача (`/account`): оновлення email/імені/пароля;
- для клієнта: збереження карток і робота з балансом.

### 7.2 Користувачі
- `customers` та `staff` (окремі екрани і правила доступу);
- CRUD-операції через `/api/users` (GET/POST/PATCH з `scope`).

### 7.3 Рекламні сутності (direct ads)
- landing-sites, outdoor-screens, social-banners;
- create/update через `/api/ads/[adType]`;
- role-based editable fields;
- валідація станів social-banner (`self_host`/`turnkey`);
- підтримка tracking token/link для landing/social.

### 7.4 Workflow заявок
- `/api/ad-requests` (GET/POST/PATCH);
- статуси pipeline (`pending_review` -> ... -> `ready`);
- призначення виконавця;
- коментарі/чат: `/api/ad-requests/messages`;
- Kanban board для staff ролей;
- автоконвертація заявки в реальну ad-сутність при переході в `ready`.

### 7.5 AI-генерація
- `/api/ad-requests/ai-generate`;
- інтеграція з Gemini:
  - для landing — генерація `zip` з `index.html`;
  - для banners — генерація зображення;
- підтримка 1 ревізії;
- обробка блокувань/empty image responses.

### 7.6 Білборди та публікації
- `/api/billboards` (GET/POST/PATCH);
- `/api/publication-bookings` (GET/POST);
- бронювання перевіряє:
  - валідні дати;
  - активність білборда;
  - ціну/day;
  - достатність балансу клієнта;
- при успішному бронюванні баланс списується.

### 7.7 Баланс, поповнення, списання, фінанси
- `/api/balance/topups` (клієнт поповнює, admin/manager переглядають журнал);
- сторінки:
  - `/topups` — журнал поповнень;
  - `/deductions` — журнал списань по бронюваннях;
  - `/finance` — агрегована фінстатистика (topups/deductions/clients/campaigns).

### 7.8 Трекінг кліків
- `/track/[token]` — редірект через tracking token + лог кліку;
- `/api/clicks`:
  - `POST` для event ingestion;
  - `GET` з фільтрами (дата, платформа, бот/не бот, і т.д.);
- зберігаються request headers/meta, user/session контекст, bot-detection.

### 7.9 Симулятор білбордів
- `/simulator`;
- `/api/simulator/state`;
- агрегується стан онлайн-білбордів, активні/майбутні публікації, playlist.

### 7.10 Seed/demo
- `/api/setup/seed` (захист через `x-setup-token`);
- створює демо-користувачів і базові демо-дані (ads/billboards).

---

## 8) Карта API (реально наявні ендпоїнти)
- `/api/auth/[...nextauth]` — GET/POST
- `/api/account` — GET/PUT
- `/api/users` — GET/POST/PATCH
- `/api/ads/[adType]` — POST/PATCH
- `/api/ad-requests` — GET/POST/PATCH
- `/api/ad-requests/messages` — GET/POST
- `/api/ad-requests/ai-generate` — POST
- `/api/ad-accounts/[provider]` — GET/POST/PATCH
- `/api/billboards` — GET/POST/PATCH
- `/api/publication-bookings` — GET/POST
- `/api/balance/topups` — GET/POST
- `/api/clicks` — GET/POST
- `/api/simulator/state` — GET
- `/api/setup/seed` — POST
- `/track/[token]` — GET (redirect + tracking)

---

## 9) UI-розділи (сторінки)
- Dashboard, Login, Account
- Requests list + Request details/editor
- Ads: landing-sites / outdoor-screens / social-banners (list/new/edit)
- Billboards (list/new/detail/edit)
- Users: customers/staff (list/new/edit)
- Ad Accounts by provider (list/new/edit)
- Topups, Deductions, Finance, Clicks, Simulator

---

## 10) Що додано/оновлено під час поточного етапу
1. Додані UML-діаграми в `docs/`:
   - `docs/uml-class-diagram.puml`
   - `docs/uml-relations-diagram.puml`
2. Виправлено relations UML на сумісний формат для online preview.
3. Оновлено `.gitignore`: явне ігнорування AI-agent markdown файлів:
   - `AGENTS.md`
   - `CLAUDE.md`
   - `CURSOR.md`
   - `GMINI.md`
   - `GPT-CODEX.md`

---

## 11) Поточний статус зрілості
Система вже працює як функціональний CRM/MVP з реальними workflow:
- авторизація/ролі;
- заявки + операційні ad-модулі;
- фінансовий контур для клієнтських публікацій;
- click tracking;
- AI-assisted генерація.

Наступний логічний крок — розширення процесної аналітики, аудит-логів і production-level hardening (observability, test coverage, rate-limits, finer RBAC policies).
