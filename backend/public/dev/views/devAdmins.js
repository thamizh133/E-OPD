import { $, api, esc, initPasswordToggles, setMsg } from '../api.js';

let currentDevAdmins = [];
let reloadState = async () => {};

function openEditDevAdmin(id) {
  const d = currentDevAdmins.find((item) => item.id === id);
  if (!d) return;
  $('edaId').value = d.id;
  $('editDevAdminTitle').textContent = `Edit Dev Admin — ${d.name}`;
  $('edaName').value = d.name || '';
  $('edaAge').value = String(d.age ?? 30);
  $('edaSex').value = ['Male', 'Female', 'Other'].includes(d.sex) ? d.sex : 'Male';
  $('edaPhone').value = d.phone || '';
  $('edaDegree').value = d.degree || '';
  $('edaEmail').value = d.email || '';
  $('edaPass').value = '';
  setMsg($('editDevAdminMsg'), '');
  $('addDevAdminCard').classList.add('hidden');
  $('editDevAdminCard').classList.remove('hidden');
  $('editDevAdminCard').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

async function deleteDevAdminById(id) {
  const d = currentDevAdmins.find((item) => item.id === id);
  if (!window.confirm(`Delete dev-admin ${d ? `${d.name} (${d.phone})` : id}?`)) return;
  try {
    await api(`/eopd-api/dev/dev-admins/${encodeURIComponent(id)}`, { method: 'DELETE' });
    setMsg($('devAdminMsg'), 'Dev admin deleted.');
    await reloadState();
  } catch (err) {
    setMsg($('devAdminMsg'), err.message, false);
  }
}

export function mountDevAdmins(onReload) {
  reloadState = onReload;
  const root = $('tab-dev-admins');
  root.innerHTML = `
    <div class="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 class="text-3xl font-black text-slate-800 tracking-tight">Dev Admins (Site Users)</h1>
        <p class="mt-1.5 text-slate-500 font-medium">Outer administrators who can sign in to this Dev Admin Console.</p>
      </div>
      <button id="toggleAddDevAdminBtn" type="button" class="px-5 py-2.5 rounded-xl text-sm font-bold text-white bg-gradient-to-r from-indigo-600 to-violet-500 hover:from-indigo-500 hover:to-violet-400 shadow-sm hover:shadow-md transition-all cursor-pointer">
        + Add Dev Admin
      </button>
    </div>

    <div id="devAdminMsg" class="msg"></div>

    <section class="bg-white/75 backdrop-blur-md rounded-3xl shadow-[0_4px_24px_-4px_rgba(0,0,0,0.05)] border border-white/80 p-6 md:p-8">
      <div class="hidden md:block overflow-x-auto rounded-2xl border border-slate-200/70 bg-white">
        <table class="w-full text-left border-collapse">
          <thead>
            <tr class="bg-slate-50/90 text-slate-500 text-xs uppercase tracking-wider font-semibold border-b border-slate-200/70">
              <th class="py-3 px-4">Login Phone / ID</th>
              <th class="py-3 px-4">Name</th>
              <th class="py-3 px-4">Age / Sex</th>
              <th class="py-3 px-4">Education</th>
              <th class="py-3 px-4">Status</th>
              <th class="py-3 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody id="devAdminsBody" class="divide-y divide-slate-100 text-sm"></tbody>
        </table>
      </div>
      <div id="mobileDevAdmins" class="grid gap-3 md:hidden"></div>
    </section>

    <section id="addDevAdminCard" class="hidden bg-white/85 backdrop-blur-md rounded-3xl shadow-[0_4px_24px_-4px_rgba(0,0,0,0.06)] border border-white/80 p-6 md:p-8">
      <div class="flex items-center justify-between gap-3 mb-5">
        <h2 class="text-lg font-bold text-slate-800">Add Dev Admin</h2>
        <button id="cancelAddDevAdminBtn" type="button" class="px-3 py-1.5 rounded-lg text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 cursor-pointer">Cancel</button>
      </div>
      <form id="devAdminForm" class="space-y-5">
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label class="block text-xs font-semibold text-slate-600 mb-1.5">Full Name<span class="req">*</span></label>
            <input id="daName" placeholder="Dev Administrator" required class="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-medium" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-600 mb-1.5">Age<span class="req">*</span></label>
            <input id="daAge" type="number" min="18" max="100" value="30" required class="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-medium" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-600 mb-1.5">Sex<span class="req">*</span></label>
            <select id="daSex" required class="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-medium">
              <option value="Male">Male</option>
              <option value="Female">Female</option>
              <option value="Other">Other</option>
            </select>
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-600 mb-1.5">Phone Number<span class="req">*</span></label>
            <input id="daPhone" type="tel" minlength="7" placeholder="10-digit mobile" required class="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-medium" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-600 mb-1.5">Education / Degree<span class="req">*</span></label>
            <input id="daDegree" placeholder="e.g. B.Tech / MCA" required class="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-medium" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-600 mb-1.5">Email</label>
            <input id="daEmail" type="email" placeholder="dev@clinic.com" class="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-medium" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-600 mb-1.5">Password<span class="req">*</span></label>
            <div class="pw-wrap">
              <input id="daPass" type="password" minlength="4" required class="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-medium" />
              <button class="pw-eye" type="button" data-pw-toggle="daPass" aria-label="Toggle password visibility"></button>
            </div>
          </div>
        </div>
        <div class="flex flex-wrap items-center gap-4 pt-1">
          <button type="submit" class="px-6 py-2.5 rounded-xl text-sm font-bold text-white bg-gradient-to-r from-indigo-600 to-violet-500 shadow-sm hover:shadow-md transition-all cursor-pointer">
            Save Dev Admin
          </button>
          <span id="addDevAdminMsg" class="msg"></span>
        </div>
      </form>
    </section>

    <section id="editDevAdminCard" class="hidden bg-white/85 backdrop-blur-md rounded-3xl shadow-[0_4px_24px_-4px_rgba(0,0,0,0.06)] border border-white/80 p-6 md:p-8">
      <div class="flex items-center justify-between gap-3 mb-5">
        <h2 id="editDevAdminTitle" class="text-lg font-bold text-slate-800">Edit Dev Admin</h2>
        <button id="cancelEditDevAdminBtn" type="button" class="px-3 py-1.5 rounded-lg text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 cursor-pointer">Cancel</button>
      </div>
      <form id="editDevAdminForm" class="space-y-5">
        <input id="edaId" type="hidden" />
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label class="block text-xs font-semibold text-slate-600 mb-1.5">Full Name<span class="req">*</span></label>
            <input id="edaName" required class="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-medium" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-600 mb-1.5">Age<span class="req">*</span></label>
            <input id="edaAge" type="number" min="18" max="100" required class="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-medium" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-600 mb-1.5">Sex<span class="req">*</span></label>
            <select id="edaSex" required class="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-medium">
              <option value="Male">Male</option>
              <option value="Female">Female</option>
              <option value="Other">Other</option>
            </select>
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-600 mb-1.5">Phone Number<span class="req">*</span></label>
            <input id="edaPhone" type="tel" minlength="7" required class="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-medium" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-600 mb-1.5">Education / Degree<span class="req">*</span></label>
            <input id="edaDegree" required class="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-medium" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-600 mb-1.5">Email</label>
            <input id="edaEmail" type="email" class="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-medium" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-600 mb-1.5">New Password (optional)</label>
            <div class="pw-wrap">
              <input id="edaPass" type="password" minlength="4" placeholder="Leave blank to keep current" class="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-medium" />
              <button class="pw-eye" type="button" data-pw-toggle="edaPass" aria-label="Toggle password visibility"></button>
            </div>
          </div>
        </div>
        <div class="flex flex-wrap items-center gap-4 pt-1">
          <button type="submit" class="px-6 py-2.5 rounded-xl text-sm font-bold text-white bg-gradient-to-r from-indigo-600 to-violet-500 shadow-sm hover:shadow-md transition-all cursor-pointer">
            Update Dev Admin
          </button>
          <span id="editDevAdminMsg" class="msg"></span>
        </div>
      </form>
    </section>
  `;

  initPasswordToggles(root);

  $('toggleAddDevAdminBtn').addEventListener('click', () => {
    $('editDevAdminCard').classList.add('hidden');
    $('addDevAdminCard').classList.toggle('hidden');
    setMsg($('addDevAdminMsg'), '');
  });
  $('cancelAddDevAdminBtn').addEventListener('click', () => $('addDevAdminCard').classList.add('hidden'));
  $('cancelEditDevAdminBtn').addEventListener('click', () => $('editDevAdminCard').classList.add('hidden'));

  $('devAdminForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await api('/eopd-api/dev/dev-admins', {
        method: 'POST',
        body: JSON.stringify({
          fullName: $('daName').value,
          age: Number($('daAge').value),
          sex: $('daSex').value,
          phoneNumber: $('daPhone').value,
          degree: $('daDegree').value,
          email: $('daEmail').value,
          password: $('daPass').value,
        }),
      });
      $('devAdminForm').reset();
      $('daAge').value = '30';
      $('addDevAdminCard').classList.add('hidden');
      setMsg($('devAdminMsg'), 'Dev admin added.');
      await reloadState();
    } catch (err) {
      setMsg($('addDevAdminMsg'), err.message, false);
    }
  });

  $('editDevAdminForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = $('edaId').value;
    if (!id) return;
    try {
      await api(`/eopd-api/dev/dev-admins/${encodeURIComponent(id)}`, {
        method: 'PUT',
        body: JSON.stringify({
          fullName: $('edaName').value,
          age: Number($('edaAge').value),
          sex: $('edaSex').value,
          phoneNumber: $('edaPhone').value,
          degree: $('edaDegree').value,
          email: $('edaEmail').value,
          password: $('edaPass').value,
        }),
      });
      $('edaPass').value = '';
      $('editDevAdminCard').classList.add('hidden');
      setMsg($('devAdminMsg'), 'Dev admin updated.');
      await reloadState();
    } catch (err) {
      setMsg($('editDevAdminMsg'), err.message, false);
    }
  });
}

export function renderDevAdmins(devAdmins, rootUsername) {
  currentDevAdmins = devAdmins;
  const activeBadge =
    'inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/20';

  const rootRow = `<tr class="bg-slate-50/40">
    <td class="py-3 px-4 font-semibold text-slate-800">${esc(rootUsername || 'devadmin')}</td>
    <td class="py-3 px-4 text-slate-700">Root Dev Admin (Env)</td>
    <td class="py-3 px-4 text-slate-400">-</td>
    <td class="py-3 px-4 text-slate-400">System Root</td>
    <td class="py-3 px-4"><span class="${activeBadge}">Active</span></td>
    <td class="py-3 px-4 text-right text-xs text-slate-400 font-medium">Env Managed</td>
  </tr>`;

  const rows = devAdmins.map(
    (d) => `<tr class="hover:bg-slate-50/70 transition-colors">
      <td class="py-3 px-4 font-semibold text-slate-800">${esc(d.phone)}</td>
      <td class="py-3 px-4 text-slate-700">${esc(d.name)}</td>
      <td class="py-3 px-4 text-slate-500">${esc(d.age)} / ${esc(d.sex)}</td>
      <td class="py-3 px-4 text-slate-500">${esc(d.degree)}</td>
      <td class="py-3 px-4"><span class="${activeBadge}">${esc(d.status)}</span></td>
      <td class="py-3 px-4 text-right whitespace-nowrap space-x-2">
        <button type="button" data-edit-devadmin="${esc(d.id)}" class="inline-flex items-center px-3 py-1.5 rounded-lg text-xs font-bold text-amber-700 bg-amber-100 hover:bg-amber-200 transition-colors cursor-pointer">Edit</button>
        <button type="button" data-delete-devadmin="${esc(d.id)}" class="inline-flex items-center px-3 py-1.5 rounded-lg text-xs font-bold text-rose-700 bg-rose-100 hover:bg-rose-200 transition-colors cursor-pointer">Delete</button>
      </td>
    </tr>`
  );
  $('devAdminsBody').innerHTML = [rootRow, ...rows].join('');

  const rootCard = `<div class="bg-white border border-slate-200/80 rounded-2xl p-4 space-y-1.5 shadow-sm">
    <div class="flex justify-between items-center gap-2">
      <strong class="text-slate-800 text-sm">${esc(rootUsername || 'devadmin')}</strong>
      <span class="${activeBadge}">Active</span>
    </div>
    <div class="text-sm font-semibold text-slate-700">Root Dev Admin (Env)</div>
    <div class="text-xs text-slate-400">Env Managed</div>
  </div>`;

  const cards = devAdmins.map(
    (d) => `<div class="bg-white border border-slate-200/80 rounded-2xl p-4 space-y-2 shadow-sm">
      <div class="flex justify-between items-center gap-2">
        <strong class="text-slate-800 text-sm">${esc(d.phone)}</strong>
        <span class="${activeBadge}">${esc(d.status)}</span>
      </div>
      <div class="text-sm font-semibold text-slate-700">${esc(d.name)}</div>
      <div class="text-xs text-slate-500">${esc(d.age)} / ${esc(d.sex)} · ${esc(d.degree)}</div>
      <div class="flex justify-end gap-2 pt-1">
        <button type="button" data-edit-devadmin="${esc(d.id)}" class="inline-flex items-center px-3 py-1.5 rounded-lg text-xs font-bold text-amber-700 bg-amber-100 hover:bg-amber-200 cursor-pointer">Edit</button>
        <button type="button" data-delete-devadmin="${esc(d.id)}" class="inline-flex items-center px-3 py-1.5 rounded-lg text-xs font-bold text-rose-700 bg-rose-100 hover:bg-rose-200 cursor-pointer">Delete</button>
      </div>
    </div>`
  );
  $('mobileDevAdmins').innerHTML = [rootCard, ...cards].join('');

  document.querySelectorAll('[data-edit-devadmin]').forEach((btn) => {
    btn.addEventListener('click', () => openEditDevAdmin(btn.dataset.editDevadmin));
  });
  document.querySelectorAll('[data-delete-devadmin]').forEach((btn) => {
    btn.addEventListener('click', () => void deleteDevAdminById(btn.dataset.deleteDevadmin));
  });
}
