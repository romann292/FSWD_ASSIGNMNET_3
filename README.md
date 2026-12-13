# FixFlow - Campus Maintenance and Service Dispatch System

**Course:** CS-301 Full Stack Web Development (Spring 2026)  
**Assignment:** Assignment-3 (Database Integration)  
**Student Roll Number:** 241878  
**Database:** TypeORM + SQLite (`sql.js`, configurable for PostgreSQL/MySQL via `.env`)  
**Tested NestJS Version:** 10.4.15  

---

## 1. Project Overview

**FixFlow** is an enterprise-grade backend RESTful API developed using **NestJS** and **TypeScript** for university campus facility operations. It models the entire lifecycle of physical infrastructure maintenance requests:

```
[REQUESTER]                 [DISPATCHER]                 [TECHNICIAN]                 [REQUESTER]
   Create  ───► OPEN  ────────► ASSIGN  ──────► IN_PROGRESS ─────► RESOLVE ─────► CLOSE ────► FEEDBACK
                 │                                                   │
                 └──► CANCEL                                         └──► REOPEN (Clears tech)
```

The system enforces:
- **Role-Based Access Control (RBAC):** `REQUESTER`, `TECHNICIAN`, `DISPATCHER`.
- **Strict Single-Process Concurrency & Capacity Invariants:**
  - Maximum **5 active requests** per requester.
  - Maximum **3 concurrent active repairs** (`ASSIGNED` or `IN_PROGRESS`) per technician.
  - Requesters can only cancel/edit when `OPEN`.
  - Technicians can only be assigned requests matching their registered specialty categories.
- **Full State Audit Trail:** Chronological immutable history recording transitions, actors, timestamps, and notes.
- **Custom Dependency Injection Token (`FIXFLOW_STORE`):** Decoupled storage implementation supporting seamless mock substitution in test suites without altering business services.
- **Global Lifecycle Pipeline:** Correlation `X-Request-Id` tracing, request duration logging, and standardized `{ success: true, data, requestId }` response formatting.

---

## 2. Installation & Quick Start

### Prerequisites
- Node.js `v20.x` or `v18.x`
- npm `v9.x` or `v10.x`

### Setup Instructions

1. **Clone / Extract Project:**
   ```bash
   cd "FixFlow"
   ```

2. **Install Dependencies:**
   ```bash
   npm install
   ```

3. **Environment Setup:**
   Copy the example environment configuration:
   ```bash
   cp .env.example .env
   ```
   *(Or on Windows PowerShell: `Copy-Item .env.example .env`)*

4. **Seed Demonstration Data:**
   Populate categories, users across all 3 roles, and representative request states:
   ```bash
   npm run seed
   ```

5. **Start Application:**
   ```bash
   npm run start:dev
   ```
   The API will listen at: `http://localhost:3000/api`

6. **Execute Automated Acceptance Test Suite:**
   ```bash
   npm test
   ```

---

## 3. Demonstration Accounts & Seeded Data

All demonstration accounts use the default password: **`Password123`**

| Role | Name | Email | Permissions & Categories |
| :--- | :--- | :--- | :--- |
| **DISPATCHER** | Facilities Dispatcher Admin | `dispatcher@fixflow.edu` | System-wide view, category management, assigning technicians, operational analytics. |
| **TECHNICIAN 1** | Ali Khan | `tech.ali@fixflow.edu` | Electrical (ID: 1), IT Support (ID: 3) |
| **TECHNICIAN 2** | Hamza Tariq | `tech.hamza@fixflow.edu` | Plumbing (ID: 2), Furniture (ID: 4) |
| **TECHNICIAN 3** | Usman Farooq | `tech.usman@fixflow.edu` | IT Support (ID: 3), Electrical (ID: 1) |
| **REQUESTER 1** | Dr. Sarah Ahmed | `sarah.ahmed@fixflow.edu` | Faculty member submitting classroom complaints. |
| **REQUESTER 2** | Bilal Hassan | `bilal.hassan@fixflow.edu` | Student submitting lab maintenance reports. |

### Seeded Categories
1. **Electrical** (ID: 1) - Lighting, breakers, power sockets, cabling.
2. **Plumbing** (ID: 2) - Pipeline leaks, washroom taps, drainage.
3. **IT Support** (ID: 3) - Network routers, projectors, workstations.
4. **Furniture** (ID: 4) - Student desks, chairs, lecture podiums.

---

## 4. API Endpoints Specification

All routes are prefixed with `/api`.

### 4.1 Authentication & Accounts (`/api/auth`)
* `POST /api/auth/register` — Public registration (Always creates a `REQUESTER`). Rejects role injection and duplicate normalized emails.
* `POST /api/auth/login` — Issues signed JWT access token with user details.

### 4.2 Categories (`/api/categories`)
* `GET /api/categories` — Authenticated users list active categories.
* `POST /api/categories` — Dispatcher creates new category.
* `PATCH /api/categories/:id` — Dispatcher updates name, description, or deactivates (`active: false`).

### 4.3 Service Requests (`/api/requests`)
* `POST /api/requests` — Requester creates request (`OPEN`). Validates 5 active limit.
* `GET /api/requests` — List requests with query parameters: `search`, `categoryId`, `status`, `priority`, `page`, `limit`. Scoped automatically by caller role.
* `GET /api/requests/:id` — Details view with complete status history and technician assignment.
* `PATCH /api/requests/:id` — Edit title, description, or location of own `OPEN` request.
* `POST /api/requests/:id/cancel` — Cancel own `OPEN` request.
* `POST /api/requests/:id/assign` — Dispatcher assigns eligible technician (`ASSIGNED`). Checks technician capacity (max 3) and category suitability.
* `POST /api/requests/:id/start` — Assigned technician starts repair (`IN_PROGRESS`).
* `POST /api/requests/:id/resolve` — Assigned technician completes work with resolution note (`RESOLVED`).
* `POST /api/requests/:id/close` — Requester confirms completion (`CLOSED`).
* `POST /api/requests/:id/reopen` — Requester reopens `RESOLVED` request with reason (`OPEN`, assignment cleared).
* `POST /api/requests/:id/feedback` — Requester submits rating (1–5) and comment on `CLOSED` request.

### 4.4 Dashboard & Operational Reports (`/api/dashboard`)
* `GET /api/dashboard` — Role-customized analytics:
  * **Requester:** Request counts grouped by status.
  * **Technician:** Current workload, counts by status, average feedback rating.
  * **Dispatcher:** System-wide counts by status and category, technician workloads, and technician average rating.

---

## 5. Storage Architecture & Injected Provider Replacement

Storage access is strictly abstracted behind the **`FIXFLOW_STORE`** custom token and defined by the `IFixFlowStorage` TypeScript contract:

```typescript
export const FIXFLOW_STORE = 'FIXFLOW_STORE';

export interface IFixFlowStorage {
  createUser(...): Promise<User>;
  findUserById(...): Promise<User | null>;
  findUserByEmail(...): Promise<User | null>;
  createCategory(...): Promise<Category>;
  updateCategory(...): Promise<Category | null>;
  createRequest(...): Promise<ServiceRequest>;
  updateRequest(...): Promise<ServiceRequest | null>;
  addStatusHistory(...): Promise<StatusHistory>;
  createFeedback(...): Promise<Feedback>;
  clear(): Promise<void>;
  // ...
}
```

### Demonstrating Provider Replacement
The project includes a secondary storage implementation in `test/fake-storage.service.ts` (`FakeAlternativeStorageService`). In `test/acceptance.scenario.spec.ts` (Scenario 6), the storage provider is swapped during testing without modifying a single line of business service code:

```typescript
const customModule = await Test.createTestingModule({
  imports: [AppModule],
})
  .overrideProvider(FIXFLOW_STORE)
  .useClass(FakeAlternativeStorageService)
  .compile();
```

---

## 6. Request Lifecycle & Execution Flow

Every request executes across the NestJS lifecycle components in this order:

```
[Incoming Request]
       │
       ▼
1. RequestLoggingMiddleware  ──► Generates X-Request-Id, attaches to request & response headers
       │
       ▼
2. JwtAuthGuard              ──► Verifies Bearer JWT token, validates user existence
       │
       ▼
3. RolesGuard                ──► Compares user.role against route @Roles() metadata
       │
       ▼
4. ResponseInterceptor       ──► Interceptor Pre-handler (records start)
       │
       ▼
5. ValidationPipe / Pipes    ──► Validates DTOs (whitelist, forbidNonWhitelisted, ParseIntPipe)
       │
       ▼
6. Controller & Service      ──► Executes business rules with Concurrency Mutex Lock
       │
       ▼
7. ResponseInterceptor       ──► Formats payload as { success: true, data, requestId }
       │
       ▼
8. Response Finish Event     ──► Logs [requestId] METHOD /path STATUS - durationMs
```

### Lifecycle Failure Execution:
- **Authentication Failure (401):** Execution stops at **JwtAuthGuard**. Controller, validation pipes, and interceptors are **skipped**. The `AllExceptionsFilter` formats clean error JSON, and the middleware logs the 401 response code.
- **Validation Failure (400):** Execution passes Guards, enters **ValidationPipe**, fails schema checks, and is rejected before reaching the Controller.
- **Cross-Record Forbidden (403):** Service validates ownership before revealing sensitive state information.

---

## 7. Submission Checklist Verification

- [x] All 6 graded sections implemented matching exact point criteria.
- [x] Clean architecture with `AuthModule`, `UsersModule`, `CategoriesModule`, `RequestsModule`, `ReportsModule`, and `StorageModule`.
- [x] Postman Collection (`FixFlow.postman_collection.json`) and Environment (`FixFlow.postman_environment.json`).
- [x] 100% passing automated acceptance test suite (`npm test`).
- [x] Seed command (`npm run seed`) with required seed quotas.
- [x] Single ZIP named with Roll Number: `241878.zip`.

