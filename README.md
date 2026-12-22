# NammaPark Bengaluru — Intelligent Smart Parking Management System

**ನಮ್ಮ ಪಾರ್ಕ್ ಬೆಂಗಳೂರು (NammaPark Bengaluru)** is a Kannada-first, Bengaluru-localized smart parking management platform upgraded with **ParkRescue** (Intelligent Parking Reservation Failure Recovery & Automatic Reallocation) and the **Parking Reliability Index**, backed by a **Java Spring Boot + Maven** backend in `/backend`.

---

## 1. Problem Statement

Traditional parking reservation apps assume that once a slot is booked, it will remain available upon arrival. In real-world Bengaluru parking hubs, unexpected failures happen:
- Another vehicle occupies a reserved slot.
- A parking bay becomes blocked or inaccessible.
- A facility temporarily closes for maintenance.

Without failure recovery, commuters must cancel, re-search, compare rates again, and restart the entire booking process from scratch.

## 2. Proposed Innovation

1. **ParkRescue (Intelligent Parking Reservation Failure Recovery)**:
   - Customers report issues from active bookings via **"My Parking Slot Is Unavailable"**.
   - Reports enter `PENDING_VERIFICATION` — slots are **never** blindly disabled on an unverified report.
   - A Java Spring Boot recommendation service (`ParkingRecommendationService.java`) rejects incompatible or unavailable slots and scores eligible replacements transparently across distance, price protection, availability, facility reliability, and accessibility/cover preferences.
   - `ParkRescueService.java` performs atomic, pessimistically locked (`PESSIMISTIC_WRITE`) reallocation with **Customer Price Protection** (simulated compensation credit if higher-priced, simulated refund credit if cheaper; zero silent extra charges).
2. **Parking Reliability Index (0–100)**:
   - Transparently computed by `ParkingReliabilityService.java` from recorded completed reservations, verified failures, successful recoveries, and repeated availability incidents.
   - Facilities with fewer than 5 recorded events explicitly show **"Insufficient data"** rather than fabricated numbers.

## 3. How ParkRescue Differs from Traditional Parking Management

| Aspect | Traditional Parking Apps | NammaPark Bengaluru with ParkRescue |
| --- | --- | --- |
| Failed arrival reservation | Manual cancel + restart search from scratch | Guided incident report (`PENDING_VERIFICATION`) + automated recovery workflow |
| Replacement selection | User guesses distance and rate manually | Java recommendation algorithm ranks alternatives with transparent score breakdown |
| Reallocation safety | Separate unbook + rebook steps risk losing both slots | Atomic `@Transactional` swap with `PESSIMISTIC_WRITE` row locks and automatic rollback |
| Cost fairness | Customer absorbs sudden higher price | Simulated Price Protection credits/refunds ensure zero silent extra charge |
| Facility transparency | Generic star ratings | Formula-based **Parking Reliability Index** using recorded outcomes or `Insufficient data` |

*Note: This project's contribution is automated reservation failure recovery integrated with a transparent reliability index. It does not claim that failure recovery concepts have never existed elsewhere.*

---

## 4. Technology Stack

- **Frontend (existing, preserved & upgraded)**: React 19, TypeScript, Vite, Tailwind CSS, Chart.js, QR Code generation, `Noto Sans Kannada` + `Plus Jakarta Sans` + `DM Sans` + `JetBrains Mono`.
- **Backend (`/backend`)**: Java 17, Spring Boot 3.2.5, Spring Web (REST), Spring Data JPA (Hibernate), Jakarta Bean Validation, Maven.
- **Database**: H2 persistent file database (`./data/nammablr`) for zero-setup college evaluation, with `mysql-connector-j` and `application-mysql.properties.example` included to switch to MySQL via Spring profile.
- **Localization**: Kannada (`kn`) default with lossless English (`en`) switch, Indian Rupees (`₹20/hr`–`₹50/hr` demonstration rates), Indian vehicle numbers (`KA03AB1234`), 5 vehicle categories (`Two-wheeler`, `Hatchback`, `Sedan`, `SUV`, `Electric vehicle`), and `Asia/Kolkata` (IST) timestamps.

---

## 5. System Architecture

```text
React/TypeScript Frontend (port 3000)
  ├── Probes VITE_JAVA_API_URL (default http://localhost:8080)
  ├── JAVA_CONNECTED  -> Live REST calls to Spring Boot controllers
  └── DEMO_MODE       -> Clearly labeled preview mode when Java server is offline
          │
          ▼  (REST JSON, CORS allowlist configured via CORS_ALLOWED_ORIGINS)
Java Spring Boot Backend (/backend, port 8080)
  ├── Controllers: ParkingController, BookingController, ParkRescueController
  ├── Services:    BookingService, ParkRescueService, ParkingRecommendationService,
  │                ParkingReliabilityService
  ├── Guards:      AdminAuthGuard (APP_ADMIN_TOKEN in prod, explicit demo role locally)
  ├── Repositories: Spring Data JPA + @Lock(PESSIMISTIC_WRITE)
  └── Database:    H2 persistent file (./data/nammablr)  [or MySQL profile]
```

### Key Java Classes (`/backend/src/main/java/in/nammablr/parking/`)

| Class | Responsibility |
| --- | --- |
| `model/ParkingFacility.java` | Bengaluru facility metadata, INR base rates, accessibility/EV flags, and recorded reliability counters |
| `model/ParkingSlot.java` | Slot entity with `@Version`, vehicle category, distance (meters), hourly INR rate, max duration, and temporary hold fields |
| `model/Booking.java` | Reservation entity with IST timestamps, original vs reallocated slot links, and simulated credit/refund fields |
| `model/RescueRequest.java` | Tracks reported failure reason, verification status, simulation flag, price protection amounts, and outcome |
| `service/ParkingRecommendationService.java` | Filters out unavailable/incompatible slots and scores eligible replacements with configurable weights |
| `service/ParkRescueService.java` | Incident reporting, admin/demo verification, atomic slot transfer with pessimistic locks, rollback safety |
| `service/ParkingReliabilityService.java` | Transparent 0–100 score: `Fulfilment (80) + Recovery (20) - Repeated Penalty (up to 25)` |
| `service/BookingService.java` | Transactional booking creation with duplicate-booking prevention and vehicle compatibility checks |
| `controller/ParkingController.java` | `GET /api/parking/facilities`, `/available-slots`, `/reliability` |
| `controller/BookingController.java` | `POST /api/bookings`, `GET /api/bookings/{id}`, `GET /api/bookings` |
| `controller/ParkRescueController.java` | `POST /api/rescue/report`, `/{id}/verify`, `GET /{id}/alternatives`, `POST /{id}/transfer`, `GET /history` |

---

## 6. REST API Endpoints

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/parking/facilities?search=` | List active Bengaluru facilities with live slot counts and Reliability Index |
| `GET` | `/api/parking/available-slots?facilityId=&vehicleCategory=` | List compatible genuinely available slots |
| `GET` | `/api/parking/reliability` | Transparent Reliability Index report for all facilities |
| `POST` | `/api/bookings` | Create booking with pessimistic lock & vehicle validation |
| `GET` | `/api/bookings/{id}` | Retrieve booking details |
| `POST` | `/api/rescue/report` | Report unavailable slot (`PENDING_VERIFICATION`) |
| `POST` | `/api/rescue/{id}/verify?approved=true&simulationMode=true` | Verify/reject report (`X-Admin-Token` in production or `X-Demo-Role` in demo mode) |
| `GET` | `/api/rescue/{id}/alternatives` | Ranked compatible replacement slots with score breakdown |
| `POST` | `/api/rescue/{id}/transfer` | Atomic reservation reallocation with price protection |
| `GET` | `/api/rescue/requests` | All rescue requests (active + historical) |
| `GET` | `/api/rescue/history` | Completed, rejected, and failed recovery history |

---

## 7. Database Structure

- `parking_facilities`: Bengaluru hubs with base INR tariffs and reliability counters.
- `parking_slots`: Unique `(facility_id, slot_code)`, `vehicle_category`, `status` (`AVAILABLE`, `HELD`, `RESERVED`, `OCCUPIED`, `UNAVAILABLE_PENDING_CHECK`, `OUT_OF_SERVICE`), `hourly_rate_inr`, `distance_from_hub_meters`, `version`.
- `bookings`: `booking_code`, `vehicle_number`, `vehicle_category`, `entry_time`/`exit_time` (IST), `original_slot_id`, `slot_id`, `compensation_credit_inr`, `refund_credit_inr`, `status`.
- `rescue_requests`: `rescue_code`, `reason`, `status`, `verified_by_admin`, `simulation_verified`, `price_difference_inr`, `compensation_credit_inr`, `refund_credit_inr`.

---

## 8. Local Execution Instructions

### Prerequisites
- **Java 17+** and **Apache Maven 3.8+** (for the real Java backend)
- **Node.js 18+** (for the React frontend)

### Start the Java Spring Boot Backend

```bash
cd backend
mvn spring-boot:run
```

The Java server starts on **`http://localhost:8080`** and seeds the persistent H2 database (`backend/data/nammablr.mv.db`) with 6 essential Bengaluru parking facilities (Jayanagar, Koramangala, Indiranagar, Whitefield, Electronic City, and BTM Layout) and the Jayanagar Slot `A12` demonstration booking.

### Run Automated Java Tests (All 10 Scenarios)

```bash
cd backend
mvn test
```

Tests in `ParkRescueSystemTests.java` verify:
1. Successful booking creation
2. Prevention of duplicate slot bookings
3. Parking failure reporting (`PENDING_VERIFICATION`, slot not auto-disabled)
4. Replacement slot recommendations (distance & price scoring)
5. Vehicle compatibility validation
6. Successful atomic reservation transfer + reduced-rate refund credit
7. Recovery handling when no alternatives exist (`NO_ALTERNATIVES`)
8. Concurrent simultaneous requests for the same slot (only 1 succeeds)
9. Database rollback when a transfer fails (original booking preserved)
10. Reliability score calculation & `"Insufficient data"` threshold

### Start the Frontend Connected to Java

Set `VITE_JAVA_API_URL=http://localhost:8080` in `.env`, then run:

```bash
npm install
npm run dev
```

Open `http://localhost:3000`. The **ParkRescue Center** probes `/api/parking/facilities` and displays **"Connected to Java Spring Boot Backend"** when running locally, or clearly displays **"Preview Demo Mode"** when offline.

### Production Configuration Notes
- Set `APP_DEMO_MODE=false` and configure a strong `APP_ADMIN_TOKEN` environment variable before exposing the Java backend publicly.
- Switch to MySQL using `backend/src/main/resources/application-mysql.properties.example`.
- Configure `CORS_ALLOWED_ORIGINS` to match only your deployed frontend origin.

---

## 9. Demonstration Scenario Walkthrough (Jayanagar Slot A12)

1. Open **ParkRescue** in the top navigation bar (or sign in as Demo Customer `ravi.kumar@nammablr.in` / `Parking@123` and open **My Bookings**).
2. Click **"Run Jayanagar A12 Demo"** (or click **"My Parking Slot Is Unavailable"** on booking `BLR-DEMO-A12` for vehicle `KA03AB1234`, Sedan, ₹30/hr, 3 hours).
3. Select **Reserved slot occupied** and submit — notice status is **`PENDING_VERIFICATION`** (slot A12 is not blindly disabled).
4. Click **"Simulate Verification (Demo)"** (or approve from the **Admin → ParkRescue Queue** tab).
5. Inspect the ranked replacement alternatives:
   - **Slot B05**: 100 m away, ₹30/hr
   - **Slot C08**: 250 m away, ₹25/hr (simulated refund credit ₹15)
   - **Slot D11**: 400 m away, ₹40/hr (simulated price protection credit ₹30)
6. Click **"Accept Replacement"** — reservation transfers atomically and displays:
   > **"ParkRescue Successful! Your parking reservation has been transferred."**
7. Open **Admin → Reliability Index** and **ParkRescue Recovery History** to view updated counts and transparent formula scores (BTM Layout intentionally shows **"Insufficient data"**).

---

## 10. Known Limitations & Simulated Features

- **Preview Environment Runtime**: Google AI Studio's browser preview sandbox does not have Java/Maven installed, so Java execution is verified only when run locally via `mvn spring-boot:run` and `mvn test`.
- **Demonstration Data**: Parking availability, hourly tariffs (₹20–₹50/hr), and reliability counters are sample demonstration data (not official BBMP live feeds).
- **Simulated Payments & Credits**: UPI/Card/Cash checkouts and Price Protection credits/refunds are simulated for academic demonstration — no real financial transactions occur.
- **Demo Accounts**: One-click demo roles in the frontend are strictly for evaluation; production deployments must enforce server-side authentication and `APP_ADMIN_TOKEN`.
