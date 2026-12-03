import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  OpenEmrConnectionState,
  discoverOpenEmrConfig,
  openemrApi,
  refreshAccessToken,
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
import { PAGE_ROUTES, ROLE_META, resolvePageFromPath } from '../data/rbac';
import { JwtMeta, eopdDb } from '../api/eopdDbClient';
import {
  DEFAULT_DISEASE_HISTORY_TEMPLATE,
  INITIAL_CLINIC,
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

const AUTH_STORAGE_KEY = 'eopd_openemr_auth_v1';

export interface SessionUser {
  role: Role;
  name: string;
  username: string;
  openemrSub?: string;
}

const DEFAULT_OPENEMR_STATE: OpenEmrConnectionState = {
  connected: false,
  baseUrl: import.meta.env.VITE_OPENEMR_TARGET || 'http://localhost:8300',
  site: 'default',
  clientId: import.meta.env.VITE_OPENEMR_CLIENT_ID || '',
  clientSecret: '',
  username: 'admin',
  accessToken: '',
  refreshToken: '',
  expiresAt: 0,
  lastSyncAt: '',
  lastError: '',
  supportedScopes: [],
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
  const pathPage =
    typeof window !== 'undefined' && window.location.pathname && window.location.pathname !== '/'
      ? resolvePageFromPath(window.location.pathname)
      : 'Signup_Login';

  return {
    currentRole: 'ADMIN',
    currentPage: pathPage,
    clinic: INITIAL_CLINIC,
    staff: [],
    patients: [],
    visits: [],
    inventory: [],
    labCatalog: [],
    prescriptions: [],
    labReports: [],
    bills: [],
    alerts: [],
  };
}

interface EopdContextValue extends PersistedState {
  loggedInUser: SessionUser | null;
  jwtMeta: JwtMeta | null;
  authChecking: boolean;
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
  loginWithJwt: (username: string, password: string) => Promise<void>;
  loginUser: (user: SessionUser, targetPage?: PageId) => void;
  logoutUser: () => void;
  switchRole: (role: Role, redirect?: boolean) => void;
  checkOpenEmrServer: (site?: string) => Promise<{ reachable: boolean; scopesCount: number }>;
  registerOAuthClient: (site?: string) => Promise<{ clientId: string; clientSecret: string }>;
  connectOpenEmr: (params: {
    username: string;
    password: string;
    clientId?: string;
    clientSecret?: string;
    site?: string;
  }) => Promise<void>;
  disconnectOpenEmr: () => void;
  syncFromOpenEmr: (tokenOverride?: string, siteOverride?: string) => Promise<{
    patientsSynced: number;
    encountersSynced: number;
    drugsSynced: number;
  }>;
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
  const [loggedInUser, setLoggedInUser] = useState<SessionUser | null>(null);
  const [jwtMeta, setJwtMeta] = useState<JwtMeta | null>(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [state, setState] = useState<PersistedState>(() => loadInitialState());
  const [openemr, setOpenemr] = useState<OpenEmrConnectionState>(loadOpenEmrAuth);
  const [syncing, setSyncing] = useState(false);

  const [selectedPatientMrn, setSelectedPatientMrn] = useState<string>(state.patients[0]?.mrn ?? '');
  const [selectedVisitId, setSelectedVisitId] = useState<string>(state.visits[0]?.id ?? '');
  const [selectedPrescriptionId, setSelectedPrescriptionId] = useState<string>(state.prescriptions[0]?.id ?? '');
  const [selectedLabReportId, setSelectedLabReportId] = useState<string>(state.labReports[0]?.id ?? '');
  const [globalSearch, setGlobalSearch] = useState('');

  const reloadFromDb = async () => {
    try {
      const data = await eopdDb.bootstrap();
      setState((prev) => ({
        ...prev,
        clinic: data.clinic || prev.clinic,
        staff: data.staff,
        patients: data.patients,
        visits: data.visits,
        inventory: data.inventory,
        labCatalog: data.labCatalog,
        prescriptions: data.prescriptions,
        labReports: data.labReports,
        bills: data.bills,
        alerts: data.alerts,
      }));
      setSelectedPatientMrn((cur) => cur || data.patients[0]?.mrn || '');
      setSelectedVisitId((cur) => cur || data.visits[0]?.id || '');
      setSelectedPrescriptionId((cur) => cur || data.prescriptions[0]?.id || '');
      setSelectedLabReportId((cur) => cur || data.labReports[0]?.id || '');
    } catch {
      // Backend unreachable; keep current state
    }
  };

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const me = await eopdDb.auth.me();
        if (!active) return;
        setLoggedInUser(me.user);
        setJwtMeta(me.jwt);
        setState((prev) => ({
          ...prev,
          currentRole: me.user.role,
          currentPage: prev.currentPage === 'Signup_Login' ? ROLE_META[me.user.role].defaultPage : prev.currentPage,
        }));
        await reloadFromDb();
      } catch {
        if (!active) return;
        setLoggedInUser(null);
        setJwtMeta(null);
      } finally {
        if (active) setAuthChecking(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(openemr));
    } catch {
      // ignore
    }
  }, [openemr]);

  useEffect(() => {
    const onPopState = () => {
      const nextPage = resolvePageFromPath(window.location.pathname);
      setState((prev) => ({ ...prev, currentPage: nextPage }));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = (page: PageId) => {
    const targetPath = PAGE_ROUTES[page];
    if (typeof window !== 'undefined' && window.location.pathname !== targetPath) {
      window.history.pushState(null, '', targetPath);
    }
    setState((prev) => ({ ...prev, currentPage: page }));
  };

  const loginWithJwt = async (username: string, password: string) => {
    const res = await eopdDb.auth.login(username, password);
    setLoggedInUser(res.user);
    setJwtMeta(res.jwt);
    const nextPage = ROLE_META[res.user.role].defaultPage;
    const targetPath = PAGE_ROUTES[nextPage];
    if (typeof window !== 'undefined' && window.location.pathname !== targetPath) {
      window.history.pushState(null, '', targetPath);
    }
    setState((prev) => ({
      ...prev,
      currentRole: res.user.role,
      currentPage: nextPage,
    }));
    await reloadFromDb();
  };

  const loginUser = (user: SessionUser, targetPage?: PageId) => {
    const nextPage = targetPage || ROLE_META[user.role].defaultPage;
    setLoggedInUser(user);
    const targetPath = PAGE_ROUTES[nextPage];
    if (typeof window !== 'undefined' && window.location.pathname !== targetPath) {
      window.history.pushState(null, '', targetPath);
    }
    setState((prev) => ({
      ...prev,
      currentRole: user.role,
      currentPage: nextPage,
    }));
  };

  const logoutUser = () => {
    void eopdDb.auth.logout().catch(() => {});
    setLoggedInUser(null);
    setJwtMeta(null);
    const targetPath = PAGE_ROUTES.Signup_Login;
    if (typeof window !== 'undefined' && window.location.pathname !== targetPath) {
      window.history.pushState(null, '', targetPath);
    }
    setState(() => loadInitialState());
  };

  const switchRole = (role: Role, redirect = true) => {
    loginUser(
      {
        role,
        name: ROLE_META[role].label,
        username: role.toLowerCase(),
      },
      redirect ? ROLE_META[role].defaultPage : state.currentPage
    );
  };

  const getValidToken = async (): Promise<string | null> => {
    if (!openemr.connected || !openemr.accessToken) return null;
    if (openemr.expiresAt > Date.now() + 60_000) return openemr.accessToken;
    if (openemr.refreshToken && openemr.clientId) {
      try {
        const refreshed = await refreshAccessToken({
          site: openemr.site || 'default',
          clientId: openemr.clientId,
          clientSecret: openemr.clientSecret,
          refreshToken: openemr.refreshToken,
        });
        const nextExpires = Date.now() + (refreshed.expires_in || 3600) * 1000;
        setOpenemr((prev) => ({
          ...prev,
          accessToken: refreshed.access_token,
          refreshToken: refreshed.refresh_token || prev.refreshToken,
          expiresAt: nextExpires,
          lastError: '',
        }));
        return refreshed.access_token;
      } catch (err) {
        setOpenemr((prev) => ({
          ...prev,
          connected: false,
          lastError: `Session expired: ${err instanceof Error ? err.message : String(err)}`,
        }));
        return null;
      }
    }
    return openemr.accessToken;
  };

  const checkOpenEmrServer = async (site = openemr.site || 'default') => {
    const disc = await discoverOpenEmrConfig(site);
    setOpenemr((prev) => ({
      ...prev,
      site,
      supportedScopes: disc.scopesSupported,
      lastError: '',
    }));
    return { reachable: disc.reachable, scopesCount: disc.scopesSupported.length };
  };

  const registerOAuthClient = async (site = openemr.site || 'default') => {
    const res = await registerOpenEmrClient(site);
    setOpenemr((prev) => ({
      ...prev,
      site,
      clientId: res.client_id,
      clientSecret: res.client_secret,
      supportedScopes: res.scopesSupported,
      lastError: '',
    }));
    return { clientId: res.client_id, clientSecret: res.client_secret };
  };

  const syncFromOpenEmr = async (tokenOverride?: string, siteOverride?: string) => {
    const token = tokenOverride || (await getValidToken());
    const site = siteOverride || openemr.site || 'default';
    if (!token) throw new Error('Not authenticated with OpenEMR.');

    setSyncing(true);
    try {
      const [remotePatients, remoteFacilities, remoteDrugs, remotePractitioners] = await Promise.all([
        openemrApi.getPatients(token, site).catch(() => []),
        openemrApi.getFacilities(token, site).catch(() => []),
        openemrApi.getDrugs(token, site).catch(() => []),
        openemrApi.getPractitioners(token, site).catch(() => []),
      ]);

      const patientList = Array.isArray(remotePatients) ? remotePatients : [];
      // Pull Encounters, Vitals, Medical Problems, Allergies & Prescriptions for synced patients (first 15)
      const encounterPairs = await Promise.all(
        patientList.slice(0, 15).map(async (rp) => {
          if (!rp.uuid) {
            return {
              patient: rp,
              encounters: [] as { enc: { uuid?: string; date?: string; reason?: string }; vital?: Record<string, unknown> }[],
              problems: [] as { title?: string }[],
              allergies: [] as { title?: string }[],
              prescriptions: [] as { id?: number; uuid?: string; drug?: string; dosage?: string; quantity?: string; note?: string; diagnosis?: string; date_added?: string }[],
            };
          }
          const [encs, problems, allergies, rxs] = await Promise.all([
            openemrApi.getEncounters(token, rp.uuid, site).catch(() => []),
            openemrApi.getMedicalProblems(token, rp.uuid, site).catch(() => []),
            openemrApi.getAllergies(token, rp.uuid, site).catch(() => []),
            openemrApi.getPrescriptions(token, rp.uuid, site).catch(() => []),
          ]);
          const encList = Array.isArray(encs) ? encs : [];
          const withVitals = await Promise.all(
            encList.slice(0, 5).map(async (enc) => {
              if (!enc.uuid) return { enc };
              const vitals = await openemrApi.getVitals(token, rp.uuid!, enc.uuid, site).catch(() => []);
              const latest = Array.isArray(vitals) && vitals.length > 0 ? vitals[vitals.length - 1] : undefined;
              return { enc, vital: latest as Record<string, unknown> | undefined };
            })
          );
          return {
            patient: rp,
            encounters: withVitals,
            problems: Array.isArray(problems) ? problems : [],
            allergies: Array.isArray(allergies) ? allergies : [],
            prescriptions: Array.isArray(rxs) ? rxs : [],
          };
        })
      );

      let encountersSynced = 0;

      setState((prev) => {
        const mergedPatients = [...prev.patients];
        patientList.forEach((rp) => {
          const mrn = rp.pubpid || (rp.pid ? `OEMR-${rp.pid}` : rp.uuid || '');
          const fullName = [rp.fname, rp.lname].filter(Boolean).join(' ').trim() || 'OpenEMR Patient';
          const birthYear = rp.DOB ? Number(rp.DOB.slice(0, 4)) : 1995;
          const age = Math.max(0, new Date().getFullYear() - (Number.isNaN(birthYear) ? 1995 : birthYear));
          const existingIdx = mergedPatients.findIndex(
            (p) => (rp.uuid && p.openemrUuid === rp.uuid) || (mrn && p.mrn === mrn)
          );
          const pair = encounterPairs.find((ep) => ep.patient.uuid && ep.patient.uuid === rp.uuid);
          const syncedAllergies = (pair?.allergies || [])
            .map((a) => a.title)
            .filter(Boolean)
            .join(', ');
          const syncedHistory = DEFAULT_DISEASE_HISTORY_TEMPLATE.map((d) => {
            const match = (pair?.problems || []).find((pr) =>
              (pr.title || '').toLowerCase().includes(d.disease.toLowerCase())
            );
            return match ? { ...d, active: true, medications: match.title || d.medications } : { ...d };
          });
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
            allergies: syncedAllergies,
            diseaseHistory: syncedHistory,
            createdAt: new Date().toISOString(),
            openemrUuid: rp.uuid,
            openemrPid: rp.pid ? String(rp.pid) : undefined,
          };
          if (existingIdx >= 0) {
            mergedPatients[existingIdx] = {
              ...mergedPatients[existingIdx],
              ...mapped,
              allergies: syncedAllergies || mergedPatients[existingIdx].allergies,
              diseaseHistory:
                (pair?.problems || []).length > 0 ? syncedHistory : mergedPatients[existingIdx].diseaseHistory,
            };
          } else {
            mergedPatients.unshift(mapped);
          }
        });

        const mergedVisits = [...prev.visits];
        encounterPairs.forEach(({ patient, encounters }) => {
          const localPt = mergedPatients.find(
            (p) => (patient.uuid && p.openemrUuid === patient.uuid) || (patient.pubpid && p.mrn === patient.pubpid)
          );
          if (!localPt) return;
          encounters.forEach(({ enc, vital }) => {
            if (!enc.uuid) return;
            encountersSynced += 1;
            const exists = mergedVisits.some((v) => v.openemrEncounterUuid === enc.uuid);
            if (!exists) {
              const tempF = Number(vital?.temperature) || 98.6;
              const spo2 = Number(vital?.oxygen_saturation) || 98;
              const pr = Number(vital?.pulse) || 76;
              const bps = vital?.bps ? String(vital.bps) : '120';
              const bpd = vital?.bpd ? String(vital.bpd) : '80';
              mergedVisits.unshift({
                id: `VIS-OEMR-${enc.uuid.slice(0, 6)}`,
                patientMrn: localPt.mrn,
                tempF,
                spo2,
                pr,
                bp: `${bps}/${bpd}`,
                weightKg: Number(vital?.weight) || localPt.weightKg,
                heightCm: Number(vital?.height) || localPt.heightCm,
                complaints: enc.reason || 'OpenEMR Encounter',
                triagePriority: tempF >= 100.4 || spo2 < 94 ? 'Urgent' : 'Normal',
                triageCriteria: 'Synced from OpenEMR',
                stage: vital ? 'Vitals_Recorded' : 'Registered',
                assignedDoctorId: prev.staff.find((s) => s.role === 'DOCTOR')?.id || '',
                createdAt: enc.date || new Date().toISOString(),
                openemrEncounterUuid: enc.uuid,
              });
            }
          });
        });

        const mergedStaff = [...prev.staff];
        (Array.isArray(remotePractitioners) ? remotePractitioners : []).forEach((doc, idx) => {
          const name = [doc.fname, doc.lname].filter(Boolean).join(' ').trim();
          if (!name) return;
          const id = doc.uuid ? `DOC-${doc.uuid.slice(0, 6)}` : `DOC-OEMR-${idx + 1}`;
          if (!mergedStaff.some((s) => s.id === id || s.name === name)) {
            mergedStaff.push({
              id,
              role: 'DOCTOR',
              name,
              age: 35,
              sex: 'Other',
              degree: doc.specialty || 'Medical Practitioner',
              degreeCertificateName: 'OpenEMR Verified',
              phoneNumber: doc.phonew1 || '-',
              registrationNumber: doc.npi || '-',
              clinicTimings: 'OPD Timings',
              ePrescriptionService: true,
              verified: true,
              credentialsCreated: true,
              credentialsShared: true,
              loginUsername: openemr.username,
              consentSigned: true,
            });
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

        const mergedPrescriptions = [...prev.prescriptions];
        encounterPairs.forEach(({ patient, prescriptions: remoteRxs }) => {
          const localPt = mergedPatients.find(
            (p) => (patient.uuid && p.openemrUuid === patient.uuid) || (patient.pubpid && p.mrn === patient.pubpid)
          );
          if (!localPt) return;
          remoteRxs.forEach((rrx) => {
            if (!rrx.uuid || !rrx.drug) return;
            if (!mergedPrescriptions.some((p) => p.openemrUuid === rrx.uuid)) {
              const ptVisit = mergedVisits.find((v) => v.patientMrn === localPt.mrn);
              mergedPrescriptions.unshift({
                id: `RX-OEMR-${rrx.uuid.slice(0, 6)}`,
                visitId: ptVisit?.id || '',
                patientMrn: localPt.mrn,
                doctorId: mergedStaff.find((s) => s.role === 'DOCTOR')?.id || '',
                referredBy: 'OpenEMR Provider',
                complaints: ptVisit?.complaints || '',
                clinicalFindings: '',
                diagnosis: rrx.diagnosis || 'Synced from OpenEMR',
                notes: rrx.note || '',
                proceduresConducted: 'None',
                surgicalIntervention: false,
                items: [
                  {
                    inventoryId: '',
                    formType: 'Tablet',
                    drugName: rrx.drug,
                    strength: '',
                    durationDays: 5,
                    dietPreference: 'After food',
                    dosage: { morning: rrx.dosage || '1', afternoon: '0', evening: '0', night: '0' },
                    specialOrders: rrx.note || '',
                    totalUnits: Number(rrx.quantity) || 1,
                  },
                ],
                labTestsRequested: [],
                labTestMode: 'Grouped',
                advice: rrx.note || '',
                followUpDate: '',
                createdAt: rrx.date_added || new Date().toISOString(),
                openemrUuid: rrx.uuid,
              });
            }
          });
        });

        const primaryFac = Array.isArray(remoteFacilities) ? remoteFacilities[0] : undefined;
        return {
          ...prev,
          patients: mergedPatients,
          visits: mergedVisits,
          prescriptions: mergedPrescriptions,
          staff: mergedStaff,
          inventory: mergedInv,
          clinic: primaryFac?.name
            ? {
                ...prev.clinic,
                establishmentName: primaryFac.name,
                address: [primaryFac.street, primaryFac.city].filter(Boolean).join(', ') || prev.clinic.address,
                contactNumber: primaryFac.phone || prev.clinic.contactNumber,
                gstin: primaryFac.federal_ein || prev.clinic.gstin,
                approvalStatus: 'Approved',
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
        patientsSynced: patientList.length,
        encountersSynced,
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
    let supportedScopes = openemr.supportedScopes || [];

    if (!clientId) {
      const reg = await registerOAuthClient(site);
      clientId = reg.clientId;
      clientSecret = reg.clientSecret;
    }

    if (supportedScopes.length === 0) {
      try {
        const disc = await discoverOpenEmrConfig(site);
        supportedScopes = disc.scopesSupported;
      } catch {
        // fallback
      }
    }

    const tokenRes = await requestPasswordToken({
      site,
      clientId,
      clientSecret,
      username: params.username,
      password: params.password,
      scopesSupported: supportedScopes,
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
      supportedScopes,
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
    void eopdDb
      .saveClinic(clinic)
      .then((res) => {
        if (res.clinic) setState((prev) => ({ ...prev, clinic: res.clinic }));
      })
      .catch(() => {});
    void (async () => {
      const token = await getValidToken();
      if (!token) return;
      try {
        await openemrApi.createFacility(
          token,
          {
            name: clinic.establishmentName,
            phone: clinic.contactNumber,
            street: clinic.address,
            federal_ein: clinic.gstin,
          },
          openemr.site
        );
      } catch (err) {
        setOpenemr((prev) => ({
          ...prev,
          lastError: `Facility sync warning: ${err instanceof Error ? err.message : String(err)}`,
        }));
      }
    })();
  };

  const approveClinic = () => {
    const nextClinic: ClinicRegistration = { ...state.clinic, approvalStatus: 'Approved' };
    setState((prev) => ({
      ...prev,
      clinic: nextClinic,
    }));
    void eopdDb
      .saveClinic(nextClinic)
      .then((res) => {
        if (res.clinic) setState((prev) => ({ ...prev, clinic: res.clinic }));
      })
      .catch(() => {});
  };

  const upsertStaff = (member: StaffMember) => {
    setState((prev) => {
      const exists = prev.staff.some((s) => s.id === member.id);
      return {
        ...prev,
        staff: exists ? prev.staff.map((s) => (s.id === member.id ? member : s)) : [...prev.staff, member],
      };
    });
    if (!loggedInUser) {
      void eopdDb.publicRegisterStaff(member).catch(() => {});
      return;
    }
    void eopdDb
      .upsertStaff(member)
      .then((res) => setState((prev) => ({ ...prev, staff: res.staff })))
      .catch(() => {});
  };

  const verifyAndCreateCredentials = (staffId: string, username: string) => {
    const existing = state.staff.find((s) => s.id === staffId);
    if (!existing) return;
    const updated: StaffMember = {
      ...existing,
      verified: true,
      credentialsCreated: true,
      credentialsShared: true,
      loginUsername: username,
    };
    upsertStaff(updated);
  };

  const signStaffConsent = (staffId: string) => {
    const existing = state.staff.find((s) => s.id === staffId);
    if (!existing) return;
    const updated: StaffMember = {
      ...existing,
      consentSigned: true,
      consentSignedAt: new Date().toISOString(),
    };
    upsertStaff(updated);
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
    void eopdDb
      .upsertPatient(newPatient)
      .then((res) => setState((prev) => ({ ...prev, patients: res.patients })))
      .catch(() => {});

    void (async () => {
      const token = await getValidToken();
      if (!token) return;
      const parts = input.name.trim().split(/\s+/);
      const fname = parts[0] || input.name;
      const lname = parts.slice(1).join(' ') || 'Patient';
      const birthYear = Math.max(1900, new Date().getFullYear() - input.age);
      try {
        const res = await openemrApi.createPatient(
          token,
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
        );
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
        if (res.uuid) {
          const today = new Date().toISOString().slice(0, 10);
          for (const item of input.diseaseHistory.filter((d) => d.active)) {
            await openemrApi
              .createMedicalProblem(
                token,
                res.uuid,
                { title: item.medications ? `${item.disease} (${item.medications})` : item.disease, begdate: today },
                openemr.site
              )
              .catch(() => {});
          }
          if (input.allergies.trim()) {
            for (const allergyTitle of input.allergies.split(',').map((s) => s.trim()).filter(Boolean)) {
              await openemrApi
                .createAllergy(token, res.uuid, { title: allergyTitle, begdate: today }, openemr.site)
                .catch(() => {});
            }
          }
        }
      } catch (err) {
        setOpenemr((prev) => ({
          ...prev,
          lastError: `Patient sync warning: ${err instanceof Error ? err.message : String(err)}`,
        }));
      }
    })();

    return newPatient;
  };

  const updatePatient = (patient: Patient) => {
    setState((prev) => ({
      ...prev,
      patients: prev.patients.map((p) => (p.mrn === patient.mrn ? patient : p)),
    }));
    void eopdDb
      .upsertPatient(patient)
      .then((res) => setState((prev) => ({ ...prev, patients: res.patients })))
      .catch(() => {});
    if (patient.openemrUuid) {
      void (async () => {
        const token = await getValidToken();
        if (!token) return;
        const parts = patient.name.trim().split(/\s+/);
        try {
          await openemrApi.updatePatient(
            token,
            patient.openemrUuid!,
            {
              fname: parts[0] || patient.name,
              lname: parts.slice(1).join(' ') || 'Patient',
              sex: patient.sex,
              street: patient.address,
              phone_home: patient.phoneNumber,
            },
            openemr.site
          );
        } catch (err) {
          setOpenemr((prev) => ({
            ...prev,
            lastError: `Patient update warning: ${err instanceof Error ? err.message : String(err)}`,
          }));
        }
      })();
    }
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
    void eopdDb
      .upsertVisit(visit)
      .then((res) => setState((prev) => ({ ...prev, visits: res.visits })))
      .catch(() => {});
    if (isAbnormal) {
      const ptObj = state.patients.find((p) => p.mrn === visit.patientMrn);
      void eopdDb
        .addAlert({
          id: `ALT-${Date.now()}`,
          type: 'Alert',
          title: `Abnormal Vitals Alert (${ptObj?.name || visit.patientMrn})`,
          message: `Temp ${visit.tempF}°F, SpO2 ${visit.spo2}%, PR ${visit.pr}, BP ${visit.bp} — route to Priority/Urgent Triage.`,
          roleColor: 'NURSE',
          pageLink: 'Patient_Triage_page',
          timestamp: new Date().toISOString(),
          acknowledged: false,
        })
        .then((res) => setState((prev) => ({ ...prev, alerts: res.alerts })))
        .catch(() => {});
    }

    const pt = state.patients.find((p) => p.mrn === visit.patientMrn);
    if (pt?.openemrUuid) {
      void (async () => {
        const token = await getValidToken();
        if (!token) return;
        const [bps = '120', bpd = '80'] = visit.bp.split('/');
        try {
          const encRes = await openemrApi.createEncounter(
            token,
            pt.openemrUuid!,
            {
              date: new Date().toISOString().slice(0, 10),
              reason: visit.complaints,
            },
            openemr.site
          );
          if (!encRes.uuid) return;
          setState((prev) => ({
            ...prev,
            visits: prev.visits.map((v) =>
              v.id === visit.id ? { ...v, openemrEncounterUuid: encRes.uuid } : v
            ),
          }));
          await openemrApi.createVital(
            token,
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
        } catch (err) {
          setOpenemr((prev) => ({
            ...prev,
            lastError: `Encounter/Vitals sync warning: ${err instanceof Error ? err.message : String(err)}`,
          }));
        }
      })();
    }

    return visit;
  };

  const updateVisitStage = (
    visitId: string,
    stage: VisitStage,
    triagePriority?: VisitEntry['triagePriority'],
    triageCriteria?: string
  ) => {
    const existing = state.visits.find((v) => v.id === visitId);
    if (!existing) return;
    const updated: VisitEntry = {
      ...existing,
      stage,
      triagePriority: triagePriority ?? existing.triagePriority,
      triageCriteria: triageCriteria ?? existing.triageCriteria,
    };
    setState((prev) => ({
      ...prev,
      visits: prev.visits.map((v) => (v.id === visitId ? updated : v)),
    }));
    void eopdDb
      .upsertVisit(updated)
      .then((res) => setState((prev) => ({ ...prev, visits: res.visits })))
      .catch(() => {});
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

      const allergyAlerts: AlertDialogue[] = [];
      rx.items.forEach((item) => {
        if (item.specialOrders.toLowerCase().includes('allerg')) {
          allergyAlerts.push({
            id: `ALT-ALLERGY-${Date.now()}-${item.drugName}`,
            type: 'Warning',
            title: `Allergy / Special Order Note (${item.drugName})`,
            message: `${rx.id}: ${item.specialOrders}`,
            roleColor: 'DOCTOR',
            pageLink: 'E_Prescription_View',
            timestamp: new Date().toISOString(),
            acknowledged: false,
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
        alerts: [...allergyAlerts, ...prev.alerts],
      };
    });
    setSelectedPrescriptionId(rx.id);
    void (async () => {
      try {
        const rxRes = await eopdDb.upsertPrescription(rx);
        setState((prev) => ({ ...prev, prescriptions: rxRes.prescriptions }));
        const targetVisit = state.visits.find((v) => v.id === rx.visitId);
        if (targetVisit) {
          const nextStage: VisitStage = rx.surgicalIntervention
            ? 'Surgical_Intervention'
            : rx.labTestsRequested.length > 0
              ? 'Lab_Requested'
              : 'Pharmacy_Billing';
          const vRes = await eopdDb.upsertVisit({ ...targetVisit, stage: nextStage });
          setState((prev) => ({ ...prev, visits: vRes.visits }));
        }
        const doc = state.staff.find((s) => s.id === rx.doctorId);
        for (let idx = 0; idx < rx.labTestsRequested.length; idx++) {
          const testName = rx.labTestsRequested[idx];
          const alreadyExists = state.labReports.some((r) => r.prescriptionId === rx.id && r.testName === testName);
          if (!alreadyExists) {
            const cat = state.labCatalog.find((c) => c.name === testName);
            const rep: LabReport = {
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
              labName: `${state.clinic.establishmentName} Lab`,
              labAddress: state.clinic.address,
              labPhone: state.clinic.contactNumber,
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
              mltName: state.staff.find((s) => s.role === 'LAB_TECH')?.name || 'Lab Technician',
              doctorName: doc?.name || 'Doctor',
              status: 'Requested',
            };
            const lrRes = await eopdDb.upsertLabReport(rep);
            setState((prev) => ({ ...prev, labReports: lrRes.labReports }));
          }
        }
      } catch {
        // ignore
      }
    })();

    // Write-through to OpenEMR 8.5.0 POST /api/prescription (requires integer patient_id = pid)
    const rxPatient = state.patients.find((p) => p.mrn === rx.patientMrn);
    if (rxPatient?.openemrPid && /^\d+$/.test(rxPatient.openemrPid)) {
      void (async () => {
        const token = await getValidToken();
        if (!token) return;
        const pidNum = Number(rxPatient.openemrPid);
        for (const item of rx.items) {
          try {
            const res = await openemrApi.createPrescription(
              token,
              {
                patient_id: pidNum,
                drug: `${item.formType} ${item.drugName} ${item.strength}`.trim().toUpperCase(),
                dosage: `${item.dosage.morning}-${item.dosage.afternoon}-${item.dosage.evening}-${item.dosage.night} (${item.dietPreference})`,
                quantity: String(item.totalUnits),
                diagnosis: rx.diagnosis,
                note: item.specialOrders || rx.advice,
                start_date: new Date().toISOString().slice(0, 10),
                drug_dosage_instructions: `${item.durationDays} days · ${item.dietPreference}${item.specialOrders ? ` · ${item.specialOrders}` : ''}`,
              },
              openemr.site
            );
            if (res.uuid) {
              setState((prev) => ({
                ...prev,
                prescriptions: prev.prescriptions.map((p) =>
                  p.id === rx.id && !p.openemrUuid ? { ...p, openemrUuid: res.uuid } : p
                ),
              }));
            }
          } catch (err) {
            setOpenemr((prev) => ({
              ...prev,
              lastError: `Prescription sync warning: ${err instanceof Error ? err.message : String(err)}`,
            }));
          }
        }
      })();
    }

    return rx;
  };

  const deletePrescription = (id: string) => {
    const targetRx = state.prescriptions.find((p) => p.id === id);
    const targetPt = targetRx ? state.patients.find((p) => p.mrn === targetRx.patientMrn) : undefined;
    setState((prev) => ({
      ...prev,
      prescriptions: prev.prescriptions.filter((p) => p.id !== id),
    }));
    void eopdDb
      .deletePrescription(id)
      .then((res) => setState((prev) => ({ ...prev, prescriptions: res.prescriptions })))
      .catch(() => {});
    if (targetRx?.openemrUuid) {
      void (async () => {
        const token = await getValidToken();
        if (!token) return;
        await openemrApi.deletePrescription(token, targetRx.openemrUuid!, targetPt?.openemrUuid, openemr.site).catch(() => {});
      })();
    }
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
    void eopdDb
      .upsertInventory(item)
      .then((res) => setState((prev) => ({ ...prev, inventory: res.inventory })))
      .catch(() => {});
  };

  const deleteInventoryItem = (id: string) => {
    setState((prev) => ({
      ...prev,
      inventory: prev.inventory.filter((i) => i.id !== id),
    }));
    void eopdDb
      .deleteInventory(id)
      .then((res) => setState((prev) => ({ ...prev, inventory: res.inventory })))
      .catch(() => {});
  };

  const importInventoryRows = (items: InventoryItem[]) => {
    setState((prev) => {
      const lowAlerts: AlertDialogue[] = items
        .filter((i) => i.stockQuantity <= i.reorderLevel)
        .map((i) => ({
          id: `ALT-XLS-${i.id}-${Date.now()}`,
          type: 'Warning',
          title: `Intent Alert: Low Stock Imported (${i.brandName || i.genericName})`,
          message: `Batch ${i.batchNo} imported with ${i.stockQuantity} ${i.units} (threshold: ${i.reorderLevel}).`,
          roleColor: 'PHARMACIST',
          pageLink: 'Inventory_Page',
          timestamp: new Date().toISOString(),
          acknowledged: false,
        }));
      return {
        ...prev,
        inventory: [...items, ...prev.inventory],
        alerts: [...lowAlerts, ...prev.alerts],
      };
    });
    void eopdDb
      .bulkInventory(items)
      .then((res) => setState((prev) => ({ ...prev, inventory: res.inventory })))
      .catch(() => {});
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
    void eopdDb
      .upsertLabCatalog(item)
      .then((res) => setState((prev) => ({ ...prev, labCatalog: res.labCatalog })))
      .catch(() => {});
  };

  const deleteLabCatalogItem = (id: string) => {
    setState((prev) => ({
      ...prev,
      labCatalog: prev.labCatalog.filter((t) => t.id !== id),
    }));
    void eopdDb
      .deleteLabCatalog(id)
      .then((res) => setState((prev) => ({ ...prev, labCatalog: res.labCatalog })))
      .catch(() => {});
  };

  const saveLabReport = (report: LabReport) => {
    setState((prev) => ({
      ...prev,
      labReports: prev.labReports.map((r) => (r.id === report.id ? report : r)),
    }));
    setSelectedLabReportId(report.id);
    void eopdDb
      .upsertLabReport(report)
      .then((res) => setState((prev) => ({ ...prev, labReports: res.labReports })))
      .catch(() => {});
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
    void (async () => {
      try {
        const bRes = await eopdDb.saveBill(bill);
        setState((prev) => ({ ...prev, bills: bRes.bills }));
        const changedInv = state.inventory
          .filter((inv) => items.some((b) => b.inventoryId === inv.id))
          .map((inv) => {
            const deduct = items.filter((b) => b.inventoryId === inv.id).reduce((s, b) => s + b.billableCount, 0);
            return { ...inv, stockQuantity: Math.max(0, inv.stockQuantity - deduct) };
          });
        if (changedInv.length > 0) {
          const iRes = await eopdDb.bulkInventory(changedInv);
          setState((prev) => ({ ...prev, inventory: iRes.inventory }));
        }
        if (prescriptionId) {
          const rx = state.prescriptions.find((p) => p.id === prescriptionId);
          const v = rx ? state.visits.find((vis) => vis.id === rx.visitId) : undefined;
          if (v) {
            const vRes = await eopdDb.upsertVisit({ ...v, stage: 'Completed' });
            setState((prev) => ({ ...prev, visits: vRes.visits }));
          }
        }
      } catch {
        // ignore
      }
    })();
    return bill;
  };

  const acknowledgeAlert = (id: string) => {
    setState((prev) => ({
      ...prev,
      alerts: prev.alerts.map((a) => (a.id === id ? { ...a, acknowledged: true } : a)),
    }));
    void eopdDb
      .ackAlert(id)
      .then((res) => setState((prev) => ({ ...prev, alerts: res.alerts })))
      .catch(() => {});
  };

  const addAlert = (alert: Omit<AlertDialogue, 'id' | 'timestamp' | 'acknowledged'>) => {
    const newAlert: AlertDialogue = {
      ...alert,
      id: `ALT-${Date.now()}`,
      timestamp: new Date().toISOString(),
      acknowledged: false,
    };
    setState((prev) => ({
      ...prev,
      alerts: [newAlert, ...prev.alerts],
    }));
    void eopdDb
      .addAlert(newAlert)
      .then((res) => setState((prev) => ({ ...prev, alerts: res.alerts })))
      .catch(() => {});
  };

  const resetDemoData = () => {
    void reloadFromDb();
  };

  return (
    <EopdContext.Provider
      value={{
        ...state,
        loggedInUser,
        jwtMeta,
        authChecking,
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
        loginWithJwt,
        loginUser,
        logoutUser,
        switchRole,
        checkOpenEmrServer,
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
