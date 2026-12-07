import { $, api, esc, setMsg } from '../api.js';

let currentClinics = [];
let reloadState = async () => {};
let openManageUsers = () => {};

function populateClinicForm(c) {
  $('cId').value = c?.id || `CLINIC-${Date.now()}`;
  $('cOwner').value = c?.name || '';
  $('cName').value = c?.establishmentName || '';
  $('cReg').value = c?.establishmentRegNumber || '';
  $('cPhone').value = c?.contactNumber || '';
  $('cAddr').value = c?.address || '';
  $('cDin').value = c?.pharmacyDIN || '';
  $('cGstin').value = c?.gstin || '';
  $('cBeds').value = String(c?.bedCount ?? 0);
  $('cStatus').value = c?.approvalStatus || 'Approved';
  $('cPharm').value = String(Boolean(c?.hasPharmacy));
  $('cLab').value = String(Boolean(c?.hasLab));
  $('cWaste').value = c?.disposalFacilitatorName || '';
}

export function mountClinics({ onReload, onManageUsers }) {
  reloadState = onReload;
  openManageUsers = onManageUsers;
  const root = $('tab-clinic');
  root.innerHTML = `
    <div class="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 class="text-3xl font-black text-slate-800 tracking-tight">Clinics</h1>
        <p class="mt-1.5 text-slate-500 font-medium">Manage clinic establishments and open user management for each clinic.</p>
      </div>
      <button id="toggleAddClinicBtn" type="button" class="px-5 py-2.5 rounded-xl text-sm font-bold text-white bg-gradient-to-r from-indigo-600 to-violet-500 hover:from-indigo-500 hover:to-violet-400 shadow-sm hover:shadow-md transition-all cursor-pointer">
        + Add Clinic
      </button>
    </div>

    <div id="clinicListMsg" class="msg"></div>

    <section class="bg-white/75 backdrop-blur-md rounded-3xl shadow-[0_4px_24px_-4px_rgba(0,0,0,0.05)] border border-white/80 p-6 md:p-8">
      <div class="hidden md:block overflow-x-auto rounded-2xl border border-slate-200/70 bg-white">
        <table class="w-full text-left border-collapse">
          <thead>
            <tr class="bg-slate-50/90 text-slate-500 text-xs uppercase tracking-wider font-semibold border-b border-slate-200/70">
              <th class="py-3 px-4">Establishment</th>
              <th class="py-3 px-4">Owner</th>
              <th class="py-3 px-4">Contact</th>
              <th class="py-3 px-4">Reg No.</th>
              <th class="py-3 px-4">Status</th>
              <th class="py-3 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody id="clinicsBody" class="divide-y divide-slate-100 text-sm"></tbody>
        </table>
      </div>
      <div id="mobileClinics" class="grid gap-3 md:hidden"></div>
    </section>

    <section id="clinicFormCard" class="hidden bg-white/85 backdrop-blur-md rounded-3xl shadow-[0_4px_24px_-4px_rgba(0,0,0,0.06)] border border-white/80 p-6 md:p-8">
      <div class="flex items-center justify-between gap-3 mb-5">
        <h2 id="clinicFormTitle" class="text-lg font-bold text-slate-800">Clinic Registration</h2>
        <button id="cancelClinicFormBtn" type="button" class="px-3 py-1.5 rounded-lg text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 cursor-pointer">Cancel</button>
      </div>
      <form id="clinicForm" class="space-y-6">
        <input id="cId" type="hidden" value="CLINIC-1" />
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label class="block text-xs font-semibold text-slate-600 mb-1.5">Owner / Applicant Name<span class="req">*</span></label>
            <input id="cOwner" required class="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-medium" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-600 mb-1.5">Establishment Name<span class="req">*</span></label>
            <input id="cName" required class="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-medium" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-600 mb-1.5">Registration Number<span class="req">*</span></label>
            <input id="cReg" required class="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-medium" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-600 mb-1.5">Contact Number<span class="req">*</span></label>
            <input id="cPhone" type="tel" minlength="7" required class="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-medium" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-600 mb-1.5">Address</label>
            <input id="cAddr" class="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-medium" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-600 mb-1.5">Pharmacy DIN</label>
            <input id="cDin" class="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-medium" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-600 mb-1.5">GSTIN</label>
            <input id="cGstin" class="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-medium" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-600 mb-1.5">Bed Count</label>
            <input id="cBeds" type="number" min="0" value="0" class="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-medium" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-600 mb-1.5">Approval Status</label>
            <select id="cStatus" class="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-medium">
              <option value="Approved">Approved</option>
              <option value="Pending">Pending</option>
            </select>
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-600 mb-1.5">Pharmacy Facility</label>
            <select id="cPharm" class="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-medium">
              <option value="true">Yes</option>
              <option value="false">No</option>
            </select>
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-600 mb-1.5">Lab Facility</label>
            <select id="cLab" class="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-medium">
              <option value="true">Yes</option>
              <option value="false">No</option>
            </select>
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-600 mb-1.5">Bio-Waste Facilitator</label>
            <input id="cWaste" class="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-medium" />
          </div>
        </div>
        <div class="flex flex-wrap items-center gap-4 pt-2">
          <button type="submit" class="px-6 py-2.5 rounded-xl text-sm font-bold text-white bg-gradient-to-r from-indigo-600 to-violet-500 shadow-sm hover:shadow-md transition-all cursor-pointer">
            Save Clinic
          </button>
          <span id="clinicMsg" class="msg"></span>
        </div>
      </form>
    </section>
  `;

  $('toggleAddClinicBtn').addEventListener('click', () => {
    $('clinicFormTitle').textContent = 'Add Clinic';
    populateClinicForm(null);
    setMsg($('clinicMsg'), '');
    $('clinicFormCard').classList.toggle('hidden');
  });
  $('cancelClinicFormBtn').addEventListener('click', () => $('clinicFormCard').classList.add('hidden'));

  $('clinicForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await api('/eopd-api/dev/clinic', {
        method: 'PUT',
        body: JSON.stringify({
          id: $('cId').value || 'CLINIC-1',
          name: $('cOwner').value,
          establishmentName: $('cName').value,
          establishmentRegNumber: $('cReg').value,
          contactNumber: $('cPhone').value,
          address: $('cAddr').value,
          pharmacyDIN: $('cDin').value,
          gstin: $('cGstin').value,
          bedCount: Number($('cBeds').value || 0),
          approvalStatus: $('cStatus').value,
          hasPharmacy: $('cPharm').value === 'true',
          hasLab: $('cLab').value === 'true',
          bioWasteOpted: Boolean($('cWaste').value.trim()),
          disposalFacilitatorName: $('cWaste').value,
        }),
      });
      $('clinicFormCard').classList.add('hidden');
      setMsg($('clinicListMsg'), 'Clinic saved.');
      await reloadState();
    } catch (err) {
      setMsg($('clinicMsg'), err.message, false);
    }
  });
}

export function renderClinics(clinics) {
  currentClinics = clinics;
  const rows = clinics.map((c) => {
    const statusBadge =
      c.approvalStatus === 'Approved'
        ? 'inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/20'
        : 'inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-700';
    return `<tr class="hover:bg-slate-50/70 transition-colors">
      <td class="py-3 px-4 font-semibold text-slate-800">${esc(c.establishmentName)}</td>
      <td class="py-3 px-4 text-slate-700">${esc(c.name)}</td>
      <td class="py-3 px-4 text-slate-500">${esc(c.contactNumber || '-')}</td>
      <td class="py-3 px-4 text-slate-500">${esc(c.establishmentRegNumber || '-')}</td>
      <td class="py-3 px-4"><span class="${statusBadge}">${esc(c.approvalStatus || 'Pending')}</span></td>
      <td class="py-3 px-4 text-right whitespace-nowrap space-x-2">
        <button type="button" data-manage-clinic="${esc(c.id)}" class="inline-flex items-center px-3 py-1.5 rounded-lg text-xs font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 ring-1 ring-indigo-600/20 transition-colors cursor-pointer">Manage Users</button>
        <button type="button" data-edit-clinic="${esc(c.id)}" class="inline-flex items-center px-3 py-1.5 rounded-lg text-xs font-bold text-amber-700 bg-amber-100 hover:bg-amber-200 transition-colors cursor-pointer">Edit</button>
      </td>
    </tr>`;
  });
  $('clinicsBody').innerHTML =
    rows.join('') || '<tr><td colspan="6" class="py-6 px-4 text-center text-slate-400">No clinics found. Click + Add Clinic to register one.</td></tr>';

  const cards = clinics.map(
    (c) => `<div class="bg-white border border-slate-200/80 rounded-2xl p-4 space-y-2 shadow-sm">
      <div class="flex justify-between items-center gap-2">
        <strong class="text-slate-800 text-sm">${esc(c.establishmentName)}</strong>
        <span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700">${esc(c.approvalStatus || 'Pending')}</span>
      </div>
      <div class="text-xs text-slate-500">${esc(c.name)} · ${esc(c.contactNumber || '-')}</div>
      <div class="flex justify-end gap-2 pt-1">
        <button type="button" data-manage-clinic="${esc(c.id)}" class="inline-flex items-center px-3 py-1.5 rounded-lg text-xs font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 cursor-pointer">Manage Users</button>
        <button type="button" data-edit-clinic="${esc(c.id)}" class="inline-flex items-center px-3 py-1.5 rounded-lg text-xs font-bold text-amber-700 bg-amber-100 hover:bg-amber-200 cursor-pointer">Edit</button>
      </div>
    </div>`
  );
  $('mobileClinics').innerHTML = cards.join('') || '<div class="text-sm text-slate-400">No clinics found.</div>';

  document.querySelectorAll('[data-edit-clinic]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const clinic = currentClinics.find((item) => item.id === btn.dataset.editClinic);
      if (!clinic) return;
      $('clinicFormTitle').textContent = `Edit Clinic — ${clinic.establishmentName}`;
      populateClinicForm(clinic);
      setMsg($('clinicMsg'), '');
      $('clinicFormCard').classList.remove('hidden');
      $('clinicFormCard').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
  });

  document.querySelectorAll('[data-manage-clinic]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const clinic = currentClinics.find((item) => item.id === btn.dataset.manageClinic);
      if (clinic) openManageUsers(clinic);
    });
  });
}
