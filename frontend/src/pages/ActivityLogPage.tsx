import React, { useCallback, useEffect, useState } from 'react';
import { eopdDb } from '../api/eopdDbClient';
import { Activity, RefreshCw } from '../components/Icons';
import { useEopd } from '../context/EopdContext';
import { AuditLogEntry } from '../types/eopd';

const ACTION_BADGE: Record<string, string> = {
  LOGIN: 'flow-badge-DOCTOR',
  LOGOUT: 'flow-badge-FORMS',
  LOGIN_FAILED: 'flow-badge-ALERT',
  PASSWORD_RESET: 'flow-badge-PENDING',
  POST: 'flow-badge-NURSE',
  PUT: 'flow-badge-LAB_TECH',
  DELETE: 'flow-badge-ALERT',
};

export const ActivityLogPage: React.FC = () => {
  const { globalSearch } = useEopd();
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [userFilter, setUserFilter] = useState('ALL');
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [actionFilter, setActionFilter] = useState('ALL');

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await eopdDb.getAuditLogs({ limit: 300 });
      setLogs(res.auditLogs || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load activity logs.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadLogs();
  }, [loadLogs]);

  const distinctUsers = Array.from(new Set(logs.map((l) => l.actor_username))).sort();
  const distinctRoles = Array.from(new Set(logs.map((l) => l.actor_role))).sort();
  const distinctActions = Array.from(new Set(logs.map((l) => l.action))).sort();

  const q = globalSearch.trim().toLowerCase();
  const filtered = logs.filter((l) => {
    if (userFilter !== 'ALL' && l.actor_username !== userFilter) return false;
    if (roleFilter !== 'ALL' && l.actor_role !== roleFilter) return false;
    if (actionFilter !== 'ALL' && l.action !== actionFilter) return false;
    if (!q) return true;
    return `${l.actor_username} ${l.actor_role} ${l.action} ${l.entity_type} ${l.entity_id} ${l.ip_address}`
      .toLowerCase()
      .includes(q);
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 18, display: 'flex', alignItems: 'center', gap: 8 }}>
              <Activity size={18} /> User Activity Logs
            </h2>
            <p style={{ margin: '4px 0 0', fontSize: 12.5, color: 'var(--text-secondary)' }}>
              Tracks user sign-ins, sign-outs, and all create/update/delete operations.
            </p>
          </div>
          <button className="btn btn-sm btn-primary" onClick={() => void loadLogs()} disabled={loading}>
            <RefreshCw size={13} /> {loading ? 'Loading...' : 'Refresh'}
          </button>
        </div>

        <div className="form-grid" style={{ marginBottom: 12 }}>
          <div className="field">
            <label>User</label>
            <select value={userFilter} onChange={(e) => setUserFilter(e.target.value)}>
              <option value="ALL">All Users ({distinctUsers.length})</option>
              {distinctUsers.map((u) => (
                <option key={u} value={u}>{u}</option>
              ))}
            </select>
          </div>
          <div className="field">
            <label>Role</label>
            <select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)}>
              <option value="ALL">All Roles</option>
              {distinctRoles.map((r) => (
                <option key={r} value={r}>{r}</option>
              ))}
            </select>
          </div>
          <div className="field">
            <label>Action</label>
            <select value={actionFilter} onChange={(e) => setActionFilter(e.target.value)}>
              <option value="ALL">All Actions</option>
              {distinctActions.map((a) => (
                <option key={a} value={a}>{a}</option>
              ))}
            </select>
          </div>
        </div>

        {error && (
          <div className="badge flow-badge-ALERT" style={{ padding: '8px 12px', borderRadius: 8, marginBottom: 10 }}>
            {error}
          </div>
        )}

        <div style={{ overflowX: 'auto' }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Time</th>
                <th>User</th>
                <th>Role</th>
                <th>Action</th>
                <th>Endpoint</th>
                <th>Record ID</th>
                <th>IP Address</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((log) => (
                <tr key={log.id}>
                  <td style={{ fontSize: 12, whiteSpace: 'nowrap' }}>
                    {new Date(log.created_at).toLocaleString()}
                  </td>
                  <td style={{ fontWeight: 700 }}>{log.actor_username}</td>
                  <td>
                    <span className="badge">{log.actor_role}</span>
                  </td>
                  <td>
                    <span className={`badge ${ACTION_BADGE[log.action] || 'flow-badge-FORMS'}`}>
                      {log.action}
                    </span>
                  </td>
                  <td style={{ fontFamily: 'monospace', fontSize: 12 }}>{log.entity_type}</td>
                  <td style={{ fontFamily: 'monospace', fontSize: 12 }}>{log.entity_id}</td>
                  <td style={{ fontSize: 12, color: 'var(--text-muted)' }}>{log.ip_address || '-'}</td>
                </tr>
              ))}
              {!loading && filtered.length === 0 && (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>
                    No activity logs found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
