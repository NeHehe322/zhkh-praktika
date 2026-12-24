# AGENTS.md

Project context for AI agents and new developers. Read this file before changing
code so you don't waste time figuring out the structure.

## What this project is

**ZHKH Support** — a three-page web app for tracking service requests in a
housing-and-utilities (ЖКХ) support service:

- Page 1 — Home / service catalog: cards loaded from the DB, live search and
  category filter without reload.
- Page 2 — Request form: pick a service, enter name/phone, date/time and
  comment; JS validation; on success the row is saved to MS SQL and a toast
  appears. Email is not collected: `Orders` has no email column.
- Page 3 — Admin panel: table of all requests from the DB, change status
  (Новая / В работе / Выполнена / Отменена) or delete a row.

Stack: plain HTML/CSS/JS (ES6+, fetch API) frontend + C# ASP.NET Core backend
(ADO.NET) + MS SQL Server. UI text is Russian. No code comments; the only
allowed exception is the commented block of demo queries at the end of
`database/database.sql`, which the assignment explicitly requires.
All `.md` documentation files live in `Notes/` (never in the root or other
folders).

Full original task in /Notes/Задание.md

## Mandatory agent workflow

These rules matter more than speed: agree first, then write code.

1. **Study the context.** Read this file and the relevant project files before
   changing anything. Do not guess how the code works from names alone.
2. **Ask about missing details.** If you do not have enough information to do
   the task precisely (unclear requirements, expected behavior, design, task
   boundaries, data format, affected screens/endpoints, how to verify the
   result, etc.), ask the developer **before** writing the plan or code.
   Do not silently pick one of several options and do not replace a requirement
   with a convenient assumption. One precise question is better than a wrong
   implementation.
3. **Write a plan.** Before changing any files, outline the plan: what you will
   change, in which files, what options/risks exist, how you will verify the
   result (test commands, lint, build, manual checks), and what is out of scope.
4. **Get approval.** Show the plan to the developer and explicitly ask whether
   it works for them. Start work **only after a positive answer**; agree on
   plan changes first instead of making them silently along the way.
5. **Work according to the agreed plan.** If it turns out the plan is unworkable
   or needs significant deviations, stop, explain why, and agree on a new plan.
6. **Report back.** When the whole task is done, list the changed files, what
   exactly was done, which checks were run and their results, plus any known
   limitations or remaining steps.
7. **Work in stages.** Do not try to complete a large task in one pass. Split
   it into small, self-contained stages with a clear outcome (e.g., backend
   endpoint → API client → UI → tests). Finish and verify one stage before
   starting the next, and keep the project working after every stage. If the
   task turns out to be bigger than expected, stop and propose a staged
   breakdown instead of silently expanding the scope.
The only exception is an explicit developer instruction to proceed without a
plan (e.g., «сделай сразу, без вопросов»).

## Stack and versions

| Part | Technologies |
| --- | --- |
| Database | MS SQL Server (instance `DESKTOP-A28OB9I`, local), database `ZHKHSupport` |
| Backend | C# ASP.NET Core (`net10.0`, controllers), ADO.NET via `Microsoft.Data.SqlClient` |
| Frontend (all 3 pages done) | Plain HTML5/CSS3 (semantic, Flexbox/Grid, media queries) + vanilla JS ES6+ with `fetch` |
| Design | Figma mockups (`design/Desktop - *.png`, `design/iPhone 13 mini - *.png`, `design/design.fig`) |

Important environment facts discovered while developing:

- The local SQL Server rejects the `ГГГГ-ММ-ДД` date literal format in some
  contexts (day/month swap or out-of-range errors). **Use the unambiguous
  `ГГГГММДД ЧЧ:ММ` format** (e.g. `'20270115 10:00'`) for all datetime
  literals.
- `sqlcmd` on this machine needs `-N o` (ODBC Driver 18 refuses the untrusted
  self-signed certificate otherwise) and the script file must be **UTF-8 with
  BOM** (`-f 65001` alone is not enough; the BOM is what makes Cyrillic
  literals parse correctly).
- .NET SDK: 10.0.403 and 11.0.100 are installed; the backend targets `net10.0`.

## Quick start

### Database

```powershell
# from the repository root; the script is idempotent (drops and recreates ZHKHSupport)
sqlcmd -S localhost -E -N o -f 65001 -i database\database.sql
# verify
sqlcmd -S localhost -E -N o -f 65001 -Q "USE ZHKHSupport; SELECT COUNT(*) FROM dbo.Orders;"
```

The script is already executed once and the database is populated (4 statuses,
4 categories, 8 services, 5 orders). Re-running it resets all data.

### Backend

```powershell
cd backend
dotnet run   # REST API on http://localhost:5000; OpenAPI at /openapi/v1.json
```

In Development the admin key is `dev-admin-key` (`Admin:Key` in
`appsettings.Development.json`); `admin.html` asks for it on first open and
keeps it in `sessionStorage`. `Admin:Key` is empty in `appsettings.json`, so
outside Development set it via env var `Admin__Key` or the admin API returns
`401`.

### Frontend

```powershell
# allowed origins in Development: http://localhost:5500, http://127.0.0.1:5500
python -m http.server 5500 --directory frontend
# open http://localhost:5500/index.html
```

The static server is needed because `fetch(...)` from `file://` is blocked by
the browser. The API base URL is read from `<meta name="zhkh-api-base">` on each
page (`frontend/js/api.js`); change it there or override it for another origin.
All three pages are implemented: `index.html` (catalog), `order.html` (request
form) and `admin.html` (admin panel, linked from the footer on every page).

### Checks

```powershell
sqlcmd -S localhost -E -N o -f 65001 -Q "USE ZHKHSupport; SELECT o.OrderID, s.Title, st.StatusName FROM dbo.Orders o INNER JOIN dbo.Services s ON o.ServiceID=s.ServiceID INNER JOIN dbo.Statuses st ON o.StatusID=st.StatusID;"
# backend build
dotnet build backend\ZhkhSupport.Api.csproj
# backend tests (validation + admin auth)
dotnet test tests\ZhkhSupport.Api.Tests\ZhkhSupport.Api.Tests.csproj
# frontend masks/parsing tests
node frontend\tests\shared.test.js
```

## Code map

### Existing files

| File | Purpose |
| --- | --- |
| `database/database.sql` | Full deployment script: DDL (CREATE DATABASE + 4 tables with PK/FK/NOT NULL/CHECK/UNIQUE/DEFAULT constraints), DML (test data: 4 statuses, 4 categories, 8 services, 5 orders with different statuses), and a commented block with the demo queries the app uses (INNER JOIN for the admin panel, WHERE filter by category, UPDATE status, DELETE order). Dates use the `ГГГГММДД` format. |
| `backend/Program.cs` | ASP.NET Core entry point: controllers, OpenAPI (Development only), DI for the repository, CORS from `Cors:AllowedOrigins` (only registered when the list is non-empty). |
| `backend/Controllers/` | `CategoriesController`, `ServicesController`, `StatusesController`, `OrdersController` — REST endpoints (see API contract). |
| `backend/Data/ZhkhRepository.cs` | ADO.NET data access: parameterized SQL, INNER JOIN queries, paged order list (`OFFSET/FETCH`), INSERT/UPDATE/DELETE. |
| `backend/Models/` | DTO records: `Category`, `Service`, `Status`, `Order`, `CreateOrderRequest`, `UpdateStatusRequest`. |
| `backend/appsettings.json` | `ZHKHSupport` connection string (`localhost`, Trusted Connection, TrustServerCertificate); empty `Admin:Key` (fail closed) and empty `Cors:AllowedOrigins`. |
| `backend/appsettings.Development.json` | Dev `Admin:Key` (`dev-admin-key`) and allowed origins `http://localhost:5500`, `http://127.0.0.1:5500`. |
| `backend/ZhkhSupport.Api.http` | Sample requests for manual API checks; admin calls send `X-Admin-Key: {{AdminKey}}`, PATCH/DELETE use a throwaway id `999` so seeded orders stay intact. |
| `tests/ZhkhSupport.Api.Tests/` | xUnit tests for order validation and admin-key checks on `GET/PATCH/DELETE /api/orders` (no DB needed). |
| `design/Desktop - *.png`, `design/iPhone 13 mini - *.png`, `design/design.fig` | Reference mockups for all three pages in desktop (1440px) and mobile (375px): catalog with 8 cards and filters, request form with toast, admin table with status badges and action buttons. |
| `Notes/Задание.md` | The practice assignment: goals, 3-page requirements, DB structure (exactly 4 tables, 3NF), tech requirements, presentation spec, deliverables. |
| `Notes/План_практики.md` | Step-by-step action plan for the practice (8 stages: prep → Figma → DB → backend → frontend → testing → presentation → submission). |
| `Notes/Описание_backend.md` | Concise backend description for the practice report: purpose, stack, project structure, data access, API contract, validation/errors, configuration, verification results, limitations. |
| `frontend/index.html` | Page 1 — catalog: header/nav, hero block, service cards loaded from the API (each card is a link to `order.html?serviceId=<id>`), live search + category filter, footer. |
| `frontend/favicon.svg` | Inline SVG favicon (orange house icon) to avoid `/favicon.ico` 404. |
| `frontend/css/style.css` | Shared styles: palette variables, Flexbox/Grid layout, media queries for 1440px/375px; admin login form and «Загрузить ещё» button styles. |
| `frontend/js/shared.js` | `window.ZhkhShared`: pure helpers shared by pages (date/time parsing, phone and time masks, mask Backspace handling, toast controller); also runs under Node for tests. |
| `frontend/js/api.js` | `window.ZhkhApi` fetch client (`ApiError`, `getCategories`, `getServices`, `getStatuses`, `getOrders(adminKey, take, skip)`, `createOrder`, `updateOrderStatus(id, statusId, adminKey)`, `deleteOrder(id, adminKey)`); base URL from `<meta name="zhkh-api-base">`, 15 s request timeout, `X-Admin-Key` header on admin calls. |
| `frontend/js/catalog.js` | Page 1 logic: loads categories/services, renders cards, live search/filter, empty/error states, retry. |
| `frontend/tests/shared.test.js` | Node assert checks for `shared.js` (phone/time masks incl. Backspace, date/time parsing, service id parsing). |
| `frontend/img/services/` | 8 white line-art PNG service icons; `default.png` is the fallback for missing `ImageURL`. |
| `frontend/order.html` | Page 2 — request form: service select from API, name/phone, date + 24-hour time, comment, required agreement checkbox, submit button, success toast. |
| `frontend/js/order.js` | Page 2 logic: loads services (with retry), phone/time masks via `shared.js`, client validation (date/time combined), POST to API, server 400 mapping, toast with auto-hide. |
| `frontend/admin.html` | Page 3 — admin panel: admin key login form, orders table (№, service, date/time, client, phone, comment, status, actions), «Загрузить ещё» button, skeleton/error/empty states, toast; footer link «Админ-панель». |
| `frontend/js/admin.js` | Page 3 logic: admin key from `sessionStorage` (`zhkh-admin-key`), loads first 50 orders (`take`/`skip` paging, «Загрузить ещё» up to 500) + statuses, renders table via DOM API, status change via PATCH (select reverted on error), delete with `confirm` + DELETE, reloads table after each action, returns to login on `401`, toast with 5s auto-hide. |

## API contract

```
GET    /api/categories            -> [Category]
GET    /api/services              -> [Service]
GET    /api/statuses              -> [Status]
GET    /api/orders?take=&skip=    -> [Order]   (INNER JOIN, default take 50, max 500; needs X-Admin-Key)
POST   /api/orders                -> 201 Order (create from the form, no admin key)
PATCH  /api/orders/<id>/status    -> 200 Order (body: {"statusId": 2}; needs X-Admin-Key)
DELETE /api/orders/<id>           -> 204       (needs X-Admin-Key)
```

- JSON is camelCase (`serviceId`, `clientName`, `orderDate`); dates are ISO
  8601 wall-clock strings without timezone (`2027-01-15T10:00:00`). Implemented
  with controllers in `backend/Controllers/`.
- Admin endpoints (`GET /api/orders`, `PATCH`, `DELETE`) require the
  `X-Admin-Key` header matching `Admin:Key`; missing/wrong key (or an empty
  configured key) → `401` `ProblemDetails`.
- `Category`: `categoryId, categoryName`.
- `Service`: `serviceId, categoryId, title, description, price, imageUrl`.
- `Status`: `statusId, statusName`.
- `Order` (joined): `orderId, serviceTitle, statusName, clientName,
  clientPhone, orderDate, comment, createdAt`.
- Validation on POST: the service must exist, client name 1–100 chars, phone
  must match `+7 (999) 123-45-67`, order date must be a valid local wall-clock
  datetime not in the past and within SQL `DATETIME` range, comment ≤ 500
  chars; invalid input → `400` with `errors` per field
  (`ValidationProblemDetails`).
- `PATCH` with an unknown status → `400`; a missing order → `404`.
- `DELETE` → `204`, or `404` if the order does not exist.
- CORS origins come from `Cors:AllowedOrigins` (array); Development allows
  `http://localhost:5500` and `http://127.0.0.1:5500`, empty in
  `appsettings.json` (same-origin / configure for production).

## Data model and rules

Exactly 4 related tables, third normal form (per the assignment):

- `Categories` — `CategoryID` (PK, IDENTITY), `CategoryName` (NVARCHAR(100),
  NOT NULL, UNIQUE). Directory for the page-1 filter.
- `Services` — `ServiceID` (PK, IDENTITY), `CategoryID` (FK → Categories),
  `Title` (NVARCHAR(150), NOT NULL), `Description` (NVARCHAR(500), NULL),
  `Price` (DECIMAL(10,2), NOT NULL, CHECK ≥ 0), `ImageURL` (NVARCHAR(255),
  NULL). The page-1 catalog.
- `Statuses` — `StatusID` (PK, IDENTITY), `StatusName` (NVARCHAR(50), NOT
  NULL, UNIQUE). Values: Новая, В работе, Выполнена, Отменена.
- `Orders` — `OrderID` (PK, IDENTITY), `ServiceID` (FK → Services),
  `StatusID` (FK → Statuses, DEFAULT 1), `ClientName` (NVARCHAR(100), NOT
  NULL), `ClientPhone` (VARCHAR(20), NOT NULL), `OrderDate` (DATETIME, NOT
  NULL), `Comment` (NVARCHAR(500), NULL), `CreatedAt` (DATETIME, DEFAULT
  GETDATE()). Created on page 2, listed on page 3.

Relations: Categories 1─< Services 1─< Orders >─1 Statuses. A 5th `Clients`
table is allowed by the assignment but not needed for the current scope.

## Conventions

- Fonts: Montserrat (headings), Inter (body text).
  Colors: FAA322 - orange,  001322- footer blue
- Semantic markup only: `<header>`, `<main>`, `<section>`, `<footer>`;
  Flexbox or CSS Grid; media queries for the 375px mobile version.
- Vanilla JS ES6+; all data exchange via `fetch` and JSON.
- All `.md` files go in `Notes/` — never in the project root or other folders.
- Commit style: capitalized prefix (`Feat: ...`, `Fix: ...`).

## Pitfalls

- **Date literals:** this SQL Server instance mis-parses `'ГГГГ-ММ-ДД'`
  (sometimes swaps day/month, sometimes throws Msg 242 "out of range"). Always
  use `'ГГГГММДД ЧЧ:ММ'`. The `'ГГГГММДДTЧЧ:ММ:СС'` ISO form with `T` also
  fails here — use the space form.
- **Multi-row INSERT:** each row needs its own parentheses; `VALUES a, b;`
  fails with Msg 102 near the first value.
- **sqlcmd encoding:** script files must be UTF-8 **with BOM**; pass `-f 65001`
  and `-N o`. Without the BOM, Cyrillic literals are mangled and the script
  fails with syntax errors. The BOM fixes file decoding only — it does not make
  a non-`N` SQL literal Unicode (see the next pitfall).
- **Unicode SQL literals:** always write Cyrillic/Unicode string literals with
  the `N` prefix (`N'...'`). Without it SQL Server converts the literal to
  `VARCHAR` using the database collation first; under a non-Cyrillic server
  collation this turns text into `?????` even though the file is UTF-8 with
  BOM. This previously corrupted all `Services.Description` values. The script
  now creates the database with `COLLATE Cyrillic_General_100_CI_AS`; keep both
  the explicit collation and the `N` prefixes.
- **Backend security:** keep all request values in `SqlParameter`; never
  concatenate request data into SQL. Current queries are parameterized.
  `GET /api/orders`, `PATCH` and `DELETE` under `/api/orders` require the
  `X-Admin-Key` header matching `Admin:Key` (constant configured key, not a
  user login); `Admin:Key` is empty in `appsettings.json` so production fails
  closed until configured. `POST /api/orders` stays public for the form; there
  is no rate limiting on it yet.
- **SSL:** ODBC Driver 18 rejects the local instance's self-signed
  certificate; always pass `-N o` (or configure a trusted cert for production).
- `database.sql` is **destructive**: it drops and recreates `ZHKHSupport`.
  Re-running it wipes any data added through the app.
- The `Price >= 0` CHECK constraint means free services (emergency calls,
  meter readings) are stored as `0`, not `NULL` — the UI must render `0` as
  «Бесплатно».
- `Orders.StatusID` defaults to 1 («Новая»), so the app should not send the
  status explicitly on create.
- The backend accepts phones only in the mask `+7 (999) 123-45-67`; the
  frontend must format user input to that mask before POST.
- Email is not stored: `Orders` has no email column, and the API does not
  accept an `email` field. Do not add the field to the form without a schema
  change.
- CORS origins come from the `Cors:AllowedOrigins` config array
  (`WithOrigins(...).AllowAnyHeader().AllowAnyMethod()`); if the list is empty
  no CORS middleware is registered (same-origin deploys work). Development
  lists `http://localhost:5500` and `http://127.0.0.1:5500`; add production
  origins there, not with `AllowAnyOrigin`.
- `Microsoft.Data.SqlClient` 8.0.0 pulls `Microsoft.Bcl.Cryptography` 10.0.15,
  which has advisory NU1903; the project pins 10.0.16 explicitly to keep the
  build warning-free. Re-check this pin when updating SqlClient.
- All three frontend pages are done.
- **Mobile filter row:** `.catalog__controls` becomes a column flex on mobile;
  keep `flex-wrap: nowrap` there (base rule has `flex-wrap: wrap`). With
  column + wrap the line cross-size takes the filters' max-content width
  (~770px) and widens the whole mobile layout viewport; `width: 100%` /
  `min-width: 0` on `.search` and `.filters` keeps horizontal scrolling inside
  the filter strip.
- On mobile the header nav intentionally stays visible compactly above the
  catalog (logo + stacked nav links), matching the mockup instead of a burger
  menu.
- Service icons are referenced by DB as `/img/services/<file>`; the frontend
  normalizes them to relative `img/services/<file>` and falls back to
  `default.png`. Date/price rendering: `0` price shows «Бесплатно».
- **Page 1 card links:** every service card is an `<a class="service-card">`
  pointing to `order.html?serviceId=<id>`; `order.js` parses `serviceId` from
  `location.search` and preselects the matching option after services load
  (also after retry); an unknown/invalid id is ignored (placeholder stays).
- **Page 2 form:** the assignment mentions phone/email, but `Orders` has no
  email column — do not add an email field. The phone mask formats input to
  `+7 (999) 123-45-67` and sends that exact string. Date and time are separate
  fields: `<input type="date">` plus a custom 24-hour `ЧЧ:ММ` text input with a
  digits mask (no AM/PM). They are sent as a local wall-clock string
  `YYYY-MM-DDTHH:mm:00` without `Z`; the backend keeps it as local time (no
  timezone conversion for zone-less input) and returns it zone-less, so the
  admin page shows the same wall-clock time the client picked. Validation
  rejects an empty/invalid time, past dates, and today's time earlier than now;
  the date `min` is today. Required agreement checkbox is a UI requirement
  only, not stored in the DB.
- **Page 2 toast:** after successful POST show the toast for 5 seconds, reset
  the form, and verify server `400` field errors via `errors.<field>` keys.
  Test orders created during checks must be deleted afterwards (DELETE
  `/api/orders/<id>`) so the seeded 5 orders stay intact.
- **Static cache busting:** `python -m http.server` sends no `Cache-Control`, so
  browsers may cache old HTML for a URL (e.g. `order.html?serviceId=1`) while
  `js/*` is already new — a mismatched old HTML/new JS used to crash `order.js`
  and leave «Загрузка услуг…» forever. Every HTML page links assets with a
  version query (`css/style.css?v=4`, `js/*.js?v=4`); bump `?v=` on all three
  pages whenever CSS/JS changes. `order.html` carries
  `<html data-app-version="4">`; `order.js` compares it with its own
  `APP_VERSION` and, on mismatch, reloads once via
  `location.replace(path + '?…&_v=<timestamp>')` (guarded by
  `sessionStorage['zhkh-stale-reload']` against loops). `order.js` also guards
  missing elements (`bind()`, `inputValue()`, `isChecked()`) so services still
  load even if the markup is stale. When changing `order.html`, update both
  `v=4` and `data-app-version="4"` together. `order.html` and `admin.html`
  load `js/shared.js` before their page scripts.
- **Page 3 admin panel:** navigation follows the mockups (Услуги / Заявка);
  «Контакты» was removed from the header at the user's request. The admin panel is reachable via the footer link «Админ-панель»
  (`admin.html`, `aria-current="page"` there) and by direct URL. It asks for
  the admin key (`dev-admin-key` in Development) and keeps it in
  `sessionStorage['zhkh-admin-key']`; every admin request sends `X-Admin-Key`
  via `api.js`, and a `401` clears the key and shows the login form again
  («Неверный ключ администратора.»). Orders are paged: the first 50 newest are
  loaded, «Загрузить ещё» appends next 50 (`take`/`skip`) up to 500; every
  mutation reloads the currently loaded window. Joined `Order`
  has `statusName` but no `statusId`, so the current status is matched against
  `GET /api/statuses` by unique `StatusName`; badge colors are mapped by status
  name with a neutral fallback. Status select → `PATCH /api/orders/<id>/status`
  with rollback to the previous option on error; delete asks `confirm()` first
  and calls `DELETE`. Controls are disabled while requests/reloads are in
  flight. The table keeps `min-width: 1080px` and scrolls horizontally inside
  `.admin-table-wrap` (hint shown ≤960px) so the page itself never overflows on
  375/320px; the footer is a 4-column grid on desktop and wraps to 2 columns on
  mobile. Admin checks that create test orders must delete them afterwards
  (same `DELETE /api/orders/<id>` cleanup as page 2).