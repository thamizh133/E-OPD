# E-OPD Frontend + OpenEMR Backend Setup

Outpatient clinic (E-OPD) workflow frontend built with **React + TypeScript + Vite**, connected to a local **OpenEMR + MariaDB** Docker backend.

The UI layout follows a clean card/drawer/mobile dashboard style while implementing the actors, attributes, RBAC permissions, color coding, and 25 screens defined in the E-OPD workflow specification.

---

## Project Structure

```text
open-emr/
├── docker-compose.yml              # OpenEMR (openemr/openemr:latest) + MariaDB (mariadb:lts)
├── README.md
└── frontend/                       # Separate React + TypeScript + Vite frontend
    ├── package.json
    ├── vite.config.ts              # Dev proxy (/openemr-proxy -> https://localhost:8443)
    └── src/
        ├── api/openemrClient.ts    # OAuth2 + OpenEMR Standard REST API client
        ├── context/EopdContext.tsx # App state, localStorage persistence & OpenEMR sync
        ├── data/
        │   ├── rbac.ts             # Role colors & CRUD/CRU/READ permission matrix
        │   └── seed.ts             # 8 disease history rows & 8 lab test catalog definitions
        ├── types/eopd.ts           # TypeScript models & 25 PageId definitions
        ├── components/
        │   ├── Layout.tsx          # Sidebar, topbar, role switcher, alerts drawer, mobile nav
        │   ├── SlideDrawer.tsx     # Slide-over visit routing drawer
        │   ├── Barcode.tsx         # Printable barcode component
        │   └── Icons.tsx           # Zero-dependency inline SVG icons
        └── pages/
            ├── AuthAndOnboardingPages.tsx
            ├── StaffPages.tsx
            ├── PatientFlowPages.tsx
            ├── PrescriptionPages.tsx
            ├── InventoryPage.tsx
            ├── LabPages.tsx
            └── BillingPage.tsx
```

---

## 1. Start the OpenEMR Backend (Docker)

Prerequisites: **Docker Desktop** running.

From the repository root (`c:\Users\acer\Desktop\open-emr`):

```powershell
docker compose up -d
```

First-time startup takes 1–3 minutes while MariaDB initializes and OpenEMR runs auto-configuration. Watch progress with:

```powershell
docker compose logs -f openemr
```

Check container health:

```powershell
docker compose ps
```

### Accessing OpenEMR
- **HTTPS:** `https://localhost:8443` *(accept the self-signed certificate warning in your browser)*
- **HTTP:** `http://localhost:8080`
- **Default Credentials (from `docker-compose.yml`):**
  - **Username:** `admin`
  - **Password:** `pass`

> **Note:** Do not open `http://localhost:8443` (plain HTTP on the HTTPS port) — Apache will return `You're speaking plain HTTP to an SSL-enabled server port`. Always use **`https://localhost:8443`** or **`http://localhost:8080`**.

---

## 2. Enable OpenEMR REST API & OAuth2 (One-Time Setup)

Before connecting the React frontend, enable OpenEMR's Standard REST API and OAuth2 Password Grant:

1. Log in to **`https://localhost:8443`** as **`admin`** / **`pass`**.
2. Go to **Administration → Config → Connectors** (or **Administration → Globals → Connectors**).
3. Configure:
   - **Site Address:** `https://localhost:8443`
   - **Enable OpenEMR Standard REST API:** Checked (`On`)
   - **OAuth2 Password Grant:** `On`
4. Click **Save**.

---

## 3. Install & Run the React Frontend

Prerequisites: **Node.js** (v18+ / v24 tested) and **npm**.

```powershell
cd c:\Users\acer\Desktop\open-emr\frontend
npm install
npm run dev
```

Open **`http://localhost:5173`** in your browser.

### Production Build
```powershell
cd c:\Users\acer\Desktop\open-emr\frontend
npm run build
npm run preview
```

### Custom OpenEMR Target URL (Optional)
By default, [frontend/vite.config.ts](frontend/vite.config.ts) proxies `/openemr-proxy` to `https://localhost:8443` with `secure: false`. To point to another OpenEMR host/port:

```powershell
$env:VITE_OPENEMR_TARGET="https://localhost:9300"
npm run dev
```

---

## 4. Connect the Frontend to OpenEMR

1. In the React app (`http://localhost:5173`), click **Connect OpenEMR** in the top bar (or navigate to **Settings** / **Signup / Login**).
2. Click **1. Register OAuth2 Client**.
   - If your OpenEMR instance requires manual client approval, go to `https://localhost:8443` → **Administration → System → API Clients** and enable the newly registered **`E-OPD MemoTrack Frontend`** client.
3. Enter your OpenEMR credentials (**`admin`** / **`pass`**) and click **2. Connect & Sync OpenEMR**.
4. Once connected, the top bar indicator switches to **OpenEMR Live** (clicking it runs `Sync Now`).

### Data Sync Scope
| Data Area | Backend Synced? | Endpoint / Storage |
|---|---|---|
| **Patients** (register & list) | Yes (when connected) | `GET/POST /apis/default/api/patient` |
| **Visits & Vitals** (encounter + vitals) | Yes (when connected) | `POST /apis/default/api/patient/{puuid}/encounter` & `/vital` |
| **Clinic Facility** | Yes (when connected) | `GET/POST /apis/default/api/facility` |
| **Drugs Catalog** | Yes (when connected) | `GET /apis/default/api/drug` |
| **E-OPD Extensions** (staff consent, triage criteria, lab report printouts, GST/UPI billing, inventory batches) | Local browser storage | `localStorage` (`eopd_state_v2`, `eopd_openemr_auth_v1`) |

> The app starts with **zero dummy patient/staff/inventory records**—only the 8-disease history table template and 8-test lab catalog from the flowchart.

---

## 5. Flowchart Color Coding & Roles

| Role / Element | Color | Permissions & Responsibilities |
|---|---|---|
| **Nurse / OP Staff** | `#FFFF66` | Patient registration (MRN), patient details (`CRU`), vitals (`CRU`), triage (`CRU`) |
| **Doctor** | `#CCFF99` | Patient records (`CRUD`), vitals & triage (`CRUD`), E-Prescription (`CRUD`), surgical intervention |
| **Lab Technician** | `#ffe6cc` | `READ` lab requests from E-Rx, sample collection + barcode, Lab Test catalog (`CRUD`), Lab Reports (`CRU`) |
| **Pharmacist** | `#e1d5e7` | `READ` E-Prescription, Inventory (`CRU`), Billing from E-Rx (with quantity adjustment) & Proprietary billing (`CRU`) |
| **Admin / Forms / Inventory / Triage** | `#99FFFF` | Clinic registration (13 attributes), staff verification & login issuance, Inventory (`CRUD` + CSV/Excel import) |
| **Approval / Consent** | `#e3c800` | Pending clinic approval, credential sharing, individual team consent forms |
| **Warnings & Alert Dialogues** | `#FF0000` | Abnormal vital sign alerts & low-stock intent alerts |

### All 25 Implemented Pages
- **Auth & Clinic:** `Signup_Login`, `Clinic_Registration_Form`, `Approval_Pending_Page`, `Clinic_Profile_Page`, `Admin_Dashboard_Page`, `Settings_Page`
- **Staff:** `Doctor_Signup_page`, `Doctor_Profile_Page`, `Nurse/Staff_Signup_page`, `Nurse_Profile_Page`, `Lab_Technician_Signup_page`, `Lab_Technician_Profile_Page`, `Pharmacist_Signup_page`, `Pharmacist_Profile_Page`
- **Patient Story:** `New_Patient_Signup_page`, `Existing_Patient_Details_page`, `Patient_Vitals_page`, `Patient_Triage_page`
- **E-Prescription:** `E_Prescription_Generation`, `E_Prescription_View` *(printable)*
- **Lab:** `Lab_Report_Entry_Page`, `Lab_Report_Create_Page`, `Lab_Report_Print_Page` *(printable)*
- **Inventory & Billing:** `Inventory_Page`, `Billing_Page` *(E-Rx & Proprietary, Cash/UPI)*

---

## 6. Inventory CSV / Excel Upload Format

In **Inventory → Fetch from Excel / CSV**, upload a `.csv` file with the following header row:

```csv
Category,SubCategory,GenericName,BrandName,BatchNo,PerStripCount,StripsCount,ReorderLevel,PerUnitPrice,MRP,GSTPercent
Drugs,Tablets,Paracetamol 500mg,Dolo 500,PCM-01,15,20,50,2.5,3.0,12
```

---

## 7. Useful Docker Commands

```powershell
# Stop containers (preserve data)
docker compose stop

# Stop and remove containers (preserve database & site volumes)
docker compose down

# Stop and delete all volumes (full reset of OpenEMR & MariaDB)
docker compose down -v
```
