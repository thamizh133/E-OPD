import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  OpenEmrConnectionState,
  openemrApi,
  registerOpenEmrClient,
  requestPasswordToken,
} from '../api/openemrClient';
import {
  AlertDialogue,
  BillLineItem,
  BillRecord,
  ClinicRegistration,
  EPrescription,
  InventoryItem,
  LabReport,
  LabTestCatalogItem,
  PageId,
  Patient,
  Role,
  StaffMember,
  VisitEntry,
  VisitStage,
} from '../types/eopd';
import { ROLE_META } from '../data/rbac';
import {
  DEFAULT_DISEASE_HISTORY_TEMPLATE,
  INITIAL_CLINIC,
  INITIAL_LAB_TESTS_CATALOG,
} from '../data/seed';

interface PersistedState {
  currentRole: Role;
  currentPage: PageId;
  clinic: ClinicRegistration;
  staff: StaffMember[];
  patients: Patient[];
  visits: VisitEntry[];
  inventory: InventoryItem[];
  labCatalog: LabTestCatalogItem[];
  prescriptions: EPrescription[];
  labReports: LabReport[];
  bills: BillRecord[];
  alerts: AlertDialogue[];
}

const STORAGE_KEY = 'eopd_state_v2';
const AUTH_STORAGE_KEY = 'eopd_openemr_auth_v1';

const DEFAULT_OPENEMR_STATE: OpenEmrConnectionState = {
  connected: false,
  baseUrl: 'https://localhost:8443',
  site: 'default',
  clientId: '',
  clientSecret: '',
  username: 'admin',
  accessToken: '',
  refreshToken: '',
  expiresAt: 0,
  lastSyncAt: '',
  lastError: '',
};

function loadOpenEmrAuth(): OpenEmrConnectionState {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    if (raw) return { ...DEFAULT_OPENEMR_STATE, ...JSON.parse(raw) };
  } catch {
    // ignore
  }
  return DEFAULT_OPENEMR_STATE;
}

function loadInitialState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      return JSON.parse(raw) as PersistedState;
    }
  } catch {
    // Ignore corrupt localStorage and fall back to seed
  }
  return {
    currentRole: 'ADMIN',
    currentPage: 'Admin_Dashboard_Page',
    clinic: INITIAL_CLINIC,
    staff: [],
    patients: [],
    visits: [],
    inventory: [],
    labCatalog: INITIAL_LAB_TESTS_CATALOG,
    prescriptions: [],
    labReports: [],
    bills: [],
    alerts: [],
  };
}

interface EopdContextValue extends PersistedState {
  openemr: OpenEmrConnectionState;
  syncing: boolean;
  selectedPatientMrn: string;
  selectedVisitId: string;
  selectedPrescriptionId: string;
  selectedLabReportId: string;
  globalSearch: string;
  setGlobalSearch: (q: string) => void;
  setSelectedPatientMrn: (mrn: string) => void;
  setSelectedVisitId: (id: string) => void;
  setSelectedPrescriptionId: (id: string) => void;
  setSelectedLabReportId: (id: string) => void;
  navigate: (page: PageId) => void;
  switchRole: (role: Role, redirect?: boolean) => void;
  registerOAuthClient: (site?: string) => Promise<{ clientId: string; clientSecret: string }>;
  connectOpenEmr: (params: {
    username: string;
    password: string;
    clientId?: string;
    clientSecret?: string;
    site?: string;
  }) => Promise<void>;
  disconnectOpenEmr: () => void;
  syncFromOpenEmr: (tokenOverride?: string, siteOverride?: string) => Promise<{ patientsSynced: number; drugsSynced: number }>;
  saveClinic: (clinic: ClinicRegistration) => void;
  approveClinic: () => void;
  upsertStaff: (member: StaffMember) => void;
  verifyAndCreateCredentials: (staffId: string, username: string) => void;
  signStaffConsent: (staffId: string) => void;
  registerPatient: (patient: Omit<Patient, 'mrn' | 'createdAt'>) => Patient;
  updatePatient: (patient: Patient) => void;
  createOrUpdateVisit: (visit: Omit<VisitEntry, 'id' | 'createdAt'> & { id?: string }) => VisitEntry;
  updateVisitStage: (visitId: string, stage: VisitStage, triagePriority?: VisitEntry['triagePriority'], triageCriteria?: string) => void;
  savePrescription: (rx: Omit<EPrescription, 'id' | 'createdAt'> & { id?: string }) => EPrescription;
  deletePrescription: (id: string) => void;
  upsertInventoryItem: (item: InventoryItem) => void;
  deleteInventoryItem: (id: string) => void;
  importInventoryRows: (items: InventoryItem[]) => void;
  upsertLabCatalogItem: (item: LabTestCatalogItem) => void;
  deleteLabCatalogItem: (id: string) => void;
  saveLabReport: (report: LabReport) => void;
  finalizeBill: (
    billType: 'E-Prescription' | 'Proprietary',
    items: BillLineItem[],
    previousBalance: number,
    paymentMode: 'Cash' | 'UPI',
    prescriptionId?: string,
    patientMrn?: string,
    patientName?: string
  ) => BillRecord;
  acknowledgeAlert: (id: string) => void;
  addAlert: (alert: Omit<AlertDialogue, 'id' | 'timestamp' | 'acknowledged'>) => void;
  resetDemoData: () => void;
}

const EopdContext = createContext<EopdContextValue | null>(null);

export const EopdProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<PersistedState>(loadInitialState);
  const [openemr, setOpenemr] = useState<OpenEmrConnectionState>(loadOpenEmrAuth);
  const [syncing, setSyncing] = useState(false);

  const [selectedPatientMrn, setSelectedPatientMrn] = useState<string>(state.patients[0]?.mrn ?? '');
  const [selectedVisitId, setSelectedVisitId] = useState<string>(state.visits[0]?.id ?? '');
  const [selectedPrescriptionId, setSelectedPrescriptionId] = useState<string>(state.prescriptions[0]?.id ?? '');
  const [selectedLabReportId, setSelectedLabReportId] = useState<string>(state.labReports[0]?.id ?? '');
  const [globalSearch, setGlobalSearch] = useState('');

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore
    }
  }, [state]);

  useEffect(() => {
    try {
      localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(openemr));
    } catch {
      // ignore
    }
  }, [openemr]);

  const navigate = (page: PageId) => {
    setState((prev) => ({ ...prev, currentPage: page }));
  };

  const switchRole = (role: Role, redirect = true) => {
    setState((prev) => ({
      ...prev,
      currentRole: role,
      currentPage: redirect ? ROLE_META[role].defaultPage : prev.currentPage,
    }));
  };

  const registerOAuthClient = async (site = openemr.site || 'default') => {
    const res = await registerOpenEmrClient(site);
    setOpenemr((prev) => ({
      ...prev,
      site,
      clientId: res.client_id,
      clientSecret: res.client_secret,
      lastError: '',
    }));
    return { clientId: res.client_id, clientSecret: res.client_secret };
  };

  const syncFromOpenEmr = async (tokenOverride?: string, siteOverride?: string) => {
    const token = tokenOverride || openemr.accessToken;
    const site = siteOverride || openemr.site || 'default';
    if (!token) throw new Error('Not authenticated with OpenEMR.');

    setSyncing(true);
    try {
      const [remotePatients, remoteFacilities, remoteDrugs] = await Promise.all([
        openemrApi.getPatients(token, site).catch(() => []),
        openemrApi.getFacilities(token, site).catch(() => []),
        openemrApi.getDrugs(token, site).catch(() => []),
      ]);

      setState((prev) => {
        const mergedPatients = [...prev.patients];
        (Array.isArray(remotePatients) ? remotePatients : []).forEach((rp) => {
          const mrn = rp.pubpid || (rp.pid ? `OEMR-${rp.pid}` : rp.uuid || '');
          const fullName = [rp.fname, rp.lname].filter(Boolean).join(' ').trim() || 'OpenEMR Patient';
          const birthYear = rp.DOB ? Number(rp.DOB.slice(0, 4)) : 1995;
          const age = Math.max(0, new Date().getFullYear() - (Number.isNaN(birthYear) ? 1995 : birthYear));
          const existingIdx = mergedPatients.findIndex(
            (p) => (rp.uuid && p.openemrUuid === rp.uuid) || (mrn && p.mrn === mrn)
          );
          const mapped: Patient = {
            mrn: mrn || `OEMR-${mergedPatients.length + 1}`,
            name: fullName,
            age,
            sex: rp.sex === 'Female' ? 'Female' : rp.sex === 'Other' ? 'Other' : 'Male',
            address: [rp.street, rp.city].filter(Boolean).join(', ') || '-',
            govIdOptional: '',
            phoneNumber: rp.phone_cell || rp.phone_home || '-',
            heightCm: 165,
            weightKg: 65,
            differentlyAbled: false,
            diseaseHistory: DEFAULT_DISEASE_HISTORY_TEMPLATE.map((d) => ({ ...d })),
            createdAt: new Date().toISOString(),
            openemrUuid: rp.uuid,
            openemrPid: rp.pid ? String(rp.pid) : undefined,
          };
          if (existingIdx >= 0) {
            mergedPatients[existingIdx] = { ...mergedPatients[existingIdx], ...mapped, diseaseHistory: mergedPatients[existingIdx].diseaseHistory };
          } else {
            mergedPatients.unshift(mapped);
          }
        });

        const mergedInv = [...prev.inventory];
        (Array.isArray(remoteDrugs) ? remoteDrugs : []).forEach((rd) => {
          const id = rd.uuid ? `OEMR-DRG-${rd.uuid.slice(0, 6)}` : `OEMR-DRG-${rd.drug_id}`;
          if (!mergedInv.some((i) => i.id === id) && rd.name) {
            mergedInv.push({
              id,
              category: 'Drugs',
              subCategory: rd.form || 'Tablets',
              genericName: rd.name,
              brandName: rd.name,
              batchNo: rd.ndc_number || 'OEMR-BATCH',
              units: rd.unit || 'Units',
              perStripCount: 10,
              stripsCount: 10,
              stockQuantity: 100,
              reorderLevel: 20,
              perUnitPrice: 10,
              mrp: 12,
              gstPercent: 12,
              source: 'Manual',
            });
          }
        });

        const primaryFac = Array.isArray(remoteFacilities) ? remoteFacilities[0] : undefined;
        return {
          ...prev,
          patients: mergedPatients,
          inventory: mergedInv,
          clinic: primaryFac?.name
            ? {
                ...prev.clinic,
                establishmentName: primaryFac.name,
                address: [primaryFac.street, primaryFac.city].filter(Boolean).join(', ') || prev.clinic.address,
                contactNumber: primaryFac.phone || prev.clinic.contactNumber,
                openemrFacilityUuid: primaryFac.uuid,
              }
            : prev.clinic,
        };
      });

      setOpenemr((prev) => ({
        ...prev,
        connected: true,
        lastSyncAt: new Date().toISOString(),
        lastError: '',
      }));

      return {
        patientsSynced: Array.isArray(remotePatients) ? remotePatients.length : 0,
        drugsSynced: Array.isArray(remoteDrugs) ? remoteDrugs.length : 0,
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setOpenemr((prev) => ({ ...prev, lastError: msg }));
      throw err;
    } finally {
      setSyncing(false);
    }
  };

  const connectOpenEmr = async (params: {
    username: string;
    password: string;
    clientId?: string;
    clientSecret?: string;
    site?: string;
  }) => {
    const site = params.site || openemr.site || 'default';
    let clientId = params.clientId ?? openemr.clientId;
    let clientSecret = params.clientSecret ?? openemr.clientSecret;

    if (!clientId) {
      const reg = await registerOAuthClient(site);
      clientId = reg.clientId;
      clientSecret = reg.clientSecret;
    }

    const tokenRes = await requestPasswordToken({
      site,
      clientId,
      clientSecret,
      username: params.username,
      password: params.password,
    });

    const expiresAt = Date.now() + (tokenRes.expires_in || 3600) * 1000;
    setOpenemr((prev) => ({
      ...prev,
      connected: true,
      site,
      clientId,
      clientSecret,
      username: params.username,
      accessToken: tokenRes.access_token,
      refreshToken: tokenRes.refresh_token || '',
      expiresAt,
      lastError: '',
    }));

    await syncFromOpenEmr(tokenRes.access_token, site);
  };

  const disconnectOpenEmr = () => {
    setOpenemr((prev) => ({
      ...prev,
      connected: false,
      accessToken: '',
      refreshToken: '',
      expiresAt: 0,
      lastError: '',
    }));
  };

  const saveClinic = (clinic: ClinicRegistration) => {
    setState((prev) => ({ ...prev, clinic }));
    if (openemr.connected && openemr.accessToken) {
      openemrApi
        .createFacility(
          openemr.accessToken,
          {
            name: clinic.establishmentName,
            phone: clinic.contactNumber,
            street: clinic.address,
            federal_ein: clinic.gstin,
          },
          openemr.site
        )
        .catch((err) => {
          setOpenemr((prev) => ({ ...prev, lastError: `Facility sync warning: ${err.message}` }));
        });
    }
  };

  const approveClinic = () => {
    setState((prev) => ({
      ...prev,
      clinic: { ...prev.clinic, approvalStatus: 'Approved' },
    }));
  };

  const upsertStaff = (member: StaffMember) => {
    setState((prev) => {
      const exists = prev.staff.some((s) => s.id === member.id);
      return {
        ...prev,
        staff: exists ? prev.staff.map((s) => (s.id === member.id ? member : s)) : [...prev.staff, member],
      };
    });
  };

  const verifyAndCreateCredentials = (staffId: string, username: string) => {
    setState((prev) => ({
      ...prev,
      staff: prev.staff.map((s) =>
        s.id === staffId
          ? {
              ...s,
              verified: true,
              credentialsCreated: true,
              credentialsShared: true,
              loginUsername: username,
            }
          : s
      ),
    }));
  };

  const signStaffConsent = (staffId: string) => {
    setState((prev) => ({
      ...prev,
      staff: prev.staff.map((s) =>
        s.id === staffId
          ? { ...s, consentSigned: true, consentSignedAt: new Date().toISOString() }
          : s
      ),
    }));
  };

  const registerPatient = (input: Omit<Patient, 'mrn' | 'createdAt'>): Patient => {
    const nextNum = state.patients.length + 1;
    const mrn = `MRN-2026-${String(nextNum).padStart(4, '0')}`;
    const newPatient: Patient = {
      ...input,
      mrn,
      createdAt: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      patients: [newPatient, ...prev.patients],
    }));
    setSelectedPatientMrn(mrn);

    // Write-through to OpenEMR Standard REST API if connected
    if (openemr.connected && openemr.accessToken) {
      const parts = input.name.trim().split(/\s+/);
      const fname = parts[0] || input.name;
      const lname = parts.slice(1).join(' ') || 'Patient';
      const birthYear = Math.max(1900, new Date().getFullYear() - input.age);
      openemrApi
        .createPatient(
          openemr.accessToken,
          {
            fname,
            lname,
            DOB: `${birthYear}-01-01`,
            sex: input.sex,
            street: input.address,
            phone_home: input.phoneNumber,
            pubpid: mrn,
          },
          openemr.site
        )
        .then((res) => {
          if (res.uuid || res.pid) {
            setState((prev) => ({
              ...prev,
              patients: prev.patients.map((p) =>
                p.mrn === mrn
                  ? { ...p, openemrUuid: res.uuid || p.openemrUuid, openemrPid: res.pid ? String(res.pid) : p.openemrPid }
                  : p
              ),
            }));
          }
        })
        .catch((err) => {
          setOpenemr((prev) => ({ ...prev, lastError: `Patient sync warning: ${err.message}` }));
        });
    }

    return newPatient;
  };

  const updatePatient = (patient: Patient) => {
    setState((prev) => ({
      ...prev,
      patients: prev.patients.map((p) => (p.mrn === patient.mrn ? patient : p)),
    }));
  };

  const createOrUpdateVisit = (visitInput: Omit<VisitEntry, 'id' | 'createdAt'> & { id?: string }): VisitEntry => {
    const isAbnormal =
      visitInput.tempF >= 100.4 ||
      visitInput.spo2 < 94 ||
      visitInput.pr > 110 ||
      Number(visitInput.bp.split('/')[0] || 0) >= 145;

    const visit: VisitEntry = {
      ...visitInput,
      id: visitInput.id || `VIS-${100 + state.visits.length + 1}`,
      createdAt: new Date().toISOString(),
    };

    setState((prev) => {
      const exists = prev.visits.some((v) => v.id === visit.id);
      const nextAlerts = [...prev.alerts];
      if (isAbnormal) {
        const pt = prev.patients.find((p) => p.mrn === visit.patientMrn);
        nextAlerts.unshift({
          id: `ALT-${Date.now()}`,
          type: 'Alert',
          title: `Abnormal Vitals Alert (${pt?.name || visit.patientMrn})`,
          message: `Temp ${visit.tempF}°F, SpO2 ${visit.spo2}%, PR ${visit.pr}, BP ${visit.bp} — route to Priority/Urgent Triage.`,
          roleColor: 'NURSE',
          pageLink: 'Patient_Triage_page',
          timestamp: new Date().toISOString(),
          acknowledged: false,
        });
      }
      return {
        ...prev,
        visits: exists ? prev.visits.map((v) => (v.id === visit.id ? visit : v)) : [visit, ...prev.visits],
        alerts: nextAlerts,
      };
    });
    setSelectedVisitId(visit.id);

    // Write-through Encounter + Vitals to OpenEMR REST API if patient has openemrUuid
    const pt = state.patients.find((p) => p.mrn === visit.patientMrn);
    if (openemr.connected && openemr.accessToken && pt?.openemrUuid) {
      const [bps = '120', bpd = '80'] = visit.bp.split('/');
      openemrApi
        .createEncounter(
          openemr.accessToken,
          pt.openemrUuid,
          {
            date: new Date().toISOString().slice(0, 10),
            reason: visit.complaints,
          },
          openemr.site
        )
        .then((encRes) => {
          if (!encRes.uuid) return;
          setState((prev) => ({
            ...prev,
            visits: prev.visits.map((v) =>
              v.id === visit.id ? { ...v, openemrEncounterUuid: encRes.uuid } : v
            ),
          }));
          return openemrApi.createVital(
            openemr.accessToken,
            pt.openemrUuid!,
            encRes.uuid,
            {
              bps,
              bpd,
              temperature: String(visit.tempF),
              temp_method: 'Oral',
              pulse: String(visit.pr),
              oxygen_saturation: String(visit.spo2),
              weight: String(visit.weightKg),
              height: String(visit.heightCm),
            },
            openemr.site
          );
        })
        .catch((err) => {
          setOpenemr((prev) => ({ ...prev, lastError: `Encounter/Vitals sync warning: ${err.message}` }));
        });
    }

    return visit;
  };

  const updateVisitStage = (
    visitId: string,
    stage: VisitStage,
    triagePriority?: VisitEntry['triagePriority'],
    triageCriteria?: string
  ) => {
    setState((prev) => ({
      ...prev,
      visits: prev.visits.map((v) =>
        v.id === visitId
          ? {
              ...v,
              stage,
              triagePriority: triagePriority ?? v.triagePriority,
              triageCriteria: triageCriteria ?? v.triageCriteria,
            }
          : v
      ),
    }));
  };

  const savePrescription = (rxInput: Omit<EPrescription, 'id' | 'createdAt'> & { id?: string }): EPrescription => {
    const rx: EPrescription = {
      ...rxInput,
      id: rxInput.id || `RX-2026-${String(state.prescriptions.length + 1).padStart(3, '0')}`,
      createdAt: new Date().toISOString(),
    };

    setState((prev) => {
      const exists = prev.prescriptions.some((p) => p.id === rx.id);
      const nextStage: VisitStage = rx.surgicalIntervention
        ? 'Surgical_Intervention'
        : rx.labTestsRequested.length > 0
          ? 'Lab_Requested'
          : 'Pharmacy_Billing';

      const newLabReports: LabReport[] = [];
      rx.labTestsRequested.forEach((testName, idx) => {
        const alreadyExists = prev.labReports.some(
          (r) => r.prescriptionId === rx.id && r.testName === testName
        );
        if (!alreadyExists) {
          const cat = prev.labCatalog.find((c) => c.name === testName);
          const doc = prev.staff.find((s) => s.id === rx.doctorId);
          newLabReports.push({
            id: `LABR-${Date.now()}-${idx}`,
            prescriptionId: rx.id,
            visitId: rx.visitId,
            patientMrn: rx.patientMrn,
            barcode: String(Math.floor(100000000000 + Math.random() * 899999999999)),
            referredByDoctor: doc?.name || rx.referredBy,
            sampleCollectedTime: '',
            reportedTime: '',
            printedTime: '',
            instrumentName: 'Automated Analyzer',
            labName: `${prev.clinic.establishmentName} Lab`,
            labAddress: prev.clinic.address,
            labPhone: prev.clinic.contactNumber,
            testMode: rx.labTestMode,
            testName,
            results: (cat?.parameters || [{ name: testName, unit: '-', refRange: '-' }]).map((p) => ({
              parameter: p.name,
              value: '',
              flag: 'Normal',
              refRange: p.refRange,
              unit: p.unit,
            })),
            interpretations: '',
            mltName: prev.staff.find((s) => s.role === 'LAB_TECH')?.name || 'Lab Technician',
            doctorName: doc?.name || 'Doctor',
            status: 'Requested',
          });
        }
      });

      return {
        ...prev,
        prescriptions: exists
          ? prev.prescriptions.map((p) => (p.id === rx.id ? rx : p))
          : [rx, ...prev.prescriptions],
        visits: prev.visits.map((v) => (v.id === rx.visitId ? { ...v, stage: nextStage } : v)),
        labReports: [...newLabReports, ...prev.labReports],
      };
    });
    setSelectedPrescriptionId(rx.id);
    return rx;
  };

  const deletePrescription = (id: string) => {
    setState((prev) => ({
      ...prev,
      prescriptions: prev.prescriptions.filter((p) => p.id !== id),
    }));
  };

  const upsertInventoryItem = (item: InventoryItem) => {
    setState((prev) => {
      const exists = prev.inventory.some((i) => i.id === item.id);
      const nextInv = exists ? prev.inventory.map((i) => (i.id === item.id ? item : i)) : [item, ...prev.inventory];
      const nextAlerts = [...prev.alerts];
      if (item.stockQuantity <= item.reorderLevel) {
        nextAlerts.unshift({
          id: `ALT-INV-${Date.now()}`,
          type: 'Warning',
          title: `Intent Alert: Low Stock (${item.brandName || item.genericName})`,
          message: `Batch ${item.batchNo} has ${item.stockQuantity} ${item.units} (threshold: ${item.reorderLevel}).`,
          roleColor: 'PHARMACIST',
          pageLink: 'Inventory_Page',
          timestamp: new Date().toISOString(),
          acknowledged: false,
        });
      }
      return { ...prev, inventory: nextInv, alerts: nextAlerts };
    });
  };

  const deleteInventoryItem = (id: string) => {
    setState((prev) => ({
      ...prev,
      inventory: prev.inventory.filter((i) => i.id !== id),
    }));
  };

  const importInventoryRows = (items: InventoryItem[]) => {
    setState((prev) => ({
      ...prev,
      inventory: [...items, ...prev.inventory],
    }));
  };

  const upsertLabCatalogItem = (item: LabTestCatalogItem) => {
    setState((prev) => {
      const exists = prev.labCatalog.some((t) => t.id === item.id);
      return {
        ...prev,
        labCatalog: exists
          ? prev.labCatalog.map((t) => (t.id === item.id ? item : t))
          : [...prev.labCatalog, item],
      };
    });
  };

  const deleteLabCatalogItem = (id: string) => {
    setState((prev) => ({
      ...prev,
      labCatalog: prev.labCatalog.filter((t) => t.id !== id),
    }));
  };

  const saveLabReport = (report: LabReport) => {
    setState((prev) => ({
      ...prev,
      labReports: prev.labReports.map((r) => (r.id === report.id ? report : r)),
    }));
    setSelectedLabReportId(report.id);
  };

  const finalizeBill = (
    billType: 'E-Prescription' | 'Proprietary',
    items: BillLineItem[],
    previousBalance: number,
    paymentMode: 'Cash' | 'UPI',
    prescriptionId?: string,
    patientMrn?: string,
    patientName?: string
  ): BillRecord => {
    const itemsSum = items.reduce((acc, it) => acc + it.amount, 0);
    const bill: BillRecord = {
      saleId: `SALE-${Date.now().toString().slice(-6)}`,
      billType,
      prescriptionId,
      patientMrn,
      patientName,
      items,
      previousBalance,
      totalAmount: Number((itemsSum + previousBalance).toFixed(2)),
      paymentMode,
      createdAt: new Date().toISOString(),
    };

    setState((prev) => {
      const newAlerts: AlertDialogue[] = [];
      const updatedInventory = prev.inventory.map((inv) => {
        const billed = items.filter((b) => b.inventoryId === inv.id);
        if (billed.length === 0) return inv;
        const deduct = billed.reduce((sum, b) => sum + b.billableCount, 0);
        const nextStock = Math.max(0, inv.stockQuantity - deduct);
        if (nextStock <= inv.reorderLevel) {
          newAlerts.push({
            id: `ALT-STK-${inv.id}-${Date.now()}`,
            type: 'Warning',
            title: `Intent Alert: Low Stock (${inv.brandName})`,
            message: `Stock dropped to ${nextStock} ${inv.units} after Sale ${bill.saleId}.`,
            roleColor: 'PHARMACIST',
            pageLink: 'Inventory_Page',
            timestamp: new Date().toISOString(),
            acknowledged: false,
          });
        }
        return { ...inv, stockQuantity: nextStock };
      });

      return {
        ...prev,
        bills: [bill, ...prev.bills],
        inventory: updatedInventory,
        alerts: [...newAlerts, ...prev.alerts],
        visits: prescriptionId
          ? prev.visits.map((v) => {
              const rx = prev.prescriptions.find((p) => p.id === prescriptionId);
              return rx && v.id === rx.visitId ? { ...v, stage: 'Completed' } : v;
            })
          : prev.visits,
      };
    });
    return bill;
  };

  const acknowledgeAlert = (id: string) => {
    setState((prev) => ({
      ...prev,
      alerts: prev.alerts.map((a) => (a.id === id ? { ...a, acknowledged: true } : a)),
    }));
  };

  const addAlert = (alert: Omit<AlertDialogue, 'id' | 'timestamp' | 'acknowledged'>) => {
    setState((prev) => ({
      ...prev,
      alerts: [
        {
          ...alert,
          id: `ALT-${Date.now()}`,
          timestamp: new Date().toISOString(),
          acknowledged: false,
        },
        ...prev.alerts,
      ],
    }));
  };

  const resetDemoData = () => {
    localStorage.removeItem(STORAGE_KEY);
    setState(loadInitialState());
  };

  return (
    <EopdContext.Provider
      value={{
        ...state,
        openemr,
        syncing,
        selectedPatientMrn,
        selectedVisitId,
        selectedPrescriptionId,
        selectedLabReportId,
        globalSearch,
        setGlobalSearch,
        setSelectedPatientMrn,
        setSelectedVisitId,
        setSelectedPrescriptionId,
        setSelectedLabReportId,
        navigate,
        switchRole,
        registerOAuthClient,
        connectOpenEmr,
        disconnectOpenEmr,
        syncFromOpenEmr,
        saveClinic,
        approveClinic,
        upsertStaff,
        verifyAndCreateCredentials,
        signStaffConsent,
        registerPatient,
        updatePatient,
        createOrUpdateVisit,
        updateVisitStage,
        savePrescription,
        deletePrescription,
        upsertInventoryItem,
        deleteInventoryItem,
        importInventoryRows,
        upsertLabCatalogItem,
        deleteLabCatalogItem,
        saveLabReport,
        finalizeBill,
        acknowledgeAlert,
        addAlert,
        resetDemoData,
      }}
    >
      {children}
    </EopdContext.Provider>
  );
};

export function useEopd(): EopdContextValue {
  const ctx = useContext(EopdContext);
  if (!ctx) throw new Error('useEopd must be used inside EopdProvider');
  return ctx;
}
