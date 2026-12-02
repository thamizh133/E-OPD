import React from 'react';
import { Layout } from './components/Layout';
import { EopdProvider, useEopd } from './context/EopdContext';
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
} from './pages/PatientFlowPages';
import { EPrescriptionGenerationPage, EPrescriptionViewPage } from './pages/PrescriptionPages';
import { AdminDashboardPage, StaffProfilePage, StaffSignupPage } from './pages/StaffPages';
import { PageId } from './types/eopd';

const PageRouter: React.FC = () => {
  const { currentPage } = useEopd();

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
      case 'New_Patient_Signup_page':
        return <NewPatientSignupPage />;
      case 'Existing_Patient_Details_page':
        return <ExistingPatientDetailsPage />;
      case 'Patient_Vitals_page':
        return <PatientVitalsPage />;
      case 'Patient_Triage_page':
        return <PatientTriagePage />;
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
    }
  };

  return <Layout>{renderPage(currentPage)}</Layout>;
};

export function App() {
  return (
    <EopdProvider>
      <PageRouter />
    </EopdProvider>
  );
}

export default App;
