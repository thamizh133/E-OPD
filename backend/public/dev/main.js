import { $, api, initPasswordToggles, setMsg } from './api.js';
import { mountActivityLog, renderActivityLogs } from './views/activityLog.js';
import { mountClinics, renderClinics } from './views/clinics.js';
import { mountClinicUsers, renderClinicAdmins, setSelectedClinicHeader } from './views/clinicUsers.js';
import { mountDevAdmins, renderDevAdmins } from './views/devAdmins.js';
import { mountOverview, renderOverview } from './views/overview.js';

const ACTIVE_NAV_CLS =
  'nav-tab text-left bg-indigo-50/80 text-indigo-700 shadow-sm ring-1 ring-indigo-700/10 font-semibold rounded-xl px-4 py-2.5 text-sm transition-all duration-200 flex items-center gap-3 cursor-pointer';
const INACTIVE_NAV_CLS =
  'nav-tab text-left text-slate-600 hover:bg-slate-50 hover:text-slate-900 font-medium rounded-xl px-4 py-2.5 text-sm transition-all duration-200 flex items-center gap-3 cursor-pointer';

function closeMobileSidebar() {
  const sidebar = $('sidebar');
  const overlay = $('sidebar-overlay');
  if (!sidebar || !overlay) return;
  sidebar.classList.add('-translate-x-full');
  overlay.classList.remove('opacity-100');
  overlay.classList.add('opacity-0');
  setTimeout(() => overlay.classList.add('hidden'), 250);
}

function openMobileSidebar() {
  const sidebar = $('sidebar');
  const overlay = $('sidebar-overlay');
  if (!sidebar || !overlay) return;
  overlay.classList.remove('hidden');
  requestAnimationFrame(() => {
    overlay.classList.remove('opacity-0');
    overlay.classList.add('opacity-100');
    sidebar.classList.remove('-translate-x-full');
  });
}

function switchTab(name) {
  ['overview', 'dev-admins', 'clinic', 'clinic-users', 'activity'].forEach((t) => {
    const el = $(`tab-${t}`);
    if (el) el.classList.toggle('hidden', t !== name);
  });
  const activeNav = name === 'clinic-users' ? 'clinic' : name;
  document.querySelectorAll('.nav-tab[data-tab]').forEach((btn) => {
    btn.className = btn.dataset.tab === activeNav ? ACTIVE_NAV_CLS : INACTIVE_NAV_CLS;
  });
  if (window.innerWidth < 1024) closeMobileSidebar();
}

async function loadState() {
  try {
    const state = await api('/eopd-api/dev/state');
    $('loginView').classList.add('hidden');
    $('portalShell').classList.remove('hidden');
    const clinics = state.clinics || (state.clinic ? [state.clinic] : []);
    renderOverview(state);
    renderDevAdmins(state.devAdmins || [], state.rootDevUsername || 'devadmin');
    renderClinics(clinics);
    renderClinicAdmins(state.admins || []);
    renderActivityLogs(state.activityLogs || []);
  } catch {
    $('loginView').classList.remove('hidden');
    $('portalShell').classList.add('hidden');
  }
}

initPasswordToggles(document);

if ($('mobile-menu-btn')) $('mobile-menu-btn').addEventListener('click', openMobileSidebar);
if ($('close-sidebar-btn')) $('close-sidebar-btn').addEventListener('click', closeMobileSidebar);
if ($('sidebar-overlay')) $('sidebar-overlay').addEventListener('click', closeMobileSidebar);

document.querySelectorAll('.nav-tab[data-tab]').forEach((btn) => {
  btn.addEventListener('click', () => switchTab(btn.dataset.tab));
});

$('loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    await api('/eopd-api/dev/login', {
      method: 'POST',
      body: JSON.stringify({ phoneNumber: $('devUser').value, password: $('devPass').value }),
    });
    setMsg($('loginMsg'), '');
    await loadState();
  } catch (err) {
    setMsg($('loginMsg'), err.message, false);
  }
});

$('logoutBtn').addEventListener('click', async () => {
  await api('/eopd-api/dev/logout', { method: 'POST' });
  await loadState();
});

mountOverview(switchTab);
mountDevAdmins(loadState);
mountClinics({
  onReload: loadState,
  onManageUsers: (clinic) => {
    setSelectedClinicHeader(clinic);
    switchTab('clinic-users');
  },
});
mountClinicUsers({
  onReload: loadState,
  onBack: () => switchTab('clinic'),
});
mountActivityLog();

void loadState();
