import { $ } from '../api.js';

export function mountOverview(onNavigate) {
  const root = $('tab-overview');
  root.innerHTML = `
    <div class="mb-8 md:mb-10">
      <h1 class="text-3xl md:text-4xl font-black text-slate-800 tracking-tight">Admin Dashboard</h1>
      <p class="mt-2 text-slate-500 font-medium text-base md:text-lg">Welcome back! Manage site dev-admins, clinics, and hospital admin users below.</p>
    </div>

    <div class="grid grid-cols-1 md:grid-cols-2 gap-5 md:gap-6">
      <button type="button" data-goto="dev-admins" class="group text-left bg-white/65 backdrop-blur-md p-6 rounded-3xl shadow-[0_4px_20px_-4px_rgba(0,0,0,0.05)] border border-white/80 hover:shadow-xl hover:bg-white/90 transition-all duration-300 hover:-translate-y-1 cursor-pointer">
        <div class="flex items-center gap-5">
          <div class="p-4 bg-indigo-50/90 rounded-2xl group-hover:bg-indigo-100 transition-colors shadow-sm ring-1 ring-indigo-700/5 shrink-0">
            <svg class="h-7 w-7 text-indigo-600 group-hover:scale-110 transition-transform duration-300" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
            </svg>
          </div>
          <div>
            <h3 class="text-xl font-bold text-slate-800 group-hover:text-indigo-700 transition-colors">Dev Admins</h3>
            <p id="tileDevAdminSub" class="text-sm font-medium text-slate-500 mt-1">Manage dev-console site administrators</p>
          </div>
        </div>
      </button>

      <button type="button" data-goto="clinic" class="group text-left bg-white/65 backdrop-blur-md p-6 rounded-3xl shadow-[0_4px_20px_-4px_rgba(0,0,0,0.05)] border border-white/80 hover:shadow-xl hover:bg-white/90 transition-all duration-300 hover:-translate-y-1 cursor-pointer">
        <div class="flex items-center gap-5">
          <div class="p-4 bg-violet-50/90 rounded-2xl group-hover:bg-violet-100 transition-colors shadow-sm ring-1 ring-violet-700/5 shrink-0">
            <svg class="h-7 w-7 text-violet-600 group-hover:scale-110 transition-transform duration-300" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
            </svg>
          </div>
          <div>
            <h3 class="text-xl font-bold text-slate-800 group-hover:text-violet-700 transition-colors">Clinics &amp; Hospital Admins</h3>
            <p id="tileClinicSub" class="text-sm font-medium text-slate-500 mt-1">Manage clinics and their hospital admin users</p>
          </div>
        </div>
      </button>

      <button type="button" data-goto="activity" class="group text-left bg-white/65 backdrop-blur-md p-6 rounded-3xl shadow-[0_4px_20px_-4px_rgba(0,0,0,0.05)] border border-white/80 hover:shadow-xl hover:bg-white/90 transition-all duration-300 hover:-translate-y-1 cursor-pointer">
        <div class="flex items-center gap-5">
          <div class="p-4 bg-amber-100 rounded-2xl shadow-sm shrink-0">
            <svg class="h-7 w-7 text-amber-700 group-hover:scale-110 transition-transform duration-300" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <div>
            <h3 class="text-xl font-bold text-slate-800 group-hover:text-indigo-700 transition-colors">Activity Log</h3>
            <p id="tileActivitySub" class="text-sm font-medium text-slate-500 mt-1">View dev-admin console actions</p>
          </div>
        </div>
      </button>

      <div class="bg-white/65 backdrop-blur-md p-6 rounded-3xl shadow-[0_4px_20px_-4px_rgba(0,0,0,0.05)] border border-white/80">
        <div class="flex items-center gap-5">
          <div class="p-4 bg-emerald-50/90 rounded-2xl shadow-sm ring-1 ring-emerald-700/5 shrink-0">
            <svg class="h-7 w-7 text-emerald-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <div>
            <h3 class="text-xl font-bold text-slate-800">System Status</h3>
            <p id="tileStatusSub" class="text-sm font-medium text-slate-500 mt-1">Active</p>
          </div>
        </div>
      </div>
    </div>
  `;

  root.querySelectorAll('[data-goto]').forEach((btn) => {
    btn.addEventListener('click', () => onNavigate(btn.dataset.goto));
  });
}

export function renderOverview(state) {
  const clinics = state.clinics || (state.clinic ? [state.clinic] : []);
  if ($('tileDevAdminSub')) {
    $('tileDevAdminSub').textContent = `${(state.devAdmins || []).length + 1} dev-admin(s) configured`;
  }
  if ($('tileClinicSub') && clinics[0]) {
    $('tileClinicSub').textContent = `${clinics[0].establishmentName} · ${(state.admins || []).length} hospital admin(s)`;
  }
  if ($('tileStatusSub')) {
    $('tileStatusSub').textContent = `${state.staffCount || 0} total staff profile(s)`;
  }
  if ($('tileActivitySub')) {
    $('tileActivitySub').textContent = `${(state.activityLogs || []).length} recent dev-admin event(s)`;
  }
}
