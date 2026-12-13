import React, { useEffect, useMemo, useState } from 'react';
import { Activity, FileText, HeartPulse, Plus, Search, Trash2 } from '../components/Icons';
import { useConfirm } from '../components/ConfirmDialog';
import { SearchableSelect } from '../components/SearchableSelect';
import { VitalsDataPoint, VitalsTimeSeriesChart } from '../components/VitalsTimeSeriesChart';
import { useEopd } from '../context/EopdContext';
import { canCreate, canDelete, ROLE_META } from '../data/rbac';
import { canActorEditRecord, canDoctorAttendVisit, isVisitAttended } from '../utils/clinical';
import { ClinicalNoteEntry, ClinicalNoteType } from '../types/eopd';

const NOTE_TYPE_LABELS: Record<ClinicalNoteType, string> = {
  DOCTOR_PROGRESS: 'Doctor Progress Note (SOAP)',
  NURSE_FOLLOWUP: 'Nurse Follow-Up Note',
  VITALS_CHECK: 'Vitals Check',
  MEDICATION_ADMIN: 'Medication Administered',
  WOUND_DRESSING: 'Wound / Dressing Care',
  HANDOVER: 'Shift Handover',
};

function nowLocalInput(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function parseBp(bpStr?: string): { sys?: number; dia?: number } {
  if (!bpStr) return {};
  const parts = String(bpStr).split('/').map((s) => Number(s.trim()));
  if (parts.length >= 2 && !Number.isNaN(parts[0]) && !Number.isNaN(parts[1])) {
    return { sys: parts[0], dia: parts[1] };
  }
  return {};
}

export const ClinicalNotesPage: React.FC = () => {
  const {
    patients,
    visits,
    prescriptions,
    staff,
    loggedInUser,
    clinicalNotes,
    saveClinicalNote,
    deleteClinicalNote,
    addAlert,
    selectedPatientMrn,
    setSelectedPatientMrn,
    currentRole,
  } = useEopd();

  const canWrite = canCreate(currentRole, 'clinical_notes');
  const allowDelete = canDelete(currentRole, 'clinical_notes');
  const confirm = useConfirm();
  const nurses = useMemo(() => staff.filter((s) => s.role === 'NURSE'), [staff]);

  const eligiblePatients = useMemo(
    () =>
      patients.filter((p) =>
        visits.some((v) => {
          if (v.patientMrn !== p.mrn) return false;
          if (!isVisitAttended(v, prescriptions)) return false;
          if (currentRole === 'DOCTOR') {
            return canDoctorAttendVisit(loggedInUser, staff, v, visits).allowed;
          }
          return true;
        })
      ),
    [patients, visits, prescriptions, currentRole, loggedInUser, staff]
  );

  useEffect(() => {
    const isCurrentEligible = eligiblePatients.some((p) => p.mrn === selectedPatientMrn);
    if (!isCurrentEligible) {
      if (eligiblePatients.length > 0) {
        const withVitals = eligiblePatients.find(
          (p) => visits.some((v) => v.patientMrn === p.mrn) || clinicalNotes.some((n) => n.patientMrn === p.mrn)
        );
        setSelectedPatientMrn((withVitals || eligiblePatients[0]).mrn);
      } else if (selectedPatientMrn) {
        setSelectedPatientMrn('');
      }
    }
  }, [selectedPatientMrn, eligiblePatients, visits, clinicalNotes, setSelectedPatientMrn]);

  const [noteType, setNoteType] = useState<ClinicalNoteType>(
    currentRole === 'DOCTOR' ? 'DOCTOR_PROGRESS' : 'NURSE_FOLLOWUP'
  );
  const [occurredAt, setOccurredAt] = useState(nowLocalInput);
  const [followUpStatus, setFollowUpStatus] = useState<ClinicalNoteEntry['followUpStatus']>('Stable');
  const [tempF, setTempF] = useState('');
  const [pulse, setPulse] = useState('');
  const [bp, setBp] = useState('');
  const [rr, setRr] = useState('');
  const [spo2, setSpo2] = useState('');
  const [painScore, setPainScore] = useState('');

  // SOAP fields for Doctor Progress Notes
  const [subjective, setSubjective] = useState('');
  const [objective, setObjective] = useState('');
  const [assessment, setAssessment] = useState('');
  const [plan, setPlan] = useState('');
  const [noteText, setNoteText] = useState('');
  const [nextReviewAt, setNextReviewAt] = useState('');
  const [taggedNurseId, setTaggedNurseId] = useState('');

  const [roleFilter, setRoleFilter] = useState<'ALL' | 'DOCTOR' | 'NURSE'>('ALL');
  const [typeFilter, setTypeFilter] = useState<'ALL' | ClinicalNoteType>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | NonNullable<ClinicalNoteEntry['followUpStatus']>>('ALL');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [noteSearch, setNoteSearch] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const patientOptions = useMemo(
    () =>
      eligiblePatients.map((p) => ({
        value: p.mrn,
        label: `${p.name} (${p.mrn})`,
        sublabel: `${p.age}Y / ${p.sex} • ${p.phoneNumber}`,
        searchText: `${p.name} ${p.mrn} ${p.phoneNumber}`,
      })),
    [eligiblePatients]
  );

  const selectedPatient = patients.find((p) => p.mrn === selectedPatientMrn);

  const patientNotes = useMemo(() => {
    const q = noteSearch.trim().toLowerCase();
    const list = clinicalNotes.filter((n) => n.patientMrn === selectedPatientMrn);
    const filtered = list.filter((n) => {
      if (roleFilter !== 'ALL' && n.createdByRole !== roleFilter) return false;
      if (typeFilter !== 'ALL' && n.noteType !== typeFilter) return false;
      if (statusFilter !== 'ALL' && n.followUpStatus !== statusFilter) return false;
      const dayStr = new Date(n.occurredAt || n.createdAt).toISOString().slice(0, 10);
      if (dateFrom && dayStr < dateFrom) return false;
      if (dateTo && dayStr > dateTo) return false;
      if (q) {
        const hay = `${n.noteText || ''} ${n.subjective || ''} ${n.objective || ''} ${n.assessment || ''} ${n.plan || ''} ${n.createdByName || ''} ${n.taggedNurseName || ''} ${NOTE_TYPE_LABELS[n.noteType]}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    return [...filtered].sort((a, b) => {
      const ta = new Date(a.occurredAt || a.createdAt).getTime();
      const tb = new Date(b.occurredAt || b.createdAt).getTime();
      return tb - ta;
    });
  }, [clinicalNotes, selectedPatientMrn, roleFilter, typeFilter, statusFilter, dateFrom, dateTo, noteSearch]);

  const hasActiveFilters =
    roleFilter !== 'ALL' ||
    typeFilter !== 'ALL' ||
    statusFilter !== 'ALL' ||
    dateFrom !== '' ||
    dateTo !== '' ||
    noteSearch.trim() !== '';

  const timeSeriesPoints: VitalsDataPoint[] = useMemo(() => {
    if (!selectedPatientMrn) return [];
    const pts: VitalsDataPoint[] = [];

    visits
      .filter((v) => v.patientMrn === selectedPatientMrn)
      .forEach((v) => {
        const bpParsed = parseBp(v.bp);
        pts.push({
          timestamp: v.createdAt,
          label: new Date(v.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }),
          source: `OPD Visit (${v.id})`,
          tempF: v.tempF,
          pulse: v.pr,
          spo2: v.spo2,
          bpSys: bpParsed.sys,
          bpDia: bpParsed.dia,
        });
      });

    clinicalNotes
      .filter((n) => n.patientMrn === selectedPatientMrn && n.vitals)
      .forEach((n) => {
        const v = n.vitals!;
        if (v.tempF === undefined && v.pulse === undefined && v.spo2 === undefined && !v.bp) return;
        const bpParsed = parseBp(v.bp);
        const ts = n.occurredAt || n.createdAt;
        pts.push({
          timestamp: ts,
          label: new Date(ts).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }),
          source: NOTE_TYPE_LABELS[n.noteType],
          tempF: v.tempF,
          pulse: v.pulse,
          spo2: v.spo2,
          bpSys: bpParsed.sys,
          bpDia: bpParsed.dia,
        });
      });

    return pts.sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());
  }, [selectedPatientMrn, visits, clinicalNotes]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPatientMrn) {
      setStatusMsg('Please select a patient first.');
      return;
    }
    if (!noteText.trim() && !subjective.trim() && !objective.trim() && !assessment.trim() && !plan.trim()) {
      setStatusMsg('Please enter clinical note details.');
      return;
    }

    const latestVisit = visits
      .filter((v) => v.patientMrn === selectedPatientMrn)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0];

    const hasVitals = tempF || pulse || bp || rr || spo2 || painScore;
    const taggedNurse = taggedNurseId ? nurses.find((n) => n.id === taggedNurseId) : undefined;
    const saved = saveClinicalNote({
      patientMrn: selectedPatientMrn,
      visitId: latestVisit?.id,
      noteType,
      occurredAt: occurredAt ? new Date(occurredAt).toISOString() : new Date().toISOString(),
      followUpStatus,
      vitals: hasVitals
        ? {
            tempF: tempF ? Number(tempF) : undefined,
            pulse: pulse ? Number(pulse) : undefined,
            bp: bp.trim() || undefined,
            rr: rr ? Number(rr) : undefined,
            spo2: spo2 ? Number(spo2) : undefined,
            painScore: painScore ? Number(painScore) : undefined,
          }
        : undefined,
      subjective: noteType === 'DOCTOR_PROGRESS' ? subjective.trim() || undefined : undefined,
      objective: noteType === 'DOCTOR_PROGRESS' ? objective.trim() || undefined : undefined,
      assessment: noteType === 'DOCTOR_PROGRESS' ? assessment.trim() || undefined : undefined,
      plan: noteType === 'DOCTOR_PROGRESS' ? plan.trim() || undefined : undefined,
      noteText: noteText.trim(),
      nextReviewAt: nextReviewAt ? new Date(nextReviewAt).toISOString() : undefined,
      taggedNurseId: taggedNurse?.id,
      taggedNurseName: taggedNurse?.name,
      taggedNurseUsername: taggedNurse?.loginUsername,
    });

    if (taggedNurse) {
      const followUpLabel = nextReviewAt ? new Date(nextReviewAt).toLocaleString('en-IN') : 'Immediate / Ongoing';
      addAlert({
        type: 'Alert',
        title: `Follow-Up Tagged — ${selectedPatient?.name || selectedPatientMrn}`,
        message: `${loggedInUser?.name || 'Doctor'} tagged ${taggedNurse.name} for follow-up (${followUpLabel}). ${
          noteText.trim() || plan.trim() || ''
        }`.trim(),
        roleColor: 'NURSE',
        targetStaffId: taggedNurse.id,
        targetUsername: taggedNurse.loginUsername,
        targetName: taggedNurse.name,
        pageLink: 'Clinical_Notes_Page',
      });
    }

    setTempF('');
    setPulse('');
    setBp('');
    setRr('');
    setSpo2('');
    setPainScore('');
    setSubjective('');
    setObjective('');
    setAssessment('');
    setPlan('');
    setNoteText('');
    setNextReviewAt('');
    setTaggedNurseId('');
    setOccurredAt(nowLocalInput());
    setStatusMsg(
      taggedNurse
        ? `Saved ${NOTE_TYPE_LABELS[saved.noteType]} (${saved.id}) and alerted ${taggedNurse.name}.`
        : `Saved ${NOTE_TYPE_LABELS[saved.noteType]} (${saved.id}).`
    );
  };

  return (
    <div>
      {/* Header & Patient Selector */}
      <div className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Follow-Up &amp; Time-Series Progress Notes</h2>
            <p className="card-subtitle">
              Track sequential nurse follow-up notes, doctor SOAP progress notes, and chronological vitals trends
            </p>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 12, alignItems: 'end' }}>
          <div className="field" style={{ marginBottom: 0 }}>
            <label>Select Patient</label>
            <SearchableSelect
              value={selectedPatientMrn}
              onChange={(mrn) => {
                setSelectedPatientMrn(mrn);
                setStatusMsg(null);
              }}
              options={patientOptions}
              placeholder="-- Search patient by Name, MRN or Phone --"
              searchPlaceholder="Type name, MRN or phone..."
            />
          </div>
          {selectedPatient && (
            <div style={{ padding: '8px 12px', background: '#f8fafc', borderRadius: 8, border: '1px solid var(--border-strong)', fontSize: 12 }}>
              <strong>{selectedPatient.name}</strong> ({selectedPatient.mrn})
              <div style={{ color: '#64748b' }}>
                {selectedPatient.age}Y / {selectedPatient.sex} • Allergies: {selectedPatient.allergies || 'NKDA'}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Time-Series Vitals Trend Chart */}
      <div className="card" style={{ marginTop: 16 }}>
        <div className="card-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <HeartPulse size={18} />
            <div>
              <h3 className="card-title">Vitals Time-Series Trend</h3>
              <p className="card-subtitle">Chronological Pulse, SpO2, Temperature &amp; Blood Pressure across visits and follow-ups</p>
            </div>
          </div>
        </div>
        <VitalsTimeSeriesChart points={timeSeriesPoints} />
      </div>

      {/* Note Composer (Doctor & Nurse) */}
      {canWrite && (
        <div className="card" style={{ marginTop: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
            <FileText size={18} />
            <h3 className="card-title" style={{ margin: 0 }}>Add Time-Stamped Entry</h3>
          </div>

          {statusMsg && (
            <div className="alert-banner alert-info" style={{ marginBottom: 12 }}>
              <span>{statusMsg}</span>
            </div>
          )}

          <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: 10, alignItems: 'end' }}>
              <div className="field">
                <label>Entry Type</label>
                <select value={noteType} onChange={(e) => setNoteType(e.target.value as ClinicalNoteType)}>
                  <option value="DOCTOR_PROGRESS">Doctor Progress Note (SOAP)</option>
                  <option value="NURSE_FOLLOWUP">Nurse Follow-Up Note</option>
                  <option value="VITALS_CHECK">Vitals Check</option>
                  <option value="MEDICATION_ADMIN">Medication Administered</option>
                  <option value="WOUND_DRESSING">Wound / Dressing Care</option>
                  <option value="HANDOVER">Shift Handover</option>
                </select>
              </div>
              <div className="field">
                <label>Occurred Date &amp; Time</label>
                <input type="datetime-local" value={occurredAt} onChange={(e) => setOccurredAt(e.target.value)} required />
              </div>
              <div className="field">
                <label>Patient Status</label>
                <select
                  value={followUpStatus}
                  onChange={(e) => setFollowUpStatus(e.target.value as ClinicalNoteEntry['followUpStatus'])}
                >
                  <option value="Stable">Stable</option>
                  <option value="Improving">Improving</option>
                  <option value="Needs Attention">Needs Attention</option>
                  <option value="Critical">Critical</option>
                </select>
              </div>
              <div className="field">
                <label>Next Follow-Up (Optional)</label>
                <input type="datetime-local" value={nextReviewAt} onChange={(e) => setNextReviewAt(e.target.value)} />
              </div>
              <div className="field">
                <label>Tag Nurse for Follow-Up</label>
                <select value={taggedNurseId} onChange={(e) => setTaggedNurseId(e.target.value)}>
                  <option value="">-- Select Nurse (Optional) --</option>
                  {nurses.map((n) => (
                    <option key={n.id} value={n.id}>
                      {n.name}{n.loginUsername ? ` (@${n.loginUsername})` : ''}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Vitals Row */}
            <div style={{ background: '#f8fafc', padding: 12, borderRadius: 8, border: '1px solid var(--border-subtle)' }}>
              <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 8 }}>Vitals at Time of Entry (optional — updates trend chart)</div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: 8 }}>
                <div className="field"><input placeholder="Temp (°F)" type="number" step="0.1" value={tempF} onChange={(e) => setTempF(e.target.value)} /></div>
                <div className="field"><input placeholder="Pulse (/min)" type="number" value={pulse} onChange={(e) => setPulse(e.target.value)} /></div>
                <div className="field"><input placeholder="BP (120/80)" value={bp} onChange={(e) => setBp(e.target.value)} /></div>
                <div className="field"><input placeholder="RR (/min)" type="number" value={rr} onChange={(e) => setRr(e.target.value)} /></div>
                <div className="field"><input placeholder="SpO2 (%)" type="number" value={spo2} onChange={(e) => setSpo2(e.target.value)} /></div>
                <div className="field"><input placeholder="Pain (0-10)" type="number" min="0" max="10" value={painScore} onChange={(e) => setPainScore(e.target.value)} /></div>
              </div>
            </div>

            {/* Doctor SOAP Fields */}
            {noteType === 'DOCTOR_PROGRESS' && (
              <div className="form-grid" style={{ alignItems: 'end' }}>
                <div className="field">
                  <label>Subjective (Patient Symptoms)</label>
                  <textarea rows={2} value={subjective} onChange={(e) => setSubjective(e.target.value)} placeholder="Patient reports..." />
                </div>
                <div className="field">
                  <label>Objective (Exam / Findings)</label>
                  <textarea rows={2} value={objective} onChange={(e) => setObjective(e.target.value)} placeholder="On examination..." />
                </div>
                <div className="field">
                  <label>Assessment (Clinical Impression)</label>
                  <textarea rows={2} value={assessment} onChange={(e) => setAssessment(e.target.value)} placeholder="Improving / differential..." />
                </div>
                <div className="field">
                  <label>Plan (Orders / Next Steps)</label>
                  <textarea rows={2} value={plan} onChange={(e) => setPlan(e.target.value)} placeholder="Continue meds / repeat labs..." />
                </div>
              </div>
            )}

            <div className="field">
              <label>{noteType === 'DOCTOR_PROGRESS' ? 'Additional Progress Note' : 'Follow-Up / Nursing Note'}</label>
              <textarea
                rows={3}
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                placeholder="Enter detailed clinical or follow-up observations..."
              />
            </div>

            <div>
              <button type="submit" className="btn btn-primary">
                <Plus size={15} /> Save Time-Series Entry
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Chronological Timeline Feed */}
      <div className="card" style={{ marginTop: 16 }}>
        <div className="card-header" style={{ flexWrap: 'wrap', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Activity size={18} />
            <div>
              <h3 className="card-title">Chronological Clinical Timeline ({patientNotes.length})</h3>
              <p className="card-subtitle">Unified Doctor &amp; Nurse time-series log</p>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <div className="filter-pills" style={{ marginBottom: 0 }}>
              {(
                [
                  { id: 'ALL', label: 'All Roles' },
                  { id: 'DOCTOR', label: 'Doctor' },
                  { id: 'NURSE', label: 'Nurse' },
                ] as const
              ).map((r) => (
                <button
                  key={r.id}
                  type="button"
                  className={`pill-btn ${roleFilter === r.id ? 'active' : ''}`}
                  onClick={() => setRoleFilter(r.id)}
                >
                  {r.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Search + Type + Status Filter Bar */}
        <div
          style={{
            display: 'flex',
            gap: 8,
            flexWrap: 'wrap',
            alignItems: 'center',
            marginBottom: 14,
            padding: '10px 12px',
            background: '#f8fafc',
            borderRadius: 8,
            border: '1px solid var(--border-subtle)',
          }}
        >
          <div style={{ position: 'relative', flex: '1 1 220px', minWidth: 200 }}>
            <Search size={13} style={{ position: 'absolute', left: 9, top: '50%', transform: 'translateY(-50%)', color: '#64748b' }} />
            <input
              value={noteSearch}
              onChange={(e) => setNoteSearch(e.target.value)}
              placeholder="Search notes, SOAP, doctor, or tagged nurse..."
              style={{
                width: '100%',
                padding: '6px 10px 6px 28px',
                borderRadius: 6,
                border: '1px solid var(--border-strong)',
                fontSize: 12.5,
                background: '#ffffff',
              }}
            />
          </div>
          <select
            aria-label="Filter by Entry Type"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as 'ALL' | ClinicalNoteType)}
            style={{ padding: '6px 10px', borderRadius: 6, border: '1px solid var(--border-strong)', fontSize: 12.5, background: '#ffffff' }}
          >
            <option value="ALL">All Entry Types</option>
            {Object.entries(NOTE_TYPE_LABELS).map(([k, lbl]) => (
              <option key={k} value={k}>
                {lbl}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter by Patient Status"
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as 'ALL' | NonNullable<ClinicalNoteEntry['followUpStatus']>)
            }
            style={{ padding: '6px 10px', borderRadius: 6, border: '1px solid var(--border-strong)', fontSize: 12.5, background: '#ffffff' }}
          >
            <option value="ALL">All Statuses</option>
            <option value="Stable">Stable</option>
            <option value="Improving">Improving</option>
            <option value="Needs Attention">Needs Attention</option>
            <option value="Critical">Critical</option>
          </select>
          <label
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              fontSize: 12,
              fontWeight: 600,
              color: 'var(--text-secondary)',
            }}
          >
            <span>From</span>
            <input
              type="date"
              aria-label="Filter from date"
              title="From date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              style={{ padding: '5px 8px', borderRadius: 6, border: '1px solid var(--border-strong)', fontSize: 12.5, background: '#ffffff' }}
            />
          </label>
          <label
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              fontSize: 12,
              fontWeight: 600,
              color: 'var(--text-secondary)',
            }}
          >
            <span>To</span>
            <input
              type="date"
              aria-label="Filter to date"
              title="To date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              style={{ padding: '5px 8px', borderRadius: 6, border: '1px solid var(--border-strong)', fontSize: 12.5, background: '#ffffff' }}
            />
          </label>
          {hasActiveFilters && (
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => {
                setRoleFilter('ALL');
                setTypeFilter('ALL');
                setStatusFilter('ALL');
                setDateFrom('');
                setDateTo('');
                setNoteSearch('');
              }}
            >
              Clear Filters
            </button>
          )}
        </div>

        {patientNotes.length === 0 ? (
          <div style={{ padding: 20, textAlign: 'center', color: '#64748b', fontSize: 13 }}>
            No follow-up or progress notes recorded for this patient yet.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {patientNotes.map((n) => {
              const roleMeta = n.createdByRole ? ROLE_META[n.createdByRole] : null;
              return (
                <div
                  key={n.id}
                  style={{
                    border: '1px solid var(--border-strong)',
                    borderLeft: `4px solid ${roleMeta?.borderHex || '#0284c7'}`,
                    borderRadius: 8,
                    padding: '12px 14px',
                    background: '#ffffff',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8, flexWrap: 'wrap' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <span className="badge badge-info">{NOTE_TYPE_LABELS[n.noteType]}</span>
                      {n.followUpStatus && (
                        <span
                          className={`badge ${
                            n.followUpStatus === 'Critical'
                              ? 'badge-danger'
                              : n.followUpStatus === 'Needs Attention'
                                ? 'badge-warning'
                                : 'badge-success'
                          }`}
                        >
                          {n.followUpStatus}
                        </span>
                      )}
                      <span style={{ fontSize: 12, fontWeight: 700, color: '#0f172a' }}>
                        {n.createdByName || 'Staff'} ({n.createdByRole || 'STAFF'})
                      </span>
                      {n.taggedNurseName && (
                        <span className="badge flow-badge-NURSE">
                          Tagged Nurse: {n.taggedNurseName}
                        </span>
                      )}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span style={{ fontSize: 12, color: '#64748b' }}>
                        {new Date(n.occurredAt || n.createdAt).toLocaleString('en-IN')}
                      </span>
                      {allowDelete && canActorEditRecord(loggedInUser, n) && (
                        <button
                          type="button"
                          className="btn btn-sm btn-danger"
                          onClick={async () => {
                            const ok = await confirm({
                              title: 'Delete Clinical Note',
                              message: `Delete this ${NOTE_TYPE_LABELS[n.noteType]} entry?`,
                              confirmLabel: 'Delete Note',
                              variant: 'danger',
                            });
                            if (!ok) return;
                            deleteClinicalNote(n.id);
                          }}
                        >
                          <Trash2 size={12} />
                        </button>
                      )}
                    </div>
                  </div>

                  {n.vitals && (
                    <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginTop: 8, fontSize: 11.5, color: '#334155', background: '#f8fafc', padding: '5px 8px', borderRadius: 6 }}>
                      {n.vitals.tempF !== undefined && <span><strong>Temp:</strong> {n.vitals.tempF} °F</span>}
                      {n.vitals.pulse !== undefined && <span><strong>Pulse:</strong> {n.vitals.pulse} /min</span>}
                      {n.vitals.bp && <span><strong>BP:</strong> {n.vitals.bp} mmHg</span>}
                      {n.vitals.rr !== undefined && <span><strong>RR:</strong> {n.vitals.rr} /min</span>}
                      {n.vitals.spo2 !== undefined && <span><strong>SpO2:</strong> {n.vitals.spo2}%</span>}
                      {n.vitals.painScore !== undefined && <span><strong>Pain:</strong> {n.vitals.painScore}/10</span>}
                    </div>
                  )}

                  {(n.subjective || n.objective || n.assessment || n.plan) && (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 8, marginTop: 8, fontSize: 12 }}>
                      {n.subjective && <div><strong>S:</strong> {n.subjective}</div>}
                      {n.objective && <div><strong>O:</strong> {n.objective}</div>}
                      {n.assessment && <div><strong>A:</strong> {n.assessment}</div>}
                      {n.plan && <div><strong>P:</strong> {n.plan}</div>}
                    </div>
                  )}

                  {n.noteText && (
                    <div style={{ marginTop: 8, fontSize: 12.5, color: '#1e293b', whiteSpace: 'pre-wrap' }}>{n.noteText}</div>
                  )}

                  {n.nextReviewAt && (
                    <div style={{ marginTop: 6, fontSize: 11.5, color: '#0369a1' }}>
                      <strong>Next Follow-Up / Review:</strong> {new Date(n.nextReviewAt).toLocaleString('en-IN')}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
