import { $, api, esc, initPasswordToggles, setMsg } from '../api.js';

let currentClinicAdmins = [];
let reloadState = async () => {};

function openEditClinicAdmin(adminId) {
  const admin = currentClinicAdmins.find((a) => a.id === adminId);
  if (!admin) return;
  $('eAdminId').value = admin.id;
  $('editAdminTitle').textContent = `Edit Hospital Admin — ${admin.name}`;
  $('eName').value = admin.name || '';
  $('eAge').value = String(admin.age ?? 30);
  $('eSex').value = ['Male', 'Female', 'Other'].includes(admin.sex) ? admin.sex : 'Male';
  $('ePhone').value = admin.phone && admin.phone !== '-' ? admin.phone : '';
  $('eDegree').value = admin.degree || '';
  $('eEmail').value = admin.email || '';
  $('ePass').value = '';
  setMsg($('editAdminMsg'), '');
  $('addClinicAdminCard').classList.add('hidden');
  $('editAdminCard').classList.remove('hidden');
  $('editAdminCard').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

async function deleteClinicAdminById(adminId) {
  const admin = currentClinicAdmins.find((a) => a.id === adminId);
  const label = admin ? `${admin.name} (${admin.phone && admin.phone !== '-' ? admin.phone : admin.username})` : adminId;
  if (!window.confirm(`Are you sure you want to delete hospital admin ${label}?`)) return;
  try {
    await api(`/eopd-api/dev/admins/${encodeURIComponent(adminId)}`, { method: 'DELETE' });
    if ($('eAdminId').value === adminId) {
      $('editAdminCard').classList.add('hidden');
    }
    setMsg($('adminMsg'), 'Hospital admin deleted.');
    await reloadState();
  } catch (err) {
    setMsg($('adminMsg'), err.message, false);
  }
}

export function mountClinicUsers({ onReload, onBack }) {
  reloadState = onReload;
  const root = $('tab-clinic-users');
  root.innerHTML = `
    <div class="flex flex-wrap items-end justify-between gap-4">
      <div>
        <button id="backToClinicsBtn" type="button" class="inline-flex items-center gap-1.5 text-sm font-bold text-indigo-600 hover:text-indigo-700 mb-2 cursor-pointer">
          ← Back to Clinics
        </button>
        <h1 id="clinicAdminsHeading" class="text-3xl font-black text-slate-800 tracking-tight">Hospital Admin Users</h1>
        <p class="mt-1.5 text-slate-500 font-medium">Administrators who sign in to the clinic frontend portal.</p>
      </div>
      <button id="toggleAddClinicAdminBtn" type="button" class="px-5 py-2.5 rounded-xl text-sm font-bold text-white bg-gradient-to-r from-indigo-600 to-violet-500 shadow-sm hover:shadow-md transition-all cursor-pointer">
        + Add Clinic Admin
      </button>
    </div>

    <div id="adminMsg" class="msg"></div>

    <section class="bg-white/75 backdrop-blur-md rounded-3xl shadow-[0_4px_24px_-4px_rgba(0,0,0,0.05)] border border-white/80 p-6 md:p-8">
      <div class="hidden md:block overflow-x-auto rounded-2xl border border-slate-200/70 bg-white">
        <table class="w-full text-left border-collapse">
          <thead>
            <tr class="bg-slate-50/90 text-slate-500 text-xs uppercase tracking-wider font-semibold border-b border-slate-200/70">
              <th class="py-3 px-4">Login Phone</th>
              <th class="py-3 px-4">Name</th>
              <th class="py-3 px-4">Age / Sex</th>
              <th class="py-3 px-4">Education</th>
              <th class="py-3 px-4">Status</th>
              <th class="py-3 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody id="usersBody" class="divide-y divide-slate-100 text-sm"></tbody>
        </table>
      </div>
      <div id="mobileUsers" class="grid gap-3 md:hidden"></div>
    </section>

    <section id="addClinicAdminCard" class="hidden bg-white/85 backdrop-blur-md rounded-3xl shadow-[0_4px_24px_-4px_rgba(0,0,0,0.06)] border border-white/80 p-6 md:p-8">
      <div class="flex items-center justify-between gap-3 mb-5">
        <h2 class="text-lg font-bold text-slate-800">Add Hospital Admin User</h2>
        <button id="cancelAddClinicAdminBtn" type="button" class="px-3 py-1.5 rounded-lg text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 cursor-pointer">Cancel</button>
      </div>
      <form id="adminForm" class="space-y-5">
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label class="block text-xs font-semibold text-slate-600 mb-1.5">Full Name<span class="req">*</span></label>
            <input id="aName" placeholder="Clinic Administrator" required class="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-medium" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-600 mb-1.5">Age<span class="req">*</span></label>
            <input id="aAge" type="number" min="18" max="100" value="30" required class="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-medium" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-600 mb-1.5">Sex<span class="req">*</span></label>
            <select id="aSex" required class="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-medium">
              <option value="Male">Male</option>
              <option value="Female">Female</option>
              <option value="Other">Other</option>
            </select>
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-600 mb-1.5">Phone Number<span class="req">*</span></label>
            <input id="aPhone" type="tel" minlength="7" placeholder="10-digit mobile" required class="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-medium" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-600 mb-1.5">Education / Degree<span class="req">*</span></label>
            <input id="aDegree" placeholder="e.g. MBA / B.Sc / Clinic Administrator" required class="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-medium" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-600 mb-1.5">Email</label>
            <input id="aEmail" type="email" placeholder="admin@clinic.com" class="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-medium" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-600 mb-1.5">Password<span class="req">*</span></label>
            <div class="pw-wrap">
              <input id="aPass" type="password" minlength="4" required class="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-medium" />
              <button class="pw-eye" type="button" data-pw-toggle="aPass" aria-label="Toggle password visibility"></button>
            </div>
          </div>
        </div>
        <div class="flex flex-wrap items-center gap-4 pt-1">
          <button type="submit" class="px-6 py-2.5 rounded-xl text-sm font-bold text-white bg-gradient-to-r from-indigo-600 to-violet-500 shadow-sm hover:shadow-md transition-all cursor-pointer">
            Save Admin
          </button>
          <span id="addClinicAdminMsg" class="msg"></span>
        </div>
      </form>
    </section>

    <section id="editAdminCard" class="hidden bg-white/85 backdrop-blur-md rounded-3xl shadow-[0_4px_24px_-4px_rgba(0,0,0,0.06)] border border-white/80 p-6 md:p-8">
      <div class="flex items-center justify-between gap-3 mb-5">
        <h2 id="editAdminTitle" class="text-lg font-bold text-slate-800">Edit Hospital Admin</h2>
        <button id="cancelEditAdminBtn" type="button" class="px-3 py-1.5 rounded-lg text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 cursor-pointer">Cancel</button>
      </div>
      <form id="editAdminForm" class="space-y-5">
        <input id="eAdminId" type="hidden" />
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label class="block text-xs font-semibold text-slate-600 mb-1.5">Full Name<span class="req">*</span></label>
            <input id="eName" required class="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-medium" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-600 mb-1.5">Age<span class="req">*</span></label>
            <input id="eAge" type="number" min="18" max="100" required class="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-medium" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-600 mb-1.5">Sex<span class="req">*</span></label>
            <select id="eSex" required class="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-medium">
              <option value="Male">Male</option>
              <option value="Female">Female</option>
              <option value="Other">Other</option>
            </select>
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-600 mb-1.5">Phone Number<span class="req">*</span></label>
            <input id="ePhone" type="tel" minlength="7" required class="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-medium" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-600 mb-1.5">Education / Degree<span class="req">*</span></label>
            <input id="eDegree" required class="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-medium" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-600 mb-1.5">Email</label>
            <input id="eEmail" type="email" class="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-medium" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-600 mb-1.5">New Password (optional)</label>
            <div class="pw-wrap">
              <input id="ePass" type="password" minlength="4" placeholder="Leave blank to keep current" class="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-medium" />
              <button class="pw-eye" type="button" data-pw-toggle="ePass" aria-label="Toggle password visibility"></button>
            </div>
          </div>
        </div>
        <div class="flex flex-wrap items-center gap-4 pt-1">
          <button type="submit" class="px-6 py-2.5 rounded-xl text-sm font-bold text-white bg-gradient-to-r from-indigo-600 to-violet-500 shadow-sm hover:shadow-md transition-all cursor-pointer">
            Update Admin
          </button>
          <span id="editAdminMsg" class="msg"></span>
        </div>
      </form>
    </section>
  `;

  initPasswordToggles(root);

  $('backToClinicsBtn').addEventListener('click', () => {
    $('addClinicAdminCard').classList.add('hidden');
    $('editAdminCard').classList.add('hidden');
    onBack();
  });

  $('toggleAddClinicAdminBtn').addEventListener('click', () => {
    $('editAdminCard').classList.add('hidden');
    $('addClinicAdminCard').classList.toggle('hidden');
    setMsg($('addClinicAdminMsg'), '');
  });
  $('cancelAddClinicAdminBtn').addEventListener('click', () => $('addClinicAdminCard').classList.add('hidden'));
  $('cancelEditAdminBtn').addEventListener('click', () => $('editAdminCard').classList.add('hidden'));

  $('adminForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await api('/eopd-api/dev/admins', {
        method: 'POST',
        body: JSON.stringify({
          fullName: $('aName').value,
          age: Number($('aAge').value),
          sex: $('aSex').value,
          phoneNumber: $('aPhone').value,
          degree: $('aDegree').value,
          email: $('aEmail').value,
          password: $('aPass').value,
        }),
      });
      $('adminForm').reset();
      $('aAge').value = '30';
      $('addClinicAdminCard').classList.add('hidden');
      setMsg($('adminMsg'), 'Hospital admin added.');
      await reloadState();
    } catch (err) {
      setMsg($('addClinicAdminMsg'), err.message, false);
    }
  });

  $('editAdminForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = $('eAdminId').value;
    if (!id) return;
    try {
      await api(`/eopd-api/dev/admins/${encodeURIComponent(id)}`, {
        method: 'PUT',
        body: JSON.stringify({
          fullName: $('eName').value,
          age: Number($('eAge').value),
          sex: $('eSex').value,
          phoneNumber: $('ePhone').value,
          degree: $('eDegree').value,
          email: $('eEmail').value,
          password: $('ePass').value,
        }),
      });
      $('ePass').value = '';
      $('editAdminCard').classList.add('hidden');
      setMsg($('adminMsg'), 'Hospital admin updated.');
      await reloadState();
    } catch (err) {
      setMsg($('editAdminMsg'), err.message, false);
    }
  });
}

export function setSelectedClinicHeader(clinic) {
  if ($('clinicAdminsHeading')) {
    $('clinicAdminsHeading').textContent = clinic
      ? `Hospital Admin Users — ${clinic.establishmentName}`
      : 'Hospital Admin Users';
  }
}

export function renderClinicAdmins(admins) {
  currentClinicAdmins = admins.map((a) => ({ ...a, id: a.id || `AUTH:${a.username}` }));
  const rows = currentClinicAdmins.map((a) => {
    const statusBadge =
      a.status === 'Active'
        ? 'inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/20'
        : 'inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-600 ring-1 ring-slate-500/20';
    const loginPhone = a.phone && a.phone !== '-' ? a.phone : a.username;
    return `<tr class="hover:bg-slate-50/70 transition-colors">
      <td class="py-3 px-4 font-semibold text-slate-800">${esc(loginPhone)}</td>
      <td class="py-3 px-4 text-slate-700">${esc(a.name)}</td>
      <td class="py-3 px-4 text-slate-500">${esc(a.age ?? 30)} / ${esc(a.sex || 'Male')}</td>
      <td class="py-3 px-4 text-slate-500">${esc(a.degree || '-')}</td>
      <td class="py-3 px-4"><span class="${statusBadge}">${esc(a.status)}</span></td>
      <td class="py-3 px-4 text-right whitespace-nowrap space-x-2">
        <button type="button" data-edit-admin="${esc(a.id)}" class="inline-flex items-center px-3 py-1.5 rounded-lg text-xs font-bold text-amber-700 bg-amber-100 hover:bg-amber-200 transition-colors cursor-pointer">Edit</button>
        <button type="button" data-delete-admin="${esc(a.id)}" class="inline-flex items-center px-3 py-1.5 rounded-lg text-xs font-bold text-rose-700 bg-rose-100 hover:bg-rose-200 transition-colors cursor-pointer">Delete</button>
      </td>
    </tr>`;
  });
  $('usersBody').innerHTML =
    rows.join('') || '<tr><td colspan="6" class="py-6 px-4 text-center text-slate-400">No hospital administrators found.</td></tr>';

  const cards = currentClinicAdmins.map((a) => {
    const statusBadge =
      a.status === 'Active'
        ? 'inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/20'
        : 'inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-600 ring-1 ring-slate-500/20';
    const loginPhone = a.phone && a.phone !== '-' ? a.phone : a.username;
    return `<div class="bg-white border border-slate-200/80 rounded-2xl p-4 space-y-2 shadow-sm">
      <div class="flex justify-between items-center gap-2">
        <strong class="text-slate-800 text-sm">${esc(loginPhone)}</strong>
        <span class="${statusBadge}">${esc(a.status)}</span>
      </div>
      <div class="text-sm font-semibold text-slate-700">${esc(a.name)}</div>
      <div class="text-xs text-slate-500">${esc(a.age ?? 30)} / ${esc(a.sex || 'Male')} · ${esc(a.degree || '-')}</div>
      <div class="flex justify-end gap-2 pt-1">
        <button type="button" data-edit-admin="${esc(a.id)}" class="inline-flex items-center px-3 py-1.5 rounded-lg text-xs font-bold text-amber-700 bg-amber-100 hover:bg-amber-200 cursor-pointer">Edit</button>
        <button type="button" data-delete-admin="${esc(a.id)}" class="inline-flex items-center px-3 py-1.5 rounded-lg text-xs font-bold text-rose-700 bg-rose-100 hover:bg-rose-200 cursor-pointer">Delete</button>
      </div>
    </div>`;
  });
  $('mobileUsers').innerHTML = cards.join('') || '<div class="text-sm text-slate-400">No hospital administrators found.</div>';

  document.querySelectorAll('[data-edit-admin]').forEach((btn) => {
    btn.addEventListener('click', () => openEditClinicAdmin(btn.dataset.editAdmin));
  });
  document.querySelectorAll('[data-delete-admin]').forEach((btn) => {
    btn.addEventListener('click', () => void deleteClinicAdminById(btn.dataset.deleteAdmin));
  });
}
