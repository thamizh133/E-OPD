const $ = (id) => document.getElementById(id);

const EYE_SVG = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>';
const EYE_OFF_SVG = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><line x1="2" x2="22" y1="2" y2="22"/></svg>';

document.querySelectorAll('[data-pw-toggle]').forEach((btn) => {
  btn.innerHTML = EYE_SVG;
  btn.addEventListener('click', () => {
    const input = $(btn.dataset.pwToggle);
    if (!input) return;
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    btn.innerHTML = show ? EYE_OFF_SVG : EYE_SVG;
  });
});

function setMsg(el, text, ok = true) {
  el.textContent = text;
  el.className = `msg ${ok ? 'ok' : 'err'}`;
}

async function api(path, opts = {}) {
  const res = await fetch(path, {
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) },
    ...opts,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

function switchTab(name) {
  ['overview', 'clinic', 'admins'].forEach((t) => {
    const el = $(`tab-${t}`);
    if (el) el.classList.toggle('hidden', t !== name);
  });
  document.querySelectorAll('.nav-tab[data-tab]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tab === name);
  });
}

function populateClinic(c) {
  if (!c) return;
  $('cOwner').value = c.name || '';
  $('cName').value = c.establishmentName || '';
  $('cReg').value = c.establishmentRegNumber || '';
  $('cPhone').value = c.contactNumber || '';
  $('cAddr').value = c.address || '';
  $('cDin').value = c.pharmacyDIN || '';
  $('cGstin').value = c.gstin || '';
  $('cBeds').value = String(c.bedCount ?? 0);
  $('cStatus').value = c.approvalStatus || 'Approved';
  $('cPharm').value = String(Boolean(c.hasPharmacy));
  $('cLab').value = String(Boolean(c.hasLab));
  $('cWaste').value = c.disposalFacilitatorName || '';
}

function renderState(state) {
  populateClinic(state.clinic);
  if (state.clinic) {
    $('tileClinicSub').textContent = `${state.clinic.establishmentName} · ${state.clinic.approvalStatus}`;
  }
  const admins = state.admins || [];
  $('tileAdminSub').textContent = `${admins.length} administrator(s) configured`;
  $('tileStatusSub').textContent = `${state.staffCount || 0} total staff profile(s)`;

  const rows = admins.map((a) => {
    const statusClass = a.status === 'Active' ? 'pill-active' : 'pill-muted';
    return `<tr>
      <td><strong>${a.username}</strong></td>
      <td>${a.name}</td>
      <td>${a.phone || '-'}</td>
      <td><span class="pill pill-admin">Administrator</span></td>
      <td><span class="pill ${statusClass}">${a.status}</span></td>
    </tr>`;
  });
  $('usersBody').innerHTML = rows.join('') || '<tr><td colspan="5">No administrators found.</td></tr>';

  const cards = admins.map((a) => {
    const statusClass = a.status === 'Active' ? 'pill-active' : 'pill-muted';
    return `<div class="mobile-user-card">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
        <strong>${a.username}</strong>
        <span class="pill ${statusClass}">${a.status}</span>
      </div>
      <div style="font-size:13.5px;font-weight:600;">${a.name}</div>
      <div style="font-size:12.5px;color:#64748b;">Phone: ${a.phone || '-'}</div>
      <div><span class="pill pill-admin">Administrator</span></div>
    </div>`;
  });
  $('mobileUsers').innerHTML = cards.join('') || '<div style="font-size:13px;color:#64748b;">No administrators found.</div>';
}

async function loadState() {
  try {
    const state = await api('/eopd-api/dev/state');
    $('loginView').classList.add('hidden');
    $('topbar').classList.remove('hidden');
    $('portalView').classList.remove('hidden');
    renderState(state);
  } catch {
    $('loginView').classList.remove('hidden');
    $('topbar').classList.add('hidden');
    $('portalView').classList.add('hidden');
  }
}

document.querySelectorAll('.nav-tab[data-tab]').forEach((btn) => {
  btn.addEventListener('click', () => switchTab(btn.dataset.tab));
});

document.querySelectorAll('[data-goto]').forEach((btn) => {
  btn.addEventListener('click', () => switchTab(btn.dataset.goto));
});

$('loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    await api('/eopd-api/dev/login', {
      method: 'POST',
      body: JSON.stringify({ username: $('devUser').value, password: $('devPass').value }),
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

$('clinicForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    await api('/eopd-api/dev/clinic', {
      method: 'PUT',
      body: JSON.stringify({
        id: 'CLINIC-1',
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
    setMsg($('clinicMsg'), 'Saved.');
    await loadState();
  } catch (err) {
    setMsg($('clinicMsg'), err.message, false);
  }
});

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
        username: $('aUser').value,
        password: $('aPass').value,
      }),
    });
    $('aPass').value = '';
    setMsg($('adminMsg'), 'Saved.');
    await loadState();
  } catch (err) {
    setMsg($('adminMsg'), err.message, false);
  }
});

void loadState();
