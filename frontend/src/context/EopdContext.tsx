import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  AlertDialogue,
  BillLineItem,
  BillRecord,
  ClinicalNoteEntry,
  ClinicRegistration,
  DischargeSummary,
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
import { INITIAL_CLINIC } from '../data/seed';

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
  dischargeSummaries: DischargeSummary[];
  clinicalNotes: ClinicalNoteEntry[];
}

export interface SessionUser {
  role: Role;
  name: string;
  username: string;
  phoneNumber?: string;
  staffId?: string;
  userSub?: string;
  patientMrn?: string;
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
    dischargeSummaries: [],
    clinicalNotes: [],
  };
}

interface EopdContextValue extends PersistedState {
  loggedInUser: SessionUser | null;
  jwtMeta: JwtMeta | null;
  authChecking: boolean;
  apiError: string | null;
  clearApiError: () => void;
  selectedPatientMrn: string;
  selectedVisitId: string;
  selectedPrescriptionId: string;
  selectedLabReportId: string;
  previousPage: PageId | null;
  globalSearch: string;
  setGlobalSearch: (q: string) => void;
  setSelectedPatientMrn: (mrn: string) => void;
  setSelectedVisitId: (id: string) => void;
  setSelectedPrescriptionId: (id: string) => void;
  setSelectedLabReportId: (id: string) => void;
  navigate: (page: PageId) => void;
  loginWithJwt: (username: string, password: string) => Promise<void>;
  loginPatientWithJwt: (userId: string, password: string) => Promise<void>;
  loginUser: (user: SessionUser, targetPage?: PageId) => void;
  logoutUser: () => void;
  switchRole: (role: Role, redirect?: boolean) => void;
  saveClinic: (clinic: ClinicRegistration) => void;
  approveClinic: () => void;
  upsertStaff: (member: StaffMember) => void;
  deleteStaffMember: (id: string) => void;
  provisionStaff: (member: StaffMember, username: string, password: string) => Promise<void>;
  verifyAndCreateCredentials: (staffId: string, username: string, password?: string) => void;
  signStaffConsent: (staffId: string) => void;
  registerPatient: (patient: Omit<Patient, 'mrn' | 'createdAt'>) => Patient;
  updatePatient: (patient: Patient) => void;
  createOrUpdateVisit: (visit: Omit<VisitEntry, 'id' | 'createdAt'> & { id?: string }) => VisitEntry;
  updateVisitStage: (
    visitId: string,
    stage: VisitStage,
    triagePriority?: VisitEntry['triagePriority'],
    triageCriteria?: string,
    assignedDoctorId?: string,
    attended?: boolean
  ) => void;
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
    patientName?: string,
    declinedLabTests?: string[]
  ) => BillRecord;
  acknowledgeAlert: (id: string) => void;
  addAlert: (alert: Omit<AlertDialogue, 'id' | 'timestamp' | 'acknowledged'>) => void;
  saveDischargeSummary: (summary: Omit<DischargeSummary, 'id' | 'createdAt'> & { id?: string }) => DischargeSummary;
  deleteDischargeSummary: (id: string) => void;
  saveClinicalNote: (note: Omit<ClinicalNoteEntry, 'id' | 'createdAt'> & { id?: string }) => ClinicalNoteEntry;
  deleteClinicalNote: (id: string) => void;
  resetDemoData: () => void;
}

const EopdContext = createContext<EopdContextValue | null>(null);

export const EopdProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [loggedInUser, setLoggedInUser] = useState<SessionUser | null>(null);
  const [jwtMeta, setJwtMeta] = useState<JwtMeta | null>(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [state, setState] = useState<PersistedState>(() => loadInitialState());

  const [selectedPatientMrn, setSelectedPatientMrn] = useState<string>('');
  const [selectedVisitId, setSelectedVisitId] = useState<string>('');
  const [selectedPrescriptionId, setSelectedPrescriptionId] = useState<string>('');
  const [selectedLabReportId, setSelectedLabReportId] = useState<string>('');
  const [previousPage, setPreviousPage] = useState<PageId | null>(null);
  const [globalSearch, setGlobalSearch] = useState('');
  const [apiError, setApiError] = useState<string | null>(null);

  const clearApiError = () => setApiError(null);

  const handleDbError = (action: string, err: unknown) => {
    const msg = err instanceof Error && err.message ? err.message : 'Database request failed';
    setApiError(`${action}: ${msg}`);
    void reloadFromDb();
  };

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
        dischargeSummaries: data.dischargeSummaries || [],
        clinicalNotes: data.clinicalNotes || [],
      }));
      setSelectedPatientMrn((cur) => cur || data.patients[0]?.mrn || '');
      setSelectedVisitId((cur) => cur || data.visits[0]?.id || '');
    } catch {
      // Backend unreachable; keep current state
    }
  };

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const hasTabSession =
          typeof window !== 'undefined' && window.sessionStorage.getItem('eopd_tab_authed') === '1';
        if (!hasTabSession) {
          throw new Error('No active authenticated tab session');
        }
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
        const isPatientPath =
          typeof window !== 'undefined' && window.location.pathname.startsWith('/patient/');
        const loginPage: PageId = isPatientPath ? 'Patient_Login_Page' : 'Signup_Login';
        const loginRoute = PAGE_ROUTES[loginPage];
        if (
          typeof window !== 'undefined' &&
          window.location.pathname !== loginRoute &&
          window.location.pathname !== '/'
        ) {
          window.history.replaceState(null, '', loginRoute);
        }
        setState((prev) => ({
          ...prev,
          currentPage: loginPage,
        }));
      } finally {
        if (active) setAuthChecking(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!loggedInUser) return;
    const timer = setInterval(() => {
      void reloadFromDb();
    }, 15_000);
    return () => clearInterval(timer);
  }, [loggedInUser]);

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
    setState((prev) => {
      if (prev.currentPage !== page) {
        setPreviousPage(prev.currentPage);
      }
      return { ...prev, currentPage: page };
    });
  };

  const loginWithJwt = async (username: string, password: string) => {
    const res = await eopdDb.auth.login(username, password);
    if (typeof window !== 'undefined') {
      window.sessionStorage.setItem('eopd_tab_authed', '1');
    }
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

  const loginPatientWithJwt = async (userId: string, password: string) => {
    const res = await eopdDb.patientAuth.login(userId, password);
    if (typeof window !== 'undefined') {
      window.sessionStorage.setItem('eopd_tab_authed', '1');
    }
    setLoggedInUser(res.user);
    setJwtMeta(res.jwt);
    const nextPage: PageId = 'Patient_Portal_Page';
    const targetPath = PAGE_ROUTES[nextPage];
    if (typeof window !== 'undefined' && window.location.pathname !== targetPath) {
      window.history.pushState(null, '', targetPath);
    }
    setState((prev) => ({
      ...prev,
      currentRole: 'PATIENT',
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
    const wasPatient = loggedInUser?.role === 'PATIENT';
    if (typeof window !== 'undefined') {
      window.sessionStorage.removeItem('eopd_tab_authed');
    }
    void eopdDb.auth.logout().catch(() => {});
    setLoggedInUser(null);
    setJwtMeta(null);
    const nextLoginPage: PageId = wasPatient ? 'Patient_Login_Page' : 'Signup_Login';
    const targetPath = PAGE_ROUTES[nextLoginPage];
    if (typeof window !== 'undefined' && window.location.pathname !== targetPath) {
      window.history.pushState(null, '', targetPath);
    }
    setState(() => ({ ...loadInitialState(), currentPage: nextLoginPage }));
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

  const saveClinic = (clinic: ClinicRegistration) => {
    setState((prev) => ({ ...prev, clinic }));
    void eopdDb
      .saveClinic(clinic)
      .then((res) => {
        if (res.clinic) setState((prev) => ({ ...prev, clinic: res.clinic }));
      })
      .catch((err) => handleDbError('Save clinic failed', err));
  };

  const approveClinic = () => {
    const nextClinic: ClinicRegistration = { ...state.clinic, approvalStatus: 'Approved' };
    setState((prev) => ({ ...prev, clinic: nextClinic }));
    void eopdDb
      .saveClinic(nextClinic)
      .then((res) => {
        if (res.clinic) setState((prev) => ({ ...prev, clinic: res.clinic }));
      })
      .catch((err) => handleDbError('Approve clinic failed', err));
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
      void eopdDb.publicRegisterStaff(member).catch((err) => handleDbError('Staff registration failed', err));
      return;
    }
    void eopdDb
      .upsertStaff(member)
      .then((res) => setState((prev) => ({ ...prev, staff: res.staff })))
      .catch((err) => handleDbError('Save staff failed', err));
  };

  const provisionStaff = async (member: StaffMember, username: string, password: string) => {
    const res = await eopdDb.provisionStaff(member, username, password);
    setState((prev) => ({ ...prev, staff: res.staff }));
  };

  const deleteStaffMember = (id: string) => {
    setState((prev) => ({
      ...prev,
      staff: prev.staff.filter((s) => s.id !== id),
    }));
    void eopdDb
      .deleteStaff(id)
      .then((res) => setState((prev) => ({ ...prev, staff: res.staff })))
      .catch((err) => handleDbError('Delete user failed', err));
  };

  const verifyAndCreateCredentials = (staffId: string, username: string, password?: string) => {
    const existing = state.staff.find((s) => s.id === staffId);
    if (!existing) return;
    const updated: StaffMember = {
      ...existing,
      verified: true,
      credentialsCreated: true,
      credentialsShared: true,
      loginUsername: username,
    };
    if (password && password.length >= 4) {
      setState((prev) => ({
        ...prev,
        staff: prev.staff.map((s) => (s.id === staffId ? updated : s)),
      }));
      void eopdDb
        .provisionStaff(updated, username, password)
        .then((res) => setState((prev) => ({ ...prev, staff: res.staff })))
        .catch((err) => handleDbError('Provision staff login failed', err));
      return;
    }
    upsertStaff(updated);
  };

  const signStaffConsent = (staffId: string) => {
    const existing = state.staff.find((s) => s.id === staffId);
    if (!existing) return;
    upsertStaff({
      ...existing,
      consentSigned: true,
      consentSignedAt: new Date().toISOString(),
    });
  };

  const registerPatient = (input: Omit<Patient, 'mrn' | 'createdAt'>): Patient => {
    const nextNum = state.patients.length + 1;
    const mrn = `MRN-2026-${String(nextNum).padStart(4, '0')}`;
    const newPatient: Patient = {
      ...input,
      mrn,
      createdAt: new Date().toISOString(),
      createdByUsername: loggedInUser?.username || '',
      createdByName: loggedInUser?.name || '',
      createdByRole: loggedInUser?.role || state.currentRole,
      updatedByUsername: loggedInUser?.username || '',
      updatedByName: loggedInUser?.name || '',
      updatedByRole: loggedInUser?.role || state.currentRole,
    };
    setState((prev) => ({
      ...prev,
      patients: [newPatient, ...prev.patients],
    }));
    setSelectedPatientMrn(mrn);
    void eopdDb
      .upsertPatient(newPatient)
      .then((res) => setState((prev) => ({ ...prev, patients: res.patients })))
      .catch((err) => handleDbError('Register patient failed', err));
    return newPatient;
  };

  const updatePatient = (patient: Patient) => {
    const updatedPatient: Patient = {
      ...patient,
      createdByUsername: patient.createdByUsername || loggedInUser?.username || '',
      createdByName: patient.createdByName || loggedInUser?.name || '',
      createdByRole: patient.createdByRole || loggedInUser?.role || state.currentRole,
      updatedByUsername: loggedInUser?.username || '',
      updatedByName: loggedInUser?.name || '',
      updatedByRole: loggedInUser?.role || state.currentRole,
    };
    setState((prev) => ({
      ...prev,
      patients: prev.patients.map((p) => (p.mrn === updatedPatient.mrn ? updatedPatient : p)),
    }));
    void eopdDb
      .upsertPatient(updatedPatient)
      .then((res) => setState((prev) => ({ ...prev, patients: res.patients })))
      .catch((err) => handleDbError('Update patient failed', err));
  };

  const createOrUpdateVisit = (visitInput: Omit<VisitEntry, 'id' | 'createdAt'> & { id?: string }): VisitEntry => {
    const isAbnormal =
      visitInput.tempF >= 100.4 ||
      visitInput.spo2 < 94 ||
      visitInput.pr > 110 ||
      Number(visitInput.bp.split('/')[0] || 0) >= 145;

    const existing = visitInput.id ? state.visits.find((v) => v.id === visitInput.id) : undefined;
    const visit: VisitEntry = {
      ...visitInput,
      id: visitInput.id || `VIS-${100 + state.visits.length + 1}`,
      createdAt: existing?.createdAt || new Date().toISOString(),
      createdByUsername: existing?.createdByUsername || loggedInUser?.username || '',
      createdByName: existing?.createdByName || loggedInUser?.name || '',
      createdByRole: existing?.createdByRole || loggedInUser?.role || state.currentRole,
      updatedByUsername: loggedInUser?.username || '',
      updatedByName: loggedInUser?.name || '',
      updatedByRole: loggedInUser?.role || state.currentRole,
    };

    setState((prev) => {
      const exists = prev.visits.some((v) => v.id === visit.id);
      const nextAlerts = [...prev.alerts];
      if (isAbnormal || visit.triagePriority === 'Urgent') {
        const pt = prev.patients.find((p) => p.mrn === visit.patientMrn);
        const activeDocs = prev.staff
          .filter((s) => s.role === 'DOCTOR' && s.verified && s.consentSigned)
          .map((d) => d.name);
        nextAlerts.unshift({
          id: `ALT-${Date.now()}`,
          type: 'Alert',
          title: `Urgent Case Alert (${pt?.name || visit.patientMrn})`,
          message: `Temp ${visit.tempF}°F, SpO2 ${visit.spo2}%, PR ${visit.pr}, BP ${visit.bp} — Notified active Doctors${activeDocs.length ? `: ${activeDocs.join(', ')}` : ''}.`,
          roleColor: 'DOCTOR',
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
      .catch((err) => handleDbError('Save visit failed', err));
    if (isAbnormal || visit.triagePriority === 'Urgent') {
      const ptObj = state.patients.find((p) => p.mrn === visit.patientMrn);
      const activeDocs = state.staff
        .filter((s) => s.role === 'DOCTOR' && s.verified && s.consentSigned)
        .map((d) => d.name);
      void eopdDb
        .addAlert({
          id: `ALT-${Date.now()}`,
          type: 'Alert',
          title: `Urgent Case Alert (${ptObj?.name || visit.patientMrn})`,
          message: `Temp ${visit.tempF}°F, SpO2 ${visit.spo2}%, PR ${visit.pr}, BP ${visit.bp} — Notified active Doctors${activeDocs.length ? `: ${activeDocs.join(', ')}` : ''}.`,
          roleColor: 'DOCTOR',
          pageLink: 'Patient_Triage_page',
          timestamp: new Date().toISOString(),
          acknowledged: false,
        })
        .then((res) => setState((prev) => ({ ...prev, alerts: res.alerts })))
        .catch((err) => handleDbError('Create urgent alert failed', err));
    }
    return visit;
  };

  const updateVisitStage = (
    visitId: string,
    stage: VisitStage,
    triagePriority?: VisitEntry['triagePriority'],
    triageCriteria?: string,
    assignedDoctorId?: string,
    attended?: boolean
  ) => {
    const existing = state.visits.find((v) => v.id === visitId);
    if (!existing) return;
    const reassignedDoctor = Boolean(assignedDoctorId && assignedDoctorId !== existing.assignedDoctorId);
    const markAttended = !reassignedDoctor && (attended === true || stage === 'Doctor_Visit');
    const nowIso = new Date().toISOString();
    const docStaff = state.staff.find((s) => s.id === (assignedDoctorId ?? existing.assignedDoctorId));
    const updated: VisitEntry = {
      ...existing,
      stage,
      triagePriority: triagePriority ?? existing.triagePriority,
      triageCriteria: triageCriteria ?? existing.triageCriteria,
      assignedDoctorId: assignedDoctorId ?? existing.assignedDoctorId,
      attended: reassignedDoctor ? false : markAttended ? true : existing.attended,
      attendedAt: reassignedDoctor ? undefined : markAttended ? existing.attendedAt || nowIso : existing.attendedAt,
      attendedByDoctorId: reassignedDoctor
        ? undefined
        : markAttended
          ? existing.attendedByDoctorId || docStaff?.id || existing.assignedDoctorId
          : existing.attendedByDoctorId,
      attendedByDoctorName: reassignedDoctor
        ? undefined
        : markAttended
          ? existing.attendedByDoctorName || docStaff?.name || loggedInUser?.name || ''
          : existing.attendedByDoctorName,
      updatedByUsername: loggedInUser?.username || existing.updatedByUsername || '',
      updatedByName: loggedInUser?.name || existing.updatedByName || '',
      updatedByRole: loggedInUser?.role || existing.updatedByRole || state.currentRole,
    };
    const escalatedToUrgent = triagePriority === 'Urgent' && existing.triagePriority !== 'Urgent';
    setState((prev) => {
      const nextAlerts = [...prev.alerts];
      if (escalatedToUrgent) {
        const pt = prev.patients.find((p) => p.mrn === updated.patientMrn);
        const activeDocs = prev.staff
          .filter((s) => s.role === 'DOCTOR' && s.verified && s.consentSigned)
          .map((d) => d.name);
        nextAlerts.unshift({
          id: `ALT-URG-${Date.now()}`,
          type: 'Alert',
          title: `Urgent Case Escalation (${pt?.name || updated.patientMrn})`,
          message: `${updated.complaints} — Marked Urgent in Triage. Notified active Doctors${activeDocs.length ? `: ${activeDocs.join(', ')}` : ''}.`,
          roleColor: 'DOCTOR',
          pageLink: 'Patient_Triage_page',
          timestamp: new Date().toISOString(),
          acknowledged: false,
        });
      }
      return {
        ...prev,
        visits: prev.visits.map((v) => (v.id === visitId ? updated : v)),
        alerts: nextAlerts,
      };
    });
    void eopdDb
      .upsertVisit(updated)
      .then((res) => setState((prev) => ({ ...prev, visits: res.visits })))
      .catch((err) => handleDbError('Update visit stage failed', err));
    if (escalatedToUrgent) {
      const pt = state.patients.find((p) => p.mrn === updated.patientMrn);
      const activeDocs = state.staff
        .filter((s) => s.role === 'DOCTOR' && s.verified && s.consentSigned)
        .map((d) => d.name);
      void eopdDb
        .addAlert({
          id: `ALT-URG-${Date.now()}`,
          type: 'Alert',
          title: `Urgent Case Escalation (${pt?.name || updated.patientMrn})`,
          message: `${updated.complaints} — Marked Urgent in Triage. Notified active Doctors${activeDocs.length ? `: ${activeDocs.join(', ')}` : ''}.`,
          roleColor: 'DOCTOR',
          pageLink: 'Patient_Triage_page',
          timestamp: new Date().toISOString(),
          acknowledged: false,
        })
        .then((res) => setState((prev) => ({ ...prev, alerts: res.alerts })))
        .catch((err) => handleDbError('Create escalation alert failed', err));
    }
  };

  const savePrescription = (rxInput: Omit<EPrescription, 'id' | 'createdAt'> & { id?: string }): EPrescription => {
    const existingRx = rxInput.id ? state.prescriptions.find((p) => p.id === rxInput.id) : undefined;
    const rx: EPrescription = {
      ...rxInput,
      id: rxInput.id || `RX-2026-${String(state.prescriptions.length + 1).padStart(3, '0')}`,
      createdAt: existingRx?.createdAt || new Date().toISOString(),
      createdByUsername: existingRx?.createdByUsername || loggedInUser?.username || '',
      createdByName: existingRx?.createdByName || loggedInUser?.name || '',
      createdByRole: existingRx?.createdByRole || loggedInUser?.role || state.currentRole,
      updatedByUsername: loggedInUser?.username || '',
      updatedByName: loggedInUser?.name || '',
      updatedByRole: loggedInUser?.role || state.currentRole,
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
        const alreadyExists = prev.labReports.some((r) => r.prescriptionId === rx.id && r.testName === testName);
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

      const labAlerts: AlertDialogue[] = [];
      if (rx.labTestsRequested.length > 0) {
        const pt = prev.patients.find((p) => p.mrn === rx.patientMrn);
        const activeLabs = prev.staff
          .filter((s) => s.role === 'LAB_TECH' && s.verified && s.consentSigned)
          .map((l) => l.name);
        labAlerts.push({
          id: `ALT-LAB-${Date.now()}`,
          type: 'Alert',
          title: `Lab Test Requested — ${pt?.name || rx.patientMrn}`,
          message: `${rx.referredBy} ordered ${rx.labTestsRequested.join(', ')} (${rx.labTestMode}). Notified active Lab Techs${activeLabs.length ? `: ${activeLabs.join(', ')}` : ''}.`,
          roleColor: 'LAB_TECH',
          pageLink: 'Lab_Report_Entry_Page',
          timestamp: new Date().toISOString(),
          acknowledged: false,
        });
      }

      return {
        ...prev,
        prescriptions: exists
          ? prev.prescriptions.map((p) => (p.id === rx.id ? rx : p))
          : [rx, ...prev.prescriptions],
        visits: prev.visits.map((v) => (v.id === rx.visitId ? { ...v, stage: nextStage } : v)),
        labReports: [...newLabReports, ...prev.labReports],
        alerts: [...labAlerts, ...allergyAlerts, ...prev.alerts],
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
        if (rx.labTestsRequested.length > 0) {
          const pt = state.patients.find((p) => p.mrn === rx.patientMrn);
          const activeLabs = state.staff
            .filter((s) => s.role === 'LAB_TECH' && s.verified && s.consentSigned)
            .map((l) => l.name);
          const alRes = await eopdDb.addAlert({
            id: `ALT-LAB-${Date.now()}`,
            type: 'Alert',
            title: `Lab Test Requested — ${pt?.name || rx.patientMrn}`,
            message: `${rx.referredBy} ordered ${rx.labTestsRequested.join(', ')} (${rx.labTestMode}). Notified active Lab Techs${activeLabs.length ? `: ${activeLabs.join(', ')}` : ''}.`,
            roleColor: 'LAB_TECH',
            pageLink: 'Lab_Report_Entry_Page',
            timestamp: new Date().toISOString(),
            acknowledged: false,
          });
          setState((prev) => ({ ...prev, alerts: alRes.alerts }));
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
      } catch (err) {
        handleDbError('Save prescription failed', err);
      }
    })();

    return rx;
  };

  const deletePrescription = (id: string) => {
    setState((prev) => ({
      ...prev,
      prescriptions: prev.prescriptions.filter((p) => p.id !== id),
    }));
    void eopdDb
      .deletePrescription(id)
      .then((res) => setState((prev) => ({ ...prev, prescriptions: res.prescriptions })))
      .catch((err) => handleDbError('Delete prescription failed', err));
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
          title: `Low Stock Alert (${item.brandName || item.genericName})`,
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
      .catch((err) => handleDbError('Save inventory item failed', err));
  };

  const deleteInventoryItem = (id: string) => {
    setState((prev) => ({
      ...prev,
      inventory: prev.inventory.filter((i) => i.id !== id),
    }));
    void eopdDb
      .deleteInventory(id)
      .then((res) => setState((prev) => ({ ...prev, inventory: res.inventory })))
      .catch((err) => handleDbError('Delete inventory item failed', err));
  };

  const importInventoryRows = (items: InventoryItem[]) => {
    setState((prev) => {
      const lowAlerts: AlertDialogue[] = items
        .filter((i) => i.stockQuantity <= i.reorderLevel)
        .map((i) => ({
          id: `ALT-XLS-${i.id}-${Date.now()}`,
          type: 'Warning',
          title: `Low Stock Imported (${i.brandName || i.genericName})`,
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
      .catch((err) => handleDbError('Import inventory failed', err));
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
      .catch((err) => handleDbError('Save lab test failed', err));
  };

  const deleteLabCatalogItem = (id: string) => {
    setState((prev) => ({
      ...prev,
      labCatalog: prev.labCatalog.filter((t) => t.id !== id),
    }));
    void eopdDb
      .deleteLabCatalog(id)
      .then((res) => setState((prev) => ({ ...prev, labCatalog: res.labCatalog })))
      .catch((err) => handleDbError('Delete lab test failed', err));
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
      .catch((err) => handleDbError('Save lab report failed', err));
  };

  const saveDischargeSummary = (
    input: Omit<DischargeSummary, 'id' | 'createdAt'> & { id?: string }
  ): DischargeSummary => {
    const existing = input.id ? state.dischargeSummaries.find((d) => d.id === input.id) : undefined;
    const summary: DischargeSummary = {
      ...input,
      id: input.id || `DS-2026-${String(state.dischargeSummaries.length + 1).padStart(3, '0')}`,
      createdAt: existing?.createdAt || new Date().toISOString(),
      createdByUsername: existing?.createdByUsername || loggedInUser?.username || '',
      createdByName: existing?.createdByName || loggedInUser?.name || '',
      createdByRole: existing?.createdByRole || loggedInUser?.role || state.currentRole,
      updatedByUsername: loggedInUser?.username || '',
      updatedByName: loggedInUser?.name || '',
      updatedByRole: loggedInUser?.role || state.currentRole,
    };
    setState((prev) => {
      const exists = prev.dischargeSummaries.some((d) => d.id === summary.id);
      return {
        ...prev,
        dischargeSummaries: exists
          ? prev.dischargeSummaries.map((d) => (d.id === summary.id ? summary : d))
          : [summary, ...prev.dischargeSummaries],
      };
    });
    void eopdDb
      .upsertDischargeSummary(summary)
      .then((res) => setState((prev) => ({ ...prev, dischargeSummaries: res.dischargeSummaries })))
      .catch((err) => handleDbError('Save discharge summary failed', err));
    return summary;
  };

  const deleteDischargeSummary = (id: string) => {
    setState((prev) => ({
      ...prev,
      dischargeSummaries: prev.dischargeSummaries.filter((d) => d.id !== id),
    }));
    void eopdDb
      .deleteDischargeSummary(id)
      .then((res) => setState((prev) => ({ ...prev, dischargeSummaries: res.dischargeSummaries })))
      .catch((err) => handleDbError('Delete discharge summary failed', err));
  };

  const saveClinicalNote = (
    input: Omit<ClinicalNoteEntry, 'id' | 'createdAt'> & { id?: string }
  ): ClinicalNoteEntry => {
    const existing = input.id ? state.clinicalNotes.find((n) => n.id === input.id) : undefined;
    const note: ClinicalNoteEntry = {
      ...input,
      id: input.id || `CN-2026-${String(state.clinicalNotes.length + 1).padStart(4, '0')}`,
      createdAt: existing?.createdAt || new Date().toISOString(),
      createdByUsername: existing?.createdByUsername || loggedInUser?.username || '',
      createdByName: existing?.createdByName || loggedInUser?.name || '',
      createdByRole: existing?.createdByRole || loggedInUser?.role || state.currentRole,
      updatedByUsername: loggedInUser?.username || '',
      updatedByName: loggedInUser?.name || '',
      updatedByRole: loggedInUser?.role || state.currentRole,
    };
    setState((prev) => {
      const exists = prev.clinicalNotes.some((n) => n.id === note.id);
      return {
        ...prev,
        clinicalNotes: exists
          ? prev.clinicalNotes.map((n) => (n.id === note.id ? note : n))
          : [note, ...prev.clinicalNotes],
      };
    });
    void eopdDb
      .upsertClinicalNote(note)
      .then((res) => setState((prev) => ({ ...prev, clinicalNotes: res.clinicalNotes })))
      .catch((err) => handleDbError('Save clinical note failed', err));
    return note;
  };

  const deleteClinicalNote = (id: string) => {
    setState((prev) => ({
      ...prev,
      clinicalNotes: prev.clinicalNotes.filter((n) => n.id !== id),
    }));
    void eopdDb
      .deleteClinicalNote(id)
      .then((res) => setState((prev) => ({ ...prev, clinicalNotes: res.clinicalNotes })))
      .catch((err) => handleDbError('Delete clinical note failed', err));
  };

  const finalizeBill = (
    billType: 'E-Prescription' | 'Proprietary',
    items: BillLineItem[],
    previousBalance: number,
    paymentMode: 'Cash' | 'UPI',
    prescriptionId?: string,
    patientMrn?: string,
    patientName?: string,
    declinedLabTests?: string[]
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
      declinedLabTests: declinedLabTests && declinedLabTests.length > 0 ? declinedLabTests : undefined,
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
            title: `Low Stock Alert (${inv.brandName})`,
            message: `Stock dropped to ${nextStock} ${inv.units} after Sale ${bill.saleId}.`,
            roleColor: 'PHARMACIST',
            pageLink: 'Inventory_Page',
            timestamp: new Date().toISOString(),
            acknowledged: false,
          });
        }
        return { ...inv, stockQuantity: nextStock };
      });

      const linkedRx = prescriptionId ? prev.prescriptions.find((p) => p.id === prescriptionId) : undefined;
      const hasPendingLabs = Boolean(
        linkedRx &&
          linkedRx.labTestsRequested.length > 0 &&
          prev.labReports.some(
            (r) =>
              r.prescriptionId === linkedRx.id &&
              (r.status === 'Requested' || r.status === 'Sample_Collected')
          )
      );
      if (hasPendingLabs && linkedRx) {
        newAlerts.unshift({
          id: `ALT-LABPAID-${Date.now()}`,
          type: 'Alert',
          title: `Lab Fee Paid — ${patientName || linkedRx.patientMrn}`,
          message: `Bill ${bill.saleId} paid (${paymentMode}). Lab tests (${linkedRx.labTestsRequested.join(', ')}) are now unlocked for sample collection.`,
          roleColor: 'LAB_TECH',
          pageLink: 'Lab_Report_Entry_Page',
          timestamp: new Date().toISOString(),
          acknowledged: false,
        });
      }

      return {
        ...prev,
        bills: [bill, ...prev.bills],
        inventory: updatedInventory,
        alerts: [...newAlerts, ...prev.alerts],
        visits: prescriptionId
          ? prev.visits.map((v) => {
              return linkedRx && v.id === linkedRx.visitId
                ? { ...v, stage: hasPendingLabs ? 'Lab_Requested' : 'Completed' }
                : v;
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
          const hasPendingLabs = Boolean(
            rx &&
              rx.labTestsRequested.length > 0 &&
              state.labReports.some(
                (r) =>
                  r.prescriptionId === rx.id &&
                  (r.status === 'Requested' || r.status === 'Sample_Collected')
              )
          );
          if (v) {
            const vRes = await eopdDb.upsertVisit({ ...v, stage: hasPendingLabs ? 'Lab_Requested' : 'Completed' });
            setState((prev) => ({ ...prev, visits: vRes.visits }));
          }
          if (hasPendingLabs && rx) {
            const alRes = await eopdDb.addAlert({
              id: `ALT-LABPAID-${Date.now()}`,
              type: 'Alert',
              title: `Lab Fee Paid — ${patientName || rx.patientMrn}`,
              message: `Bill ${bill.saleId} paid (${paymentMode}). Lab tests (${rx.labTestsRequested.join(', ')}) are now unlocked for sample collection.`,
              roleColor: 'LAB_TECH',
              pageLink: 'Lab_Report_Entry_Page',
              timestamp: new Date().toISOString(),
              acknowledged: false,
            });
            setState((prev) => ({ ...prev, alerts: alRes.alerts }));
          }
        }
      } catch (err) {
        handleDbError('Finalize bill failed', err);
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
      .catch((err) => handleDbError('Acknowledge alert failed', err));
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
      .catch((err) => handleDbError('Create alert failed', err));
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
        apiError,
        clearApiError,
        selectedPatientMrn,
        selectedVisitId,
        selectedPrescriptionId,
        selectedLabReportId,
        previousPage,
        globalSearch,
        setGlobalSearch,
        setSelectedPatientMrn,
        setSelectedVisitId,
        setSelectedPrescriptionId,
        setSelectedLabReportId,
        navigate,
        loginWithJwt,
        loginPatientWithJwt,
        loginUser,
        logoutUser,
        switchRole,
        saveClinic,
        approveClinic,
        upsertStaff,
        deleteStaffMember,
        provisionStaff,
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
        saveDischargeSummary,
        deleteDischargeSummary,
        saveClinicalNote,
        deleteClinicalNote,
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
