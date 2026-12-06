import React, { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Bell,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  Database,
  FileText,
  FlaskConical,
  HeartPulse,
  LayoutDashboard,
  LogIn,
  Menu,
  Package,
  Pill,
  Receipt,
  Search,
  Settings,
  Stethoscope,
  UserCheck,
  UserPlus,
  Users,
  X,
} from './Icons';
import { useEopd } from '../context/EopdContext';
import { PAGE_ROUTES, ROLE_META, isPageAllowedForRole } from '../data/rbac';
import { PageId } from '../types/eopd';
import { SlideDrawer } from './SlideDrawer';

interface NavItem {
  id: PageId;
  label: string;
  icon: React.ReactNode;
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    title: 'Admin & Clinic',
    items: [
      { id: 'Admin_Dashboard_Page', label: 'Admin Dashboard', icon: <LayoutDashboard size={15} /> },
      { id: 'Approval_Pending_Page', label: 'Approval & Consent', icon: <ClipboardCheck size={15} /> },
      { id: 'Clinic_Registration_Form', label: 'Clinic Registration', icon: <Building2 size={15} /> },
      { id: 'Clinic_Profile_Page', label: 'Clinic Profile', icon: <Building2 size={15} /> },
      { id: 'Settings_Page', label: 'Settings', icon: <Settings size={15} /> },
    ],
  },
  {
    title: 'Staff Onboarding & Profiles',
    items: [
      { id: 'Doctor_Signup_page', label: 'Doctor Signup', icon: <UserPlus size={15} /> },
      { id: 'Doctor_Profile_Page', label: 'Doctor Profile', icon: <Stethoscope size={15} /> },
      { id: 'Nurse/Staff_Signup_page', label: 'Nurse / Staff Signup', icon: <UserPlus size={15} /> },
      { id: 'Nurse_Profile_Page', label: 'Nurse Profile', icon: <UserCheck size={15} /> },
      { id: 'Lab_Technician_Signup_page', label: 'Lab Tech Signup', icon: <UserPlus size={15} /> },
      { id: 'Lab_Technician_Profile_Page', label: 'Lab Tech Profile', icon: <FlaskConical size={15} /> },
      { id: 'Pharmacist_Signup_page', label: 'Pharmacist Signup', icon: <UserPlus size={15} /> },
      { id: 'Pharmacist_Profile_Page', label: 'Pharmacist Profile', icon: <Pill size={15} /> },
    ],
  },
  {
    title: 'Patient Portal',
    items: [
      { id: 'Patient_Portal_Page', label: 'My Profile & History', icon: <Users size={15} /> },
      { id: 'Patient_Records_Page', label: 'Visits & Prescriptions', icon: <HeartPulse size={15} /> },
      { id: 'Patient_Reports_Page', label: 'Lab Test Reports', icon: <FlaskConical size={15} /> },
      { id: 'Patient_Bills_Page', label: 'Pharmacy Bills', icon: <Receipt size={15} /> },
    ],
  },
  {
    title: 'Patient Story',
    items: [
      { id: 'New_Patient_Signup_page', label: 'New Patient Entry', icon: <UserPlus size={15} /> },
      { id: 'Existing_Patient_Details_page', label: 'Patient Details', icon: <Users size={15} /> },
      { id: 'Patient_Vitals_page', label: 'Vitals & Complaints', icon: <HeartPulse size={15} /> },
      { id: 'Patient_Triage_page', label: 'Triage & Waiting List', icon: <Activity size={15} /> },
    ],
  },
  {
    title: 'E-Prescription',
    items: [
      { id: 'E_Prescription_Generation', label: 'Generate E-Rx', icon: <FileText size={15} /> },
      { id: 'E_Prescription_View', label: 'E-Prescription View', icon: <FileText size={15} /> },
    ],
  },
  {
    title: 'Lab Reports',
    items: [
      { id: 'Lab_Report_Entry_Page', label: 'Lab Requests & Sample', icon: <FlaskConical size={15} /> },
      { id: 'Lab_Report_Create_Page', label: 'Create Lab Report', icon: <FlaskConical size={15} /> },
      { id: 'Lab_Report_Print_Page', label: 'Print Lab Report', icon: <FileText size={15} /> },
    ],
  },
  {
    title: 'Inventory & Pharmacy',
    items: [
      { id: 'Inventory_Page', label: 'Inventory', icon: <Package size={15} /> },
      { id: 'Billing_Page', label: 'Pharmacy & Billing', icon: <Receipt size={15} /> },
    ],
  },
];

const PUBLIC_NAV_ITEMS: { id: PageId; label: string }[] = [
  { id: 'Signup_Login', label: 'Staff Login' },
  { id: 'Patient_Login_Page', label: 'Patient Login' },
  { id: 'Clinic_Registration_Form', label: 'Clinic Registration' },
  { id: 'Approval_Pending_Page', label: 'Approval & Consent' },
  { id: 'Doctor_Signup_page', label: 'Doctor Signup' },
  { id: 'Nurse/Staff_Signup_page', label: 'Nurse Signup' },
  { id: 'Lab_Technician_Signup_page', label: 'Lab Signup' },
  { id: 'Pharmacist_Signup_page', label: 'Pharmacist Signup' },
];

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    loggedInUser,
    currentRole,
    currentPage,
    clinic,
    alerts,
    globalSearch,
    setGlobalSearch,
    navigate,
    logoutUser,
    apiError,
    clearApiError,
    acknowledgeAlert,
  } = useEopd();

  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [alertDrawerOpen, setAlertDrawerOpen] = useState(false);

  const visibleAlerts =
    currentRole === 'ADMIN' ? alerts : alerts.filter((a) => a.roleColor === currentRole);
  const unackCount = visibleAlerts.filter((a) => !a.acknowledged).length;

  const toggleSidebar = () => {
    if (typeof window !== 'undefined' && window.innerWidth <= 960) {
      setMobileMenuOpen((v) => !v);
    } else {
      setDesktopSidebarOpen((v) => !v);
    }
  };

  // Unauthenticated Layout
  if (!loggedInUser) {
    const isPatientLogin = currentPage === 'Patient_Login_Page';
    return (
      <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', background: 'var(--bg-app)' }}>
        <header className="topbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <strong style={{ fontSize: 16 }}>E-OPD</strong>
            <span className="badge">{isPatientLogin ? 'Patient Portal' : 'Clinical Portal'}</span>
            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>{PAGE_ROUTES[currentPage]}</span>
          </div>
          {!isPatientLogin && (
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {PUBLIC_NAV_ITEMS.map((item) => (
                <button
                  key={item.id}
                  onClick={() => navigate(item.id)}
                  className={`btn btn-sm ${currentPage === item.id ? 'btn-primary' : ''}`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          )}
        </header>
        <div className="page-scroll">
          <main className="page-content" style={{ maxWidth: 960 }}>
            {children}
          </main>
        </div>
      </div>
    );
  }

  const roleGroups = NAV_GROUPS.map((g) => ({
    ...g,
    items: g.items.filter((item) => isPageAllowedForRole(currentRole, item.id)),
  })).filter((g) => g.items.length > 0);

  const roleFlatItems = roleGroups.flatMap((g) => g.items).slice(0, 5);
  const roleMeta = ROLE_META[currentRole];

  return (
    <div className={`app-shell ${!desktopSidebarOpen ? 'sidebar-collapsed' : ''}`}>
      {/* Independent Scrollable Left Sidebar */}
      <aside className={`sidebar ${mobileMenuOpen ? 'mobile-open' : ''}`}>
        <div className="sidebar-brand">
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontWeight: 800, fontSize: 15, letterSpacing: '-0.01em' }}>E-OPD</span>
            </div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 4, marginTop: 2 }}>
              <Database size={11} /> Clinical Database
            </div>
          </div>
          {mobileMenuOpen && (
            <button className="btn btn-sm" onClick={() => setMobileMenuOpen(false)}>
              <X size={14} />
            </button>
          )}
        </div>

        <nav className="sidebar-nav">
          {roleGroups.map((group) => (
            <div key={group.title}>
              <div className="sidebar-group-title">{group.title}</div>
              {group.items.map((item) => {
                const isActive = currentPage === item.id;
                return (
                  <button
                    key={item.id}
                    className={`sidebar-item ${isActive ? 'active' : ''}`}
                    onClick={() => {
                      navigate(item.id);
                      setMobileMenuOpen(false);
                    }}
                  >
                    {item.icon}
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          ))}
        </nav>
      </aside>

      {/* Main Column: Fixed Top Navbar + Independent Scrollable Content */}
      <div className="main-area">
        <header className="topbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <button
              className="btn btn-sm"
              style={{ display: 'inline-flex' }}
              onClick={toggleSidebar}
              title="Toggle menu"
            >
              <Menu size={16} />
            </button>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <span style={{ fontWeight: 700, fontSize: 14 }}>{clinic.establishmentName}</span>
                {currentRole === 'ADMIN' ? (
                  <button
                    type="button"
                    className="badge"
                    onClick={() => navigate('Approval_Pending_Page')}
                    style={{ cursor: 'pointer' }}
                    title="Clinic approval status — click to open Approval & Consent"
                  >
                    Clinic: {clinic.approvalStatus}
                  </button>
                ) : (
                  <span className="badge">Clinic: {clinic.approvalStatus}</span>
                )}
              </div>
              <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                {currentPage.replace(/_/g, ' ')}
              </div>
            </div>
          </div>

          <div style={{ position: 'relative', flex: '1 1 200px', maxWidth: 320 }}>
            <Search
              size={14}
              style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: '#64748b' }}
            />
            <input
              type="text"
              value={globalSearch}
              onChange={(e) => setGlobalSearch(e.target.value)}
              placeholder="Search MRN, patient, Rx, inventory..."
              style={{
                width: '100%',
                padding: '7px 10px 7px 30px',
                borderRadius: 6,
                border: '1px solid var(--border-strong)',
                fontSize: 13,
                background: 'var(--bg-app)',
              }}
            />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span className="badge" style={{ padding: '5px 10px' }}>
              {loggedInUser.name} ({roleMeta.shortLabel})
            </span>

            <button
              className="btn btn-sm btn-danger"
              onClick={() => setAlertDrawerOpen(true)}
              title="Warning & Alert Dialogues"
            >
              <Bell size={14} />
              <span>Alerts ({unackCount})</span>
            </button>

            <button className="btn btn-sm" onClick={logoutUser} title="Logout">
              <LogIn size={13} /> Logout
            </button>
          </div>
        </header>

        <div className="page-scroll">
          <main className="page-content">
            {apiError && (
              <div
                role="alert"
                className="flow-badge-ALERT"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                  padding: '10px 14px',
                  borderRadius: 8,
                  marginBottom: 14,
                  fontSize: 13,
                }}
              >
                <span>{apiError}</span>
                <button className="btn btn-sm" onClick={clearApiError}>
                  Dismiss
                </button>
              </div>
            )}
            {children}
          </main>
        </div>
      </div>

      {/* Role-Scoped Mobile Bottom Nav */}
      <nav className="mobile-bottom-nav">
        {roleFlatItems.map((item) => (
          <button
            key={item.id}
            className={`mobile-nav-btn ${currentPage === item.id ? 'active' : ''}`}
            onClick={() => navigate(item.id)}
          >
            {item.icon}
            <span style={{ maxWidth: 68, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {item.label}
            </span>
          </button>
        ))}
      </nav>

      {/* Warning & Alert Dialogues Slide Drawer */}
      <SlideDrawer
        open={alertDrawerOpen}
        title="Warning & Alert Dialogues"
        badge={<span className="badge flow-badge-ALERT">{unackCount} Active</span>}
        onClose={() => setAlertDrawerOpen(false)}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {visibleAlerts.length === 0 && (
            <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>No warnings or alerts for {roleMeta.shortLabel}.</p>
          )}
          {visibleAlerts.map((al) => (
            <div
              key={al.id}
              className="card"
              style={{ opacity: al.acknowledged ? 0.65 : 1 }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <span className="badge flow-badge-ALERT">
                  <AlertTriangle size={11} /> {al.type}
                </span>
                <span className="badge">{ROLE_META[al.roleColor].shortLabel}</span>
              </div>
              <div style={{ fontWeight: 700, fontSize: 13.5, marginBottom: 4 }}>{al.title}</div>
              <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginBottom: 10 }}>{al.message}</div>
              <div style={{ display: 'flex', gap: 8 }}>
                {al.pageLink && isPageAllowedForRole(currentRole, al.pageLink) && (
                  <button
                    className="btn btn-sm btn-primary"
                    onClick={() => {
                      navigate(al.pageLink!);
                      setAlertDrawerOpen(false);
                    }}
                  >
                    Open Screen
                  </button>
                )}
                {!al.acknowledged && (
                  <button className="btn btn-sm" onClick={() => acknowledgeAlert(al.id)}>
                    <CheckCircle2 size={13} /> Acknowledge
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </SlideDrawer>
    </div>
  );
};
