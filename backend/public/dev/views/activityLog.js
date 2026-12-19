import { $, api, esc, formatTs } from '../api.js';

function actionBadgeClass(action) {
  const a = String(action || '');
  if (a.includes('DELETE') || a.includes('FAILED')) {
    return 'inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-100 text-rose-700';
  }
  if (a.includes('CREATE') || a === 'DEV_LOGIN') {
    return 'inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/20';
  }
  if (a.includes('UPDATE')) {
    return 'inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700 ring-1 ring-indigo-600/20';
  }
  return 'inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-600 ring-1 ring-slate-500/20';
}

export function mountActivityLog() {
  $('tab-activity').innerHTML = `
    <div class="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 class="text-3xl font-black text-slate-800 tracking-tight">Dev Activity Log</h1>
        <p class="mt-1.5 text-slate-500 font-medium">Audit trail of developer console logins, clinic updates, and admin provisioning.</p>
      </div>
      <button id="refreshActivityBtn" type="button" class="px-4 py-2 rounded-xl text-xs font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 ring-1 ring-indigo-600/20 transition-colors cursor-pointer">
        Refresh Logs
      </button>
    </div>

    <section class="bg-white/75 backdrop-blur-md rounded-3xl shadow-[0_4px_24px_-4px_rgba(0,0,0,0.05)] border border-white/80 p-6 md:p-8">
      <div class="hidden md:block overflow-x-auto rounded-2xl border border-slate-200/70 bg-white">
        <table class="w-full text-left border-collapse">
          <thead>
            <tr class="bg-slate-50/90 text-slate-500 text-xs uppercase tracking-wider font-semibold border-b border-slate-200/70">
              <th class="py-3 px-4">Timestamp</th>
              <th class="py-3 px-4">Actor</th>
              <th class="py-3 px-4">Action</th>
              <th class="py-3 px-4">Target</th>
              <th class="py-3 px-4">Details</th>
              <th class="py-3 px-4">IP</th>
            </tr>
          </thead>
          <tbody id="activityBody" class="divide-y divide-slate-100 text-sm"></tbody>
        </table>
      </div>
      <div id="mobileActivity" class="grid gap-3 md:hidden"></div>
    </section>
  `;

  $('refreshActivityBtn').addEventListener('click', async () => {
    try {
      const data = await api('/eopd-api/dev/activity-logs');
      renderActivityLogs(data.logs || []);
    } catch {
      // ignore
    }
  });
}

export function renderActivityLogs(logs) {
  if ($('tileActivitySub')) {
    $('tileActivitySub').textContent = `${logs.length} recent dev-admin event(s)`;
  }
  const rows = logs.map(
    (l) => `<tr class="hover:bg-slate-50/70 transition-colors">
      <td class="py-3 px-4 text-xs text-slate-500 whitespace-nowrap">${esc(formatTs(l.created_at))}</td>
      <td class="py-3 px-4 font-semibold text-slate-800">${esc(l.actor_username)}</td>
      <td class="py-3 px-4"><span class="${actionBadgeClass(l.action)}">${esc(l.action)}</span></td>
      <td class="py-3 px-4 text-xs text-slate-500">${esc(l.entity_id || '-')}</td>
      <td class="py-3 px-4 text-slate-700">${esc(l.details || l.entity_type || '-')}</td>
      <td class="py-3 px-4 text-xs text-slate-400">${esc(l.ip_address || '-')}</td>
    </tr>`
  );
  $('activityBody').innerHTML =
    rows.join('') || '<tr><td colspan="6" class="py-6 px-4 text-center text-slate-400">No dev-admin activity recorded yet.</td></tr>';

  const cards = logs.map(
    (l) => `<div class="bg-white border border-slate-200/80 rounded-2xl p-4 space-y-1.5 shadow-sm">
      <div class="flex justify-between items-center gap-2">
        <strong class="text-slate-800 text-xs">${esc(l.actor_username)}</strong>
        <span class="${actionBadgeClass(l.action)}">${esc(l.action)}</span>
      </div>
      <div class="text-sm font-medium text-slate-700">${esc(l.details || l.entity_type || '-')}</div>
      <div class="text-xs text-slate-400">${esc(formatTs(l.created_at))} · ${esc(l.entity_id || '-')}</div>
    </div>`
  );
  $('mobileActivity').innerHTML = cards.join('') || '<div class="text-sm text-slate-400">No dev-admin activity recorded yet.</div>';
}
