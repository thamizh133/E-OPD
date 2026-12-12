import React from 'react';
import { ConfirmProvider } from './components/ConfirmDialog';
import { Layout } from './components/Layout';
import { EopdProvider, useEopd } from './context/EopdContext';
import { PAGE_ROUTES, PUBLIC_PAGES, ROLE_META, isPageAllowedForRole } from './data/rbac';
import {
  ApprovalPendingPage,
  ClinicProfilePage,
  ClinicRegistrationPage,
  SettingsPage,
  SignupLoginPage,
} from './pages/AuthAndOnboardingPages';
import { BillingPage } from './pages/BillingPage';
import { InventoryPage } from './pages/InventoryPage';
import { LabReportCreatePage, LabReportEntryPage, LabReportPrintPage } from './pages/LabPages';
import {
  ExistingPatientDetailsPage,
  NewPatientSignupPage,
  PatientTriagePage,
  PatientVitalsPage,
  PrescribedPatientsPage,
} from './pages/PatientFlowPages';
import { EPrescriptionGenerationPage, EPrescriptionViewPage } from './pages/PrescriptionPages';
import {
  PatientBillsPage,
  PatientLoginPage,
  PatientPortalPage,
  PatientRecordsPage,
  PatientReportsPage,
} from './pages/PatientPortalPages';
import { AdminDashboardPage, StaffProfilePage, StaffSignupPage } from './pages/StaffPages';
import { ActivityLogPage } from './pages/ActivityLogPage';
import { DischargeSummaryPage } from './pages/DischargeSummaryPage';
import { ClinicalNotesPage } from './pages/ClinicalNotesPage';
import { PageId } from './types/eopd';

const PageRouter: React.FC = () => {
  const { loggedInUser, authChecking, currentRole, currentPage, navigate } = useEopd();

  const renderPage = (page: PageId): React.ReactNode => {
    switch (page) {
      case 'Signup_Login':
        return <SignupLoginPage />;
      case 'Clinic_Registration_Form':
        return <ClinicRegistrationPage />;
      case 'Approval_Pending_Page':
        return <ApprovalPendingPage />;
      case 'Clinic_Profile_Page':
        return <ClinicProfilePage />;
      case 'Settings_Page':
        return <SettingsPage />;
      case 'Activity_Log_Page':
        return <ActivityLogPage />;
      case 'Discharge_Summary_Page':
        return <DischargeSummaryPage />;
      case 'Clinical_Notes_Page':
        return <ClinicalNotesPage />;
      case 'Admin_Dashboard_Page':
        return <AdminDashboardPage />;
      case 'Doctor_Signup_page':
        return <StaffSignupPage targetRole="DOCTOR" profilePage="Doctor_Profile_Page" />;
      case 'Nurse/Staff_Signup_page':
        return <StaffSignupPage targetRole="NURSE" profilePage="Nurse_Profile_Page" />;
      case 'Lab_Technician_Signup_page':
        return <StaffSignupPage targetRole="LAB_TECH" profilePage="Lab_Technician_Profile_Page" />;
      case 'Pharmacist_Signup_page':
        return <StaffSignupPage targetRole="PHARMACIST" profilePage="Pharmacist_Profile_Page" />;
      case 'Doctor_Profile_Page':
        return <StaffProfilePage targetRole="DOCTOR" signupPage="Doctor_Signup_page" />;
      case 'Nurse_Profile_Page':
        return <StaffProfilePage targetRole="NURSE" signupPage="Nurse/Staff_Signup_page" />;
      case 'Lab_Technician_Profile_Page':
        return <StaffProfilePage targetRole="LAB_TECH" signupPage="Lab_Technician_Signup_page" />;
      case 'Pharmacist_Profile_Page':
        return <StaffProfilePage targetRole="PHARMACIST" signupPage="Pharmacist_Signup_page" />;
      case 'Admin_Signup_page':
        return <StaffSignupPage targetRole="ADMIN" profilePage="Admin_Profile_Page" />;
      case 'Admin_Profile_Page':
        return <StaffProfilePage targetRole="ADMIN" signupPage="Admin_Signup_page" />;
      case 'New_Patient_Signup_page':
        return <NewPatientSignupPage />;
      case 'Existing_Patient_Details_page':
        return <ExistingPatientDetailsPage />;
      case 'Patient_Vitals_page':
        return <PatientVitalsPage />;
      case 'Patient_Triage_page':
        return <PatientTriagePage />;
      case 'Prescribed_Patients_Page':
        return <PrescribedPatientsPage />;
      case 'E_Prescription_Generation':
        return <EPrescriptionGenerationPage />;
      case 'E_Prescription_View':
        return <EPrescriptionViewPage />;
      case 'Inventory_Page':
        return <InventoryPage />;
      case 'Lab_Report_Entry_Page':
        return <LabReportEntryPage />;
      case 'Lab_Report_Create_Page':
        return <LabReportCreatePage />;
      case 'Lab_Report_Print_Page':
        return <LabReportPrintPage />;
      case 'Billing_Page':
        return <BillingPage />;
      case 'Patient_Login_Page':
        return <PatientLoginPage />;
      case 'Patient_Portal_Page':
        return <PatientPortalPage />;
      case 'Patient_Records_Page':
        return <PatientRecordsPage />;
      case 'Patient_Reports_Page':
        return <PatientReportsPage />;
      case 'Patient_Bills_Page':
        return <PatientBillsPage />;
    }
  };

  if (authChecking) {
    return (
      <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', color: 'var(--text-secondary)' }}>
        Verifying session...
      </div>
    );
  }

  // Auth Gate: unauthenticated users only access public login/registration pages
  if (!loggedInUser) {
    const isPatientPath =
      typeof window !== 'undefined' && window.location.pathname.startsWith('/patient/');
    const publicPage = PUBLIC_PAGES.includes(currentPage)
      ? currentPage
      : isPatientPath
        ? 'Patient_Login_Page'
        : 'Signup_Login';
    if (typeof window !== 'undefined') {
      const targetRoute = PAGE_ROUTES[publicPage];
      if (window.location.pathname !== targetRoute && window.location.pathname !== '/') {
        window.history.replaceState(null, '', targetRoute);
      }
    }
    return <Layout>{renderPage(publicPage)}</Layout>;
  }

  // Logged-in users visiting login pages go to their role's home page
  const effectivePage =
    currentPage === 'Signup_Login' || currentPage === 'Patient_Login_Page'
      ? ROLE_META[currentRole].defaultPage
      : currentPage;

  // Role Route Guard: block pages not granted to this role
  if (!isPageAllowedForRole(currentRole, effectivePage)) {
    return (
      <Layout>
        <div className="card" style={{ maxWidth: 560, margin: '24px auto' }}>
          <span className="badge flow-badge-ALERT" style={{ marginBottom: 10 }}>
            403 · Access Restricted
          </span>
          <h2 style={{ margin: '0 0 8px', fontSize: 18 }}>Page Not Available for {ROLE_META[currentRole].label}</h2>
          <p style={{ margin: '0 0 14px', fontSize: 13.5, color: 'var(--text-secondary)' }}>
            The route <code>{PAGE_ROUTES[effectivePage]}</code> ({effectivePage.replace(/_/g, ' ')}) is restricted under your current role permissions.
          </p>
          <button
            className="btn btn-primary"
            onClick={() => navigate(ROLE_META[currentRole].defaultPage)}
          >
            Go to {ROLE_META[currentRole].shortLabel} Home
          </button>
        </div>
      </Layout>
    );
  }

  return <Layout>{renderPage(effectivePage)}</Layout>;
};

export function App() {
  return (
    <ConfirmProvider>
      <EopdProvider>
        <PageRouter />
      </EopdProvider>
    </ConfirmProvider>
  );
}

export default App;
