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
import { ROLE_META } from '../data/rbac';
import { PageId, Role } from '../types/eopd';
import { SlideDrawer } from './SlideDrawer';

interface NavGroup {
  title: string;
  items: {
    id: PageId;
    label: string;
    icon: React.ReactNode;
    accentColor: string;
  }[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    title: 'Auth & Clinic Setup',
    items: [
      { id: 'Signup_Login', label: 'Signup / Login', icon: <LogIn size={15} />, accentColor: '#99FFFF' },
      { id: 'Clinic_Registration_Form', label: 'Clinic Registration', icon: <Building2 size={15} />, accentColor: '#99FFFF' },
      { id: 'Approval_Pending_Page', label: 'Approval & Consent', icon: <ClipboardCheck size={15} />, accentColor: '#e3c800' },
      { id: 'Clinic_Profile_Page', label: 'Clinic Profile', icon: <Building2 size={15} />, accentColor: '#99FFFF' },
      { id: 'Admin_Dashboard_Page', label: 'Admin Dashboard', icon: <LayoutDashboard size={15} />, accentColor: '#99FFFF' },
      { id: 'Settings_Page', label: 'Settings', icon: <Settings size={15} />, accentColor: '#99FFFF' },
    ],
  },
  {
    title: 'Staff Onboarding & Profiles',
    items: [
      { id: 'Doctor_Signup_page', label: 'Doctor Signup', icon: <UserPlus size={15} />, accentColor: '#CCFF99' },
      { id: 'Doctor_Profile_Page', label: 'Doctor Profile', icon: <Stethoscope size={15} />, accentColor: '#CCFF99' },
      { id: 'Nurse/Staff_Signup_page', label: 'Nurse / Staff Signup', icon: <UserPlus size={15} />, accentColor: '#FFFF66' },
      { id: 'Nurse_Profile_Page', label: 'Nurse Profile', icon: <UserCheck size={15} />, accentColor: '#FFFF66' },
      { id: 'Lab_Technician_Signup_page', label: 'Lab Tech Signup', icon: <UserPlus size={15} />, accentColor: '#ffe6cc' },
      { id: 'Lab_Technician_Profile_Page', label: 'Lab Tech Profile', icon: <FlaskConical size={15} />, accentColor: '#ffe6cc' },
      { id: 'Pharmacist_Signup_page', label: 'Pharmacist Signup', icon: <UserPlus size={15} />, accentColor: '#e1d5e7' },
      { id: 'Pharmacist_Profile_Page', label: 'Pharmacist Profile', icon: <Pill size={15} />, accentColor: '#e1d5e7' },
    ],
  },
  {
    title: 'Patient Story (Nurse & Doctor)',
    items: [
      { id: 'New_Patient_Signup_page', label: 'New Patient Entry', icon: <UserPlus size={15} />, accentColor: '#FFFF66' },
      { id: 'Existing_Patient_Details_page', label: 'Patient Details & Search', icon: <Users size={15} />, accentColor: '#FFFF66' },
      { id: 'Patient_Vitals_page', label: 'Vitals & Complaints', icon: <HeartPulse size={15} />, accentColor: '#FFFF66' },
      { id: 'Patient_Triage_page', label: 'Triage & Waiting List', icon: <Activity size={15} />, accentColor: '#99FFFF' },
    ],
  },
  {
    title: 'E-Prescription (Doctor)',
    items: [
      { id: 'E_Prescription_Generation', label: 'Generate E-Rx', icon: <FileText size={15} />, accentColor: '#CCFF99' },
      { id: 'E_Prescription_View', label: 'E-Prescription View', icon: <FileText size={15} />, accentColor: '#CCFF99' },
    ],
  },
  {
    title: 'Lab Reports (Lab Tech)',
    items: [
      { id: 'Lab_Report_Entry_Page', label: 'Lab Requests & Sample', icon: <FlaskConical size={15} />, accentColor: '#ffe6cc' },
      { id: 'Lab_Report_Create_Page', label: 'Create Lab Report', icon: <FlaskConical size={15} />, accentColor: '#ffe6cc' },
      { id: 'Lab_Report_Print_Page', label: 'Print Lab Report', icon: <FileText size={15} />, accentColor: '#ffe6cc' },
    ],
  },
  {
    title: 'Inventory & Pharmacy',
    items: [
      { id: 'Inventory_Page', label: 'Inventory & Excel Fetch', icon: <Package size={15} />, accentColor: '#99FFFF' },
      { id: 'Billing_Page', label: 'Pharmacy & Billing', icon: <Receipt size={15} />, accentColor: '#e1d5e7' },
    ],
  },
];

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    currentRole,
    currentPage,
    clinic,
    alerts,
    openemr,
    syncing,
    globalSearch,
    setGlobalSearch,
    navigate,
    switchRole,
    syncFromOpenEmr,
    acknowledgeAlert,
  } = useEopd();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [alertDrawerOpen, setAlertDrawerOpen] = useState(false);

  const unackCount = alerts.filter((a) => !a.acknowledged).length;

  return (
    <div className="app-shell">
      {/* Sidebar */}
      <aside className={`sidebar ${mobileMenuOpen ? 'mobile-open' : ''}`}>
        <div className="sidebar-brand">
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span
                style={{
                  width: 10,
                  height: 10,
                  borderRadius: '50%',
                  background: ROLE_META[currentRole].colorHex,
                  display: 'inline-block',
                }}
              />
              <span style={{ fontWeight: 800, fontSize: 15, letterSpacing: '-0.01em' }}>
                E-OPD
              </span>
            </div>
            <div style={{ fontSize: 11, color: '#94a3b8', display: 'flex', alignItems: 'center', gap: 4, marginTop: 3 }}>
              <Database size={11} /> {openemr.connected ? 'OpenEMR API Live' : 'OpenEMR · Local Mode'}
            </div>
          </div>
          {mobileMenuOpen && (
            <button className="btn btn-sm" onClick={() => setMobileMenuOpen(false)}>
              <X size={14} />
            </button>
          )}
        </div>

        <nav className="sidebar-nav">
          {NAV_GROUPS.map((group) => (
            <div key={group.title}>
              <div className="sidebar-group-title">{group.title}</div>
              {group.items.map((item) => {
                const isActive = currentPage === item.id;
                return (
                  <button
                    key={item.id}
                    className={`sidebar-item ${isActive ? 'active' : ''}`}
                    style={isActive ? { backgroundColor: item.accentColor } : undefined}
                    onClick={() => {
                      navigate(item.id);
                      setMobileMenuOpen(false);
                    }}
                  >
                    <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      {item.icon}
                      <span>{item.label}</span>
                    </span>
                    <span
                      style={{
                        width: 7,
                        height: 7,
                        borderRadius: '50%',
                        backgroundColor: item.accentColor,
                        border: '1px solid rgba(15,23,42,0.35)',
                        flexShrink: 0,
                      }}
                    />
                  </button>
                );
              })}
            </div>
          ))}
        </nav>
      </aside>

      {/* Main Content */}
      <div className="main-area">
        <header className="topbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <button
              className="btn btn-sm"
              style={{ display: 'inline-flex' }}
              onClick={() => setMobileMenuOpen((v) => !v)}
              title="Toggle menu"
            >
              <Menu size={16} />
            </button>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <span style={{ fontWeight: 700, fontSize: 14 }}>{clinic.establishmentName}</span>
                <button
                  type="button"
                  className="badge"
                  onClick={() => navigate('Approval_Pending_Page')}
                  title="Clinic approval status — click to open Approval & Consent"
                  style={{
                    cursor: 'pointer',
                    border: 'none',
                    ...(clinic.approvalStatus === 'Approved'
                      ? { backgroundColor: '#CCFF99', color: '#1e293b' }
                      : { backgroundColor: '#e3c800', color: '#1e293b' }),
                  }}
                >
                  Clinic: {clinic.approvalStatus}
                </button>
              </div>
              <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                {currentPage.replace(/_/g, ' ')}
              </div>
            </div>
          </div>

          {/* Search Bar (MemoTrack style) */}
          <div style={{ position: 'relative', flex: '1 1 220px', maxWidth: 340 }}>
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
                borderRadius: 999,
                border: '1px solid var(--border-strong)',
                fontSize: 13,
                background: 'var(--bg-muted)',
              }}
            />
          </div>

          {/* Role Switcher + Warning/Alert Dialogues Button */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            {(Object.keys(ROLE_META) as Role[]).map((r) => {
              const meta = ROLE_META[r];
              const selected = currentRole === r;
              return (
                <button
                  key={r}
                  onClick={() => switchRole(r, false)}
                  className="btn btn-sm"
                  style={{
                    backgroundColor: selected ? meta.colorHex : '#ffffff',
                    borderColor: selected ? meta.borderHex : 'var(--border-strong)',
                    fontWeight: selected ? 800 : 600,
                    boxShadow: selected ? `0 0 0 2px ${meta.borderHex}33` : 'none',
                  }}
                  title={`Switch active role to ${meta.label}`}
                >
                  {meta.shortLabel}
                </button>
              );
            })}

            <button
              className={`btn btn-sm ${openemr.connected ? 'flow-badge-DOCTOR' : 'flow-badge-PENDING'}`}
              disabled={syncing}
              onClick={() => (openemr.connected ? syncFromOpenEmr().catch(() => navigate('Settings_Page')) : navigate('Settings_Page'))}
              title={openemr.connected ? 'Sync Patients, Facilities & Drugs from OpenEMR' : 'Connect to OpenEMR Backend'}
            >
              <Database size={13} />
              <span>{syncing ? 'Syncing...' : openemr.connected ? 'OpenEMR Live' : 'Connect OpenEMR'}</span>
            </button>

            <button
              className="btn btn-sm btn-danger"
              onClick={() => setAlertDrawerOpen(true)}
              title="Warning & Alert Dialogues"
            >
              <Bell size={14} />
              <span>Alerts ({unackCount})</span>
            </button>
          </div>
        </header>

        <main className="page-content">{children}</main>
      </div>

      {/* Mobile Bottom Nav (MemoTrack style) */}
      <nav className="mobile-bottom-nav">
        <button
          className={`mobile-nav-btn ${currentPage === 'Admin_Dashboard_Page' ? 'active' : ''}`}
          onClick={() => navigate('Admin_Dashboard_Page')}
        >
          <LayoutDashboard size={17} />
          <span>Home</span>
        </button>
        <button
          className={`mobile-nav-btn ${currentPage === 'Existing_Patient_Details_page' ? 'active' : ''}`}
          onClick={() => navigate('Existing_Patient_Details_page')}
        >
          <Users size={17} />
          <span>Patients</span>
        </button>
        <button
          className={`mobile-nav-btn ${currentPage === 'Patient_Triage_page' ? 'active' : ''}`}
          onClick={() => navigate('Patient_Triage_page')}
        >
          <Activity size={17} />
          <span>Triage</span>
        </button>
        <button
          className={`mobile-nav-btn ${currentPage === 'E_Prescription_Generation' ? 'active' : ''}`}
          onClick={() => navigate('E_Prescription_Generation')}
        >
          <FileText size={17} />
          <span>E-Rx</span>
        </button>
        <button
          className={`mobile-nav-btn ${currentPage === 'Billing_Page' ? 'active' : ''}`}
          onClick={() => navigate('Billing_Page')}
        >
          <Receipt size={17} />
          <span>Billing</span>
        </button>
      </nav>

      {/* Warning & Alert Dialogues Slide Drawer (Flowchart Page 2 Red Blocks) */}
      <SlideDrawer
        open={alertDrawerOpen}
        title="Warning & Alert Dialogues"
        badge={<span className="badge flow-badge-ALERT">{unackCount} Active</span>}
        onClose={() => setAlertDrawerOpen(false)}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {alerts.length === 0 && (
            <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>No warnings or alerts.</p>
          )}
          {alerts.map((al) => (
            <div
              key={al.id}
              className="card"
              style={{
                borderLeft: `5px solid ${al.acknowledged ? '#94a3b8' : '#FF0000'}`,
                opacity: al.acknowledged ? 0.65 : 1,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <span className="badge flow-badge-ALERT">
                  <AlertTriangle size={11} /> {al.type}
                </span>
                <span className={`badge ${ROLE_META[al.roleColor].badgeClass}`}>
                  {ROLE_META[al.roleColor].shortLabel}
                </span>
              </div>
              <div style={{ fontWeight: 700, fontSize: 13.5, marginBottom: 4 }}>{al.title}</div>
              <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginBottom: 10 }}>{al.message}</div>
              <div style={{ display: 'flex', gap: 8 }}>
                {al.pageLink && (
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
