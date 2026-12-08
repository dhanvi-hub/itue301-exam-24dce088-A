# SwiftParcel — Courier Booking & Tracking System

**Course:** ITUE301 — Advanced Web Development Frameworks (Set A)  
**Stack:** React (Vite) · Express.js · MongoDB + Mongoose · JWT (`jsonwebtoken`) · `bcrypt` · `node-cache` · Node.js `EventEmitter`

---

## Project Structure

```text
.
├── .env.example
├── .gitignore
├── README.md
├── backend/
│   ├── .env.example
│   ├── events/
│   │   └── parcelEvents.js
│   ├── listeners/
│   │   └── notificationListener.js
│   ├── middleware/
│   │   ├── authGuard.js
│   │   ├── authorize.js
│   │   ├── errorHandler.js
│   │   ├── notFoundHandler.js
│   │   ├── requestLogger.js
│   │   └── validateParcel.js
│   ├── models/
│   │   ├── Customer.js
│   │   ├── Hub.js
│   │   └── Parcel.js
│   ├── routes/
│   │   ├── authRoutes.js
│   │   ├── hubRoutes.js
│   │   └── parcelRoutes.js
│   ├── utils/
│   │   └── cache.js
│   ├── package.json
│   ├── seed.js
│   └── server.js
└── frontend/
    ├── .env.example
    ├── index.html
    ├── package.json
    ├── vite.config.js
    └── src/
        ├── api/
        │   └── client.js
        ├── components/
        │   ├── NavBar.jsx
        │   ├── ParcelCard.jsx
        │   └── ProtectedRoute.jsx
        ├── context/
        │   └── AuthContext.jsx
        ├── pages/
        │   ├── AgentPanel.jsx
        │   ├── BookParcelPage.jsx
        │   ├── LoginPage.jsx
        │   └── MyParcelsPage.jsx
        ├── App.jsx
        ├── main.jsx
        └── styles.css
```

---

## MongoDB Setup

1. Ensure **MongoDB Community Server** is installed and running locally on `127.0.0.1:27017` (or provide a MongoDB Atlas connection string).
2. Create `backend/.env` from `backend/.env.example`:
   ```env
   PORT=5000
   MONGO_URI=mongodb://127.0.0.1:27017/swiftparcel
   JWT_SECRET=your_super_secret_jwt_key_here
   ```
3. Seed the three collections (`Customer`, `Hub`, `Parcel`) with 4 hubs (including 1 non-operational hub), a customer account, an agent account, and 5 sample parcels:
   ```bash
   cd backend
   npm install
   npm run seed
   ```
   **Seeded accounts:**
   - Customer: `aarav@swiftparcel.in` / `Customer@123`
   - Agent: `agent@swiftparcel.in` / `Agent@123`

---

## Running Backend & Frontend

### Backend (`/backend`)
```bash
cd backend
npm install
npm start
# or: node server.js
```
The Express API runs at `http://localhost:5000` (base path `/api/v1`).

### Frontend (`/frontend`)
1. Create `frontend/.env` from `frontend/.env.example`:
   ```env
   VITE_API_URL=http://localhost:5000
   ```
2. Start the development server or build for production:
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
   For a production build:
   ```bash
   npm run build
   ```

---

## Task 2: Lazy Loading & Bundle-Size Measurement

`AgentPanel` is split from the main bundle using `React.lazy(() => import('./pages/AgentPanel'))` and wrapped in `<Suspense fallback={<div className="state-box">Loading agent tools…</div>}>`.

| Build State | Main JS Bundle (`index-*.js`) | Lazy Chunk (`AgentPanel-*.js`) |
| :--- | :--- | :--- |
| **Before `React.lazy`** (static import) | `239.60 kB` (gzip: `80.40 kB`) | None (bundled in main JS) |
| **After `React.lazy` + `Suspense`** | `240.25 kB` (gzip: `80.83 kB`) | `0.74 kB` (gzip: `0.39 kB`) |

> Note: Vite emits `dist/assets/AgentPanel-BQ8AWdow.js` (`0.74 kB`) as a separate on-demand chunk downloaded only when `/agent` is visited; the main bundle shows a `0.65 kB` increase due to Vite's `__vitePreload` dynamic-import helper since `AgentPanel` is currently a lightweight placeholder component.

---

## Task 3: Richardson Maturity Model Level

This API reaches **Richardson Maturity Model Level 2** because it exposes distinct resource URIs (`/api/v1/auth/*`, `/api/v1/hubs`, `/api/v1/parcels/*`), uses proper HTTP methods (`GET`, `POST`, `PATCH`) matching operation semantics, and returns standard HTTP status codes (`200`, `201`, `400`, `401`, `403`, `404`, `409`, `500`). It does not reach Level 3 because responses return structured JSON data without HATEOAS hypermedia control links.

---

## Task 5(b): `GET /api/v1/hubs` Cache Timing Evidence

Measurements recorded from the Express `requestLogger` middleware across 3 cache `MISS` requests (each preceded by agent `PATCH /api/v1/hubs/:id` cache invalidation) and 3 consecutive cache `HIT` requests (`node-cache`, 60 s TTL):

| Request # | `X-Cache: MISS` (MongoDB Query) | `X-Cache: HIT` (`node-cache`) |
| :--- | :--- | :--- |
| 1 | `6.42 ms` | `1.22 ms` |
| 2 | `7.41 ms` | `0.88 ms` |
| 3 | `5.11 ms` | `1.25 ms` |
| **Average** | **`6.31 ms`** | **`1.12 ms`** |

**Interpretation:** Serving hub listings from `node-cache` in memory reduces average response time from `6.31 ms` to `1.12 ms` (~5.6× faster) by avoiding MongoDB network round-trips and BSON deserialization on repeated reads.

---

## Task 5(c): Event-Driven Notification Console Evidence

Observed server console output demonstrating that `POST /api/v1/parcels` responds with `201` immediately while the 2-second SMS notification completes asynchronously in the background:

```text
[NOTIFY] start 2026-12-08T08:36:23.403Z | Dispatching SMS for SP17967189833903718 (Surat) to test_1796718981022@swiftparcel.in
[POST] /api/v1/parcels 201 19.75 ms
...
[NOTIFY] done  2026-12-08T08:36:25.405Z | SMS delivered for SP17967189833903718
```

---

## Task 5(d): Scaling Analysis (3 Instances Behind a Load Balancer)

When running 3 Express instances behind a load balancer, `node-cache` creates isolated per-process memory caches: an agent's `PATCH /api/v1/hubs/:id` invalidates only the instance that handled the request, leaving the other 2 instances serving stale hub data until their 60 s TTL expires. Similarly, an in-process `EventEmitter` only notifies listeners inside the single Node process that emitted `parcel-booked` (losing in-flight jobs if that instance restarts and preventing dedicated worker scaling). To preserve stateless service design, replace `node-cache` with a shared external cache such as **Redis** (so all instances read and invalidate a single source of truth) and replace the in-process `EventEmitter` with a durable distributed message broker/queue such as **BullMQ (Redis)**, **RabbitMQ**, or **Kafka**.
