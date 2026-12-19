import React, { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Bell,
  Building2,
  CheckCircle2,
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
import { ROLE_META, isPageAllowedForRole } from '../data/rbac';
import { PageId } from '../types/eopd';
import { CenterModal } from './CenterModal';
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
    title: 'Clinic',
    items: [
      { id: 'Admin_Dashboard_Page', label: 'Dashboard', icon: <LayoutDashboard size={15} /> },
      { id: 'Clinic_Profile_Page', label: 'Clinic Profile', icon: <Building2 size={15} /> },
      { id: 'Activity_Log_Page', label: 'Activity Logs', icon: <Activity size={15} /> },
      { id: 'Settings_Page', label: 'Settings', icon: <Settings size={15} /> },
    ],
  },
  {
    title: 'Staff Profiles',
    items: [
      { id: 'Admin_Profile_Page', label: 'Admin Profile', icon: <UserCheck size={15} /> },
      { id: 'Doctor_Profile_Page', label: 'Doctor Profile', icon: <Stethoscope size={15} /> },
      { id: 'Nurse_Profile_Page', label: 'Nurse Profile', icon: <UserCheck size={15} /> },
      { id: 'Lab_Technician_Profile_Page', label: 'Lab Tech Profile', icon: <FlaskConical size={15} /> },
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
      { id: 'Prescribed_Patients_Page', label: 'Patients', icon: <Users size={15} /> },
      { id: 'Clinical_Notes_Page', label: 'Follow-Up & Notes', icon: <Activity size={15} /> },
      { id: 'Discharge_Summary_Page', label: 'Discharge Summary', icon: <FileText size={15} /> },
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

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    loggedInUser,
    currentRole,
    currentPage,
    clinic,
    staff,
    patients,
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
  const [profileOpen, setProfileOpen] = useState(false);

  const visibleAlerts =
    currentRole === 'ADMIN'
      ? alerts
      : alerts.filter((a) => {
          if (a.roleColor !== currentRole) return false;
          if (!a.targetUsername && !a.targetStaffId && !a.targetName) return true;
          const myStaff = staff.find(
            (s) =>
              s.role === currentRole &&
              ((loggedInUser?.username && s.loginUsername?.toLowerCase() === loggedInUser.username.toLowerCase()) ||
                (loggedInUser?.name && s.name.toLowerCase() === loggedInUser.name.toLowerCase()))
          );
          if (a.targetUsername && loggedInUser?.username) {
            if (a.targetUsername.toLowerCase() === loggedInUser.username.toLowerCase()) return true;
          }
          if (a.targetStaffId && myStaff?.id === a.targetStaffId) return true;
          if (a.targetName && loggedInUser?.name && a.targetName.toLowerCase() === loggedInUser.name.toLowerCase()) {
            return true;
          }
          return false;
        });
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
          </div>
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
              <Database size={11} /> OPD Management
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
                <span className="badge">Clinic: {clinic.approvalStatus}</span>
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
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setProfileOpen(true)}
              title="View User Profile"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 7,
                padding: '3px 10px 3px 4px',
                borderRadius: 999,
                background: '#f8fafc',
                border: '1px solid var(--border-strong)',
              }}
            >
              <span
                style={{
                  width: 24,
                  height: 24,
                  borderRadius: '50%',
                  background: '#0f172a',
                  color: '#ffffff',
                  fontSize: 11,
                  fontWeight: 700,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                {loggedInUser.name
                  .split(/\s+/)
                  .filter(Boolean)
                  .slice(0, 2)
                  .map((part) => part[0]?.toUpperCase() || '')
                  .join('') || 'U'}
              </span>
              <span style={{ fontWeight: 600, fontSize: 12.5 }}>{loggedInUser.name}</span>
              <span className="badge" style={{ fontSize: 10.5, padding: '1px 6px' }}>
                {roleMeta.shortLabel}
              </span>
            </button>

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

      {/* User Profile Modal */}
      {(() => {
        const matchedStaff = staff.find(
          (s) =>
            (loggedInUser.staffId && s.id === loggedInUser.staffId) ||
            (loggedInUser.username && s.loginUsername?.toLowerCase() === loggedInUser.username.toLowerCase()) ||
            s.name.toLowerCase() === loggedInUser.name.toLowerCase()
        );
        const matchedPatient =
          currentRole === 'PATIENT'
            ? patients.find(
                (p) =>
                  (loggedInUser.patientMrn && p.mrn === loggedInUser.patientMrn) ||
                  p.phoneNumber === loggedInUser.username ||
                  p.name.toLowerCase() === loggedInUser.name.toLowerCase()
              )
            : undefined;
        const initials =
          loggedInUser.name
            .split(/\s+/)
            .filter(Boolean)
            .slice(0, 2)
            .map((part) => part[0]?.toUpperCase() || '')
            .join('') || 'U';
        return (
          <CenterModal
            open={profileOpen}
            maxWidth={540}
            title="User Profile"
            badge={<span className="badge flow-badge-DOCTOR">{roleMeta.shortLabel}</span>}
            onClose={() => setProfileOpen(false)}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 14,
                  padding: 14,
                  borderRadius: 10,
                  background: '#f8fafc',
                  border: '1px solid var(--border-subtle)',
                }}
              >
                <div
                  style={{
                    width: 52,
                    height: 52,
                    borderRadius: '50%',
                    background: '#0f172a',
                    color: '#ffffff',
                    fontSize: 18,
                    fontWeight: 700,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  {initials}
                </div>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 16, fontWeight: 700, color: '#0f172a' }}>{loggedInUser.name}</div>
                  <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 2 }}>
                    {roleMeta.label} · @{loggedInUser.username}
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                    {clinic.establishmentName}
                  </div>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 10 }}>
                <div style={{ padding: 10, borderRadius: 8, background: '#ffffff', border: '1px solid var(--border-subtle)' }}>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 700 }}>Role</div>
                  <div style={{ fontSize: 13.5, fontWeight: 600 }}>{roleMeta.label}</div>
                </div>
                <div style={{ padding: 10, borderRadius: 8, background: '#ffffff', border: '1px solid var(--border-subtle)' }}>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 700 }}>Username</div>
                  <div style={{ fontSize: 13.5, fontWeight: 600, fontFamily: 'monospace' }}>{loggedInUser.username}</div>
                </div>

                {matchedStaff && (
                  <>
                    <div style={{ padding: 10, borderRadius: 8, background: '#ffffff', border: '1px solid var(--border-subtle)' }}>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 700 }}>Staff ID</div>
                      <div style={{ fontSize: 13.5, fontWeight: 600, fontFamily: 'monospace' }}>{matchedStaff.id}</div>
                    </div>
                    <div style={{ padding: 10, borderRadius: 8, background: '#ffffff', border: '1px solid var(--border-subtle)' }}>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 700 }}>Qualification / Degree</div>
                      <div style={{ fontSize: 13.5, fontWeight: 600 }}>{matchedStaff.degree || '—'}</div>
                    </div>
                    <div style={{ padding: 10, borderRadius: 8, background: '#ffffff', border: '1px solid var(--border-subtle)' }}>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 700 }}>Registration No.</div>
                      <div style={{ fontSize: 13.5, fontWeight: 600 }}>{matchedStaff.registrationNumber || '—'}</div>
                    </div>
                  </>
                )}

                {matchedPatient && (
                  <>
                    <div style={{ padding: 10, borderRadius: 8, background: '#ffffff', border: '1px solid var(--border-subtle)' }}>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 700 }}>Patient MRN</div>
                      <div style={{ fontSize: 13.5, fontWeight: 600, fontFamily: 'monospace' }}>{matchedPatient.mrn}</div>
                    </div>
                    <div style={{ padding: 10, borderRadius: 8, background: '#ffffff', border: '1px solid var(--border-subtle)' }}>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 700 }}>Age / Sex</div>
                      <div style={{ fontSize: 13.5, fontWeight: 600 }}>{matchedPatient.age}Y / {matchedPatient.sex}</div>
                    </div>
                    <div style={{ padding: 10, borderRadius: 8, background: '#ffffff', border: '1px solid var(--border-subtle)' }}>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 700 }}>Phone</div>
                      <div style={{ fontSize: 13.5, fontWeight: 600 }}>{matchedPatient.phoneNumber || '—'}</div>
                    </div>
                    <div style={{ padding: 10, borderRadius: 8, background: '#ffffff', border: '1px solid var(--border-subtle)' }}>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 700 }}>Address</div>
                      <div style={{ fontSize: 13.5, fontWeight: 600 }}>{matchedPatient.address || '—'}</div>
                    </div>
                  </>
                )}
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, paddingTop: 6 }}>
                <button type="button" className="btn btn-sm" onClick={() => setProfileOpen(false)}>
                  Close
                </button>
                <button
                  type="button"
                  className="btn btn-sm btn-danger"
                  onClick={() => {
                    setProfileOpen(false);
                    logoutUser();
                  }}
                >
                  <LogIn size={13} /> Logout
                </button>
              </div>
            </div>
          </CenterModal>
        );
      })()}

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
