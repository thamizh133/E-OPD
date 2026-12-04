# E-OPD Clinical Workflow + OpenEMR + Live MariaDB Backend

Outpatient clinic (**E-OPD**) management system built with **React + TypeScript + Vite**, a custom **Node.js + Express (`eopd-api`)** companion backend, **MariaDB**, and **OpenEMR 8.5.0** (OIDC/OAuth2 Identity Provider + Standard REST/FHIR APIs) running in Docker.

The application implements all **5 user roles**, **25 pages**, **13 clinic attributes**, **RBAC permissions**, **flowchart color coding**, and **printable E-Prescription / Lab Report / GST Tax Invoice formats** defined in [E_OPD_COMPLETE_WORKFLOW.drawio](E_OPD_COMPLETE_WORKFLOW.drawio).

---

## 1. System Architecture & How It Works

```text
┌─────────────────────────────┐
│  React + Vite Frontend      │  http://localhost:5173
│  (25 Pages, HttpOnly Auth)  │  Proxies /eopd-api -> :4000, /openemr-proxy -> :8300
└──────────────┬──────────────┘
               │  HttpOnly Cookie (eopd_jwt) + credentials: 'include'
               ▼
┌─────────────────────────────┐
│  eopd-api (Node + Express)  │  http://localhost:4000 (Docker: memotrack_default)
│  • Verifies RS256 JWTs      │  Validates signature/iss/exp/nbf via OpenEMR JWKS
│  • Server-Side RBAC Matrix  │  Enforces CRUD/CRU/READ/NONE per role on every route
│  • OIDC PKCE + BFF Login    │  Keeps client_secret & tokens out of browser JS
└───────┬───────────────┬─────┘
        │               │
        │ JWKS / OAuth2 │ SQL (mysql2 pool)
        ▼               ▼
┌───────────────┐ ┌───────────────────────────────────┐
│ OpenEMR 8.5.0 │ │ MariaDB 11.4 (memotrack-db-1)     │
│ Docker :8300  │ │ Internal Docker network (:3306)   │
│ • OIDC / JWK  │ │ • OpenEMR core (users, patient_*) │
│ • REST / FHIR │ │ • 10 E-OPD tables (eopd_*)        │
└───────────────┘ └───────────────────────────────────┘
```

### Key Design Principles
- **Zero hardcoded clinical records**: All clinic, staff, patient, visit, inventory, lab catalog, prescription, lab report, billing, and alert data is loaded from **MariaDB** via `/eopd-api/bootstrap` and persisted back to MariaDB on every action.
- **RS256 JWT Security**: OpenEMR signs JWTs with its RSA private key; `eopd-api` verifies them cryptographically using OpenEMR's public key (`/oauth2/default/jwk`) via `jose`, resolves the user's role from `users` → `eopd_staff`, and enforces RBAC on every endpoint.
- **OpenEMR Dual-Sync**: When connected to OpenEMR in **Settings**, Patients, Encounters/Vitals, Facilities, Drugs, and Prescriptions also sync with OpenEMR's Standard REST API.

---

## 2. Complete Repository File Structure

```text
d:\github\E-OPD\
├── .gitignore                                # Git ignore rules (node_modules, dist, .env*, sample-exports)
├── BACKEND_CHANGES_REQUIRED.txt              # Production & Indian healthcare compliance hardening checklist
├── docker-compose.yml                        # Standalone OpenEMR + MariaDB Docker Compose reference
├── E_OPD_COMPLETE_WORKFLOW.drawio            # 7-sheet draw.io diagram (Architecture, 5 Role Flows, Print Formats)
├── README.md                                 # Complete repository & workflow documentation
├── backend/
│   ├── Dockerfile                            # node:20-alpine container image for eopd-api (port 4000)
│   ├── package.json                          # Backend dependencies (express, mysql2, jose, cookie-parser, cors)
│   ├── schema.sql                            # 10 MariaDB tables (eopd_clinics .. eopd_alerts)
│   └── server.js                             # Express API: OIDC PKCE, RS256 JWKS auth, RBAC, MariaDB CRUD
└── frontend/
    ├── .env.local                            # Local env overrides (gitignored; OpenEMR target & client ID)
    ├── index.html                            # Vite HTML entry point
    ├── package.json                          # Frontend dependencies (react, react-dom, vite, typescript)
    ├── package-lock.json                     # Locked npm dependency tree
    ├── tsconfig.json                         # TypeScript compiler configuration
    ├── tsconfig.node.json                    # TypeScript config for vite.config.ts
    ├── vite.config.ts                        # Vite dev server (:5173) & proxies (/eopd-api, /openemr-proxy)
    └── src/
        ├── App.tsx                           # Auth gate, role route guard (403), and 25-page router
        ├── index.css                         # Global styles, flowchart role badges, and @media print PDF rules
        ├── main.tsx                          # React DOM root mount
        ├── vite-env.d.ts                     # Vite import.meta.env TypeScript definitions
        ├── api/
        │   ├── eopdDbClient.ts               # Typed client for /eopd-api/* (credentials: 'include')
        │   └── openemrClient.ts              # OpenEMR OAuth2 + Standard REST API client
        ├── components/
        │   ├── Barcode.tsx                   # Deterministic SVG barcode generator for MRN/Rx/Lab samples
        │   ├── Icons.tsx                     # Zero-dependency inline SVG icons
        │   ├── Layout.tsx                    # Role-filtered sidebar, topbar, alerts drawer, mobile nav
        │   └── SlideDrawer.tsx               # Slide-over quick visit routing drawer
        ├── context/
        │   └── EopdContext.tsx               # Global state, JWT session check, DB persistence, OpenEMR sync
        ├── data/
        │   └── rbac.ts                       # Role colors, 25 PageId URL routes, ROLE_ALLOWED_PAGES, RBAC_MATRIX
        │   └── seed.ts                       # Empty form templates only (8-row disease template, blank clinic)
        ├── pages/
        │   ├── AuthAndOnboardingPages.tsx    # Signup_Login, Clinic_Registration_Form, Approval_Pending, Clinic_Profile, Settings
        │   ├── BillingPage.tsx               # E-Rx (? Qty Change) & Proprietary billing, GST, UPI/Cash, Tax Invoice print
        │   ├── InventoryPage.tsx             # 5-category inventory CRUD, CSV/Excel fetch, low-stock intent alerts
        │   ├── LabPages.tsx                  # Lab_Report_Entry, Lab_Report_Create (logo/headers), Lab_Report_Print
        │   ├── PatientFlowPages.tsx          # New_Patient_Signup (MRN), Existing_Patient_Details, Vitals, Triage
        │   ├── PrescriptionPages.tsx         # E_Prescription_Generation (from inventory) & printable E_Prescription_View
        │   └── StaffPages.tsx                # Admin_Dashboard & Doctor/Nurse/LabTech/Pharmacist Signup & Profile pages
        ├── types/
        │   └── eopd.ts                       # TypeScript interfaces & 25 PageId definitions
        └── utils/
            └── clinical.ts                   # BMI calculator & Indian MRP-inclusive CGST+SGST line math
```

---

## 3. Detailed File-by-File Reference

### Root Files
| File | Contents & How It Works |
|---|---|
| `README.md` | Full project architecture, file reference, security/JWT model, and step-by-step workflows. |
| `docker-compose.yml` | Reference Docker Compose file defining `mysql` (`mariadb:lts`) and `openemr` (`openemr/openemr:latest`). |
| `E_OPD_COMPLETE_WORKFLOW.drawio` | 7-tab draw.io diagram: Overview & Architecture, Admin, Nurse, Doctor, Lab Tech, Pharmacist, and Official Print Formats. |
| `BACKEND_CHANGES_REQUIRED.txt` | Production compliance checklist (DPDP Act 2023, Drugs & Cosmetics Act, GST, NMC E-Rx, ABDM, TLS, backups). |
| `.gitignore` | Excludes `node_modules/`, `dist/`, `.env*`, `*.local`, and `sample-exports/`. |

### Backend Companion Layer (`backend/`)
| File | Contents & How It Works |
|---|---|
| `backend/Dockerfile` | `node:20-alpine` image installing production deps and running `server.js` on port `4000`. |
| `backend/package.json` | Declares `express`, `mysql2`, `jose`, `cookie-parser`, and `cors`. |
| `backend/schema.sql` | Creates the 10 `eopd_*` tables (`eopd_clinics`, `eopd_staff`, `eopd_patients`, `eopd_visits`, `eopd_inventory`, `eopd_lab_catalog`, `eopd_prescriptions`, `eopd_lab_reports`, `eopd_bills`, `eopd_alerts`) inside MariaDB `openemr`. |
| `backend/server.js` | **Core API & Security Server**:<br>• **Auth**: `/eopd-api/auth/authorize` & `/callback` (OIDC PKCE `S256`), `/eopd-api/auth/login` (BFF token exchange setting `HttpOnly` `eopd_jwt` + `eopd_refresh` cookies), `/eopd-api/auth/me` (auto-refresh), `/eopd-api/auth/logout`.<br>• **JWKS Verification**: `verifyJwtAndResolve` validates OpenEMR `RS256` JWTs against `/oauth2/default/jwk` (`issuer`, `exp`, `nbf`).<br>• **RBAC**: `requireAuth` + `requirePerm(resource, action)` maps `sub` UUID → `users` → `eopd_staff` role and enforces `RBAC_MATRIX`.<br>• **CRUD**: `/eopd-api/bootstrap` and per-entity endpoints write to MariaDB and return fresh rows. |

### Frontend Core (`frontend/`)
| File | Contents & How It Works |
|---|---|
| `frontend/vite.config.ts` | Serves React app on `:5173` and proxies `/eopd-api` → `http://localhost:4000` and `/openemr-proxy` → `http://localhost:8300`. |
| `frontend/index.html` & `src/main.tsx` | Mounts the React `App` into `#root`. |
| `frontend/src/index.css` | Layout grid, responsive mobile nav, flowchart role color badges, and `@media print` rules for **Save as PDF**. |
| `frontend/src/App.tsx` | Checks `authChecking`, gates unauthenticated users to `PUBLIC_PAGES`, enforces `isPageAllowedForRole`, and routes all 25 `PageId`s. |
| `frontend/src/types/eopd.ts` | Defines `Role`, `PageId` (25 pages), `ClinicRegistration`, `StaffMember`, `Patient`, `VisitEntry`, `InventoryItem`, `EPrescription`, `LabTestCatalogItem`, `LabReport`, `BillRecord`, and `AlertDialogue`. |
| `frontend/src/utils/clinical.ts` | `computeBmi(weightKg, heightCm)` and `calcIndianGstLine(...)` (MRP-inclusive CGST/SGST back-calculation). |

### Frontend API, Context & Data (`frontend/src/`)
| File | Contents & How It Works |
|---|---|
| `api/eopdDbClient.ts` | Fetch wrapper with `credentials: 'include'` for all `/eopd-api/*` auth, bootstrap, and CRUD endpoints. |
| `api/openemrClient.ts` | OpenEMR OAuth2 discovery/registration/token and Standard REST API client (`patient`, `encounter`, `vital`, `facility`, `drug`, `prescription`, `medical_problem`, `allergy`). |
| `context/EopdContext.tsx` | Verifies session via `/eopd-api/auth/me` on load, bootstraps all 10 resources from MariaDB, executes DB-backed mutations on every user action, and optionally syncs with OpenEMR REST API. |
| `data/rbac.ts` | Defines `ROLE_META` (flowchart hex colors), `PAGE_ROUTES` (25 URLs), `PUBLIC_PAGES`, `ROLE_ALLOWED_PAGES`, `RBAC_MATRIX`, and `canCreate`/`canEdit`/`canDelete` helpers. |
| `data/seed.ts` | Contains **only empty form templates** (`DEFAULT_DISEASE_HISTORY_TEMPLATE` 8 rows & blank `INITIAL_CLINIC`); zero hardcoded patient/staff/inventory records. |

### Frontend Components & Pages (`frontend/src/`)
| File | Contents & How It Works |
|---|---|
| `components/Layout.tsx` | Role-filtered sidebar, topbar with global search, OpenEMR sync status, alerts notification drawer, and mobile bottom nav. |
| `components/SlideDrawer.tsx` | Slide-over drawer used on Admin Dashboard for quick visit routing across Vitals, Triage, Doctor, Lab, and Pharmacy. |
| `components/Barcode.tsx` | Renders deterministic SVG barcodes for MRNs, E-Prescriptions, and Lab Sample IDs. |
| `components/Icons.tsx` | Inline SVG icon set (zero external icon library dependency). |
| `pages/AuthAndOnboardingPages.tsx` | `SignupLoginPage` (RS256 JWT login + OIDC PKCE SSO), `ClinicRegistrationPage` (13 attributes + per-doctor names), `ApprovalPendingPage` (verification + credential issuance + interactive Individual Consent Form), `ClinicProfilePage`, and `SettingsPage` (OpenEMR connection + Reload from DB). |
| `pages/StaffPages.tsx` | `AdminDashboardPage` (KPIs, patient story bar, visit queue, slide-over routing) and `StaffSignupPage` / `StaffProfilePage` for Doctors, Nurses, Lab Techs, and Pharmacists. |
| `pages/PatientFlowPages.tsx` | `NewPatientSignupPage` (MRN + 8-disease history + allergies), `ExistingPatientDetailsPage` (search & edit), `PatientVitalsPage` (Temp/SpO2/PR/BP/Wt/Ht/BMI + abnormal vitals auto-alert), and `PatientTriagePage` (Normal/Priority/Urgent + Waiting List → Doctor). |
| `pages/PrescriptionPages.tsx` | `EPrescriptionGenerationPage` (prefetched header, allergy conflict alert, inventory drug picker, duration, Before/After food, M-A-E-N dosage, special orders, surgical flag, lab test requests) and printable `EPrescriptionViewPage`. |
| `pages/LabPages.tsx` | `LabReportEntryPage` (E-Rx lab requests, sample collection + barcode, lab test catalog CRUD), `LabReportCreatePage` (instrument, lab logo upload, custom headers, parameter results + flags, interpretations), and printable `LabReportPrintPage`. |
| `pages/InventoryPage.tsx` | Dynamic inventory CRUD across 5 categories (`Drugs`, `Surgicals`, `Lab Items`, `Equipment & Stationaries`, `Pads & Cards`), CSV/Excel import, and low-stock intent alerts. |
| `pages/BillingPage.tsx` | `E-Prescription` billing (with `? QUANTITY CHANGE` between Prescribed and Billable count) and `Proprietary` walk-in billing, expired-batch block, MRP-inclusive CGST+SGST, Cash/UPI, atomic stock deduction, and printable `.print-sheet` GST Tax Invoice. |

---

## 4. Workflows (End-to-End & By Role)

### Overall Patient Clinical Journey
1. **Arrival & Registration (`Nurse / Doctor`)**: Check if patient is registered → if **No**, `New_Patient_Signup_page` generates an `MRN` and records 8-disease history & allergies; if **Yes**, `Existing_Patient_Details_page` searches by MRN/Name/Phone.
2. **Vitals & Triage (`Nurse / Doctor`)**: `Patient_Vitals_page` records `Temp, SpO2, PR, BP, Weight, Height` (auto-calculates BMI and raises a `#FF0000` alert + `Urgent` flag if `Temp >= 100.4°F`, `SpO2 < 94%`, `PR > 110`, or `Systolic BP >= 145`). `Patient_Triage_page` assigns the patient to the Doctor Waiting List.
3. **Doctor Consultation & E-Rx (`Doctor`)**: Doctor reviews vitals/history, optionally flags **Surgical Intervention**, and generates an E-Prescription (`E_Prescription_Generation`) selecting drugs from Inventory with duration, Before/After food, M-A-E-N dosage, special orders, and optional Lab Test requests.
4. **Lab Workflow (`Lab Technician`, if tests ordered)**: `Lab_Report_Entry_Page` receives the request and generates a 12-digit barcode on sample collection → `Lab_Report_Create_Page` records instrument, logo, results, flags (`Normal/Low/High/Borderline`), and interpretations → `Lab_Report_Print_Page` prints the Pathology Report.
5. **Pharmacy & Billing (`Pharmacist`)**: `Billing_Page` loads the E-Prescription (allowing `? QUANTITY CHANGE`) or adds Proprietary items, blocks expired batches, computes MRP-inclusive CGST+SGST, accepts Cash/UPI, deducts Inventory stock, marks the Visit `Completed`, and prints the GST Tax Invoice.

### Role Color Coding & RBAC Matrix
| Role | Color | Permissions |
|---|---|---|
| **Admin / Forms / Triage** | `#99FFFF` | Clinic (`CRUD`), Staff (`CRUD`), Patients (`CRUD`), Lab Catalog (`CRUD`), Inventory (`CRUD`), Vitals/Triage/E-Rx/Lab Reports/Billing (`READ`) |
| **Doctor** | `#CCFF99` | Patients (`CRUD`), Vitals (`CRUD`), Triage (`CRUD`), E-Prescription (`CRUD`), Lab Catalog (`CRUD`), Staff (`CRU`), Clinic/Lab Reports/Inventory (`READ`) |
| **Nurse / OP Staff** | `#FFFF66` | Patients (`CRU`), Vitals (`CRU`), Triage (`CRU`), Clinic/Staff/E-Rx/Lab Reports/Inventory (`READ`) |
| **Lab Technician** | `#ffe6cc` | Lab Catalog (`CRUD`), Lab Reports (`CRU`), Clinic/Staff/Patients/E-Rx/Inventory (`READ`) |
| **Pharmacist** | `#e1d5e7` | Inventory (`CRU`), Billing (`CRU`), Clinic/Staff/Patients/E-Rx (`READ`) |
| **Approval / Consent** | `#e3c800` | Pending clinic approval, credential sharing, individual team consent forms |
| **Warnings & Alerts** | `#FF0000` | Abnormal vitals, drug allergy conflicts, expired stock blocks, low-stock intent alerts |

---

## 5. Complete Step-by-Step Setup & Run Guide

### Prerequisites
- **Docker Desktop** running
- **Node.js** (v18+ / v20+) and **npm**

---

### Step 1: Verify OpenEMR & MariaDB Containers
Ensure your OpenEMR (`memotrack-openemr-1` on port `8300`) and MariaDB (`memotrack-db-1` on internal `memotrack_default` network) containers are running:

```powershell
docker ps --format "table {{.Names}}\t{{.Status}}\t{{.Ports}}"
```
*(If starting from scratch using this repo's [docker-compose.yml](docker-compose.yml), run `docker compose up -d` and wait 1–3 minutes for OpenEMR initialization.)*

---

### Step 2: Apply E-OPD MariaDB Schema & Enable OpenEMR API/OAuth2 (One-Time)

1. Apply [backend/schema.sql](backend/schema.sql) to create the 10 `eopd_*` tables in MariaDB:
   ```powershell
   Get-Content d:\github\E-OPD\backend\schema.sql -Raw | docker exec -i memotrack-db-1 mariadb -u openemr -popenemr openemr
   ```

2. Ensure OpenEMR REST API & OAuth2 Password Grant are enabled in `globals`:
   ```powershell
   docker exec memotrack-db-1 mariadb -u openemr -popenemr openemr -e "UPDATE globals SET gl_value='1' WHERE gl_name IN ('rest_api','rest_fhir_api','oauth_password_grant'); UPDATE globals SET gl_value='http://localhost:8300' WHERE gl_name='site_addr_oath';"
   ```

3. Verify OpenEMR OIDC discovery responds (`200 OK`):
   ```powershell
   Invoke-RestMethod -Uri "http://localhost:8300/oauth2/default/.well-known/openid-configuration" | Select-Object issuer, jwks_uri
   ```

---

### Step 3: Build & Run the Custom `eopd-api` Backend (Docker)

Read `VITE_OPENEMR_CLIENT_ID` and `VITE_OPENEMR_CLIENT_SECRET` from `frontend/.env.local` (or pass your enabled OpenEMR OAuth2 client credentials) and start `eopd-api` on the `memotrack_default` network:

```powershell
$envLines = Get-Content d:\github\E-OPD\frontend\.env.local
$cid = ($envLines | Where-Object { $_ -like "VITE_OPENEMR_CLIENT_ID=*" }) -replace "VITE_OPENEMR_CLIENT_ID=", ""
$csec = ($envLines | Where-Object { $_ -like "VITE_OPENEMR_CLIENT_SECRET=*" }) -replace "VITE_OPENEMR_CLIENT_SECRET=", ""

docker build -t eopd-api:latest d:\github\E-OPD\backend
docker rm -f eopd-api 2>$null
docker run -d --name eopd-api --network memotrack_default --restart always `
  -p 4000:4000 `
  -e DB_HOST=db -e DB_USER=openemr -e DB_PASSWORD=openemr -e DB_NAME=openemr `
  -e ALLOWED_ORIGIN=http://localhost:5173 `
  -e OPENEMR_INTERNAL_URL=http://memotrack-openemr-1 `
  -e OPENEMR_PUBLIC_URL=http://localhost:8300 `
  -e OPENEMR_CLIENT_ID=$cid `
  -e OPENEMR_CLIENT_SECRET=$csec `
  eopd-api:latest
```

Verify `eopd-api` health (`{ ok: true, db: "mariadb", auth: "RS256-JWKS" }`):
```powershell
Invoke-RestMethod -Uri "http://localhost:4000/eopd-api/health"
```

---

### Step 4: Install & Run the React Frontend

```powershell
cd d:\github\E-OPD\frontend
npm install
npm run dev
```

Open **`http://localhost:5173`** in your browser.
*(If a previous Vite process was already running on port `5173`, stop it and re-run `npm run dev` so it loads the `/eopd-api` and `/openemr-proxy` proxies in [frontend/vite.config.ts](frontend/vite.config.ts).)*

---

### Step 5: Sign In & Test Role Accounts
On **`http://localhost:5173`**, click any role pill or enter one of the OpenEMR-provisioned accounts (password: **`pass`**) and click **Sign In with RS256 JWT** (or **Sign in with OpenEMR SSO (PKCE)**):

| Role | Username | Password |
|---|---|---|
| **Admin** | `admin` | `pass` |
| **Doctor** | `dr.arjun` | `pass` |
| **Nurse / OP Staff** | `nurse.ananya` | `pass` |
| **Lab Technician** | `lab.karthik` | `pass` |
| **Pharmacist** | `pharm.meera` | `pass` |

*(Optional)* To also enable live OpenEMR REST API sync (for pushing new patients/encounters/prescriptions to OpenEMR), go to **Settings → OpenEMR Backend Connection** and click **Connect & Sync OpenEMR** with `admin` / `pass`.

---

### Step 6: Typecheck, Production Build & Utilities

```powershell
# Typecheck + strict lint + Vite production build
cd d:\github\E-OPD\frontend
npm run check
```

#### Printing & PDF Export
Click **Print E-Prescription**, **Print Lab Report**, or **Print Selected Tax Invoice** (`window.print()`) and choose **Save as PDF**. `@media print` in `frontend/src/index.css` hides all navigation and `.no-print` controls.

#### Inventory CSV Upload Format
In **Inventory → Fetch from Excel / CSV**, upload a `.csv` file with:
```csv
Category,SubCategory,GenericName,BrandName,BatchNo,PerStripCount,StripsCount,ReorderLevel,PerUnitPrice,MRP,GSTPercent
Drugs,Tablets,Paracetamol 500mg,Dolo 500,PCM-01,15,20,50,2.5,3.0,12
```
