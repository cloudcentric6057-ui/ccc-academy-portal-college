import React, { useEffect, useState } from 'react';
import { Calendar, Loader2, SquarePen, Users, X } from 'lucide-react';
import ModalPortal from '../../common/ModalPortal.jsx';
import { coordinatorSessionsService } from '../../../services/coordinatorSessionsService.js';

export function SessionDetailModal({ open, session, onClose, onEdit }) {
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open || !session?.batchId || !session?.sessionNumber) return;
    let active = true;
    setLoading(true);
    setError('');
    setDetail(null);

    coordinatorSessionsService
      .getDetail(session.batchId, session.sessionNumber)
      .then((res) => {
        if (active) setDetail(res);
      })
      .catch((err) => {
        if (active) setError(err?.message || 'Unable to load session details.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [open, session?.batchId, session?.sessionNumber]);

  if (!open || !session) return null;

  const info = detail?.session || session;
  const roster = detail?.roster || [];

  return (
    <ModalPortal onClose={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="session-detail-title"
        className="my-auto mx-auto bg-white rounded-[18px] border border-[#E1E8EE] shadow-xl w-full max-w-[680px] max-h-[calc(100dvh-24px)] sm:max-h-[90dvh] flex flex-col overflow-hidden"
      >
        <div className="px-4 sm:px-6 py-4 border-b border-[#EEF3F6] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-[10px] bg-[#EBF4FF] text-[#1E88E5] flex items-center justify-center shrink-0">
              <Calendar size={18} />
            </div>
            <div className="min-w-0">
              <h2 id="session-detail-title" className="text-[16px] font-bold text-[#1B2124] truncate">
                #{info.sessionNumber} · {info.title}
              </h2>
              <p className="text-[12px] text-[#6B7A86] truncate">
                {info.batchCode} · {info.moduleLabel} · {info.dateLabel} ({info.timeRange})
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close session details"
            className="w-8 h-8 rounded-[8px] flex items-center justify-center text-[#6B7A86] hover:bg-[#F4F8FA] cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-4 sm:p-6 overflow-y-auto space-y-4">
          {error ? (
            <div className="p-3 rounded-[10px] bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-[12.5px]">
              {error}
            </div>
          ) : null}

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3 rounded-[12px] bg-[#F8FAFC] border border-[#E7EEF2]">
              <div className="text-[11px] font-semibold text-[#6B7A86] uppercase">Batch</div>
              <div className="text-[14px] font-bold text-[#1B2124] mt-0.5">{info.batchCode}</div>
            </div>
            <div className="p-3 rounded-[12px] bg-[#F8FAFC] border border-[#E7EEF2]">
              <div className="text-[11px] font-semibold text-[#6B7A86] uppercase">Trainer</div>
              <div className="text-[14px] font-bold text-[#1B2124] mt-0.5">{info.trainerName}</div>
            </div>
            <div className="p-3 rounded-[12px] bg-[#F8FAFC] border border-[#E7EEF2]">
              <div className="text-[11px] font-semibold text-[#6B7A86] uppercase">Status</div>
              <div className="text-[14px] font-bold text-[#1B2124] mt-0.5">{info.status}</div>
            </div>
            <div className="p-3 rounded-[12px] bg-[#F8FAFC] border border-[#E7EEF2]">
              <div className="text-[11px] font-semibold text-[#6B7A86] uppercase">Attendance</div>
              <div className="text-[14px] font-bold text-[#1B2124] mt-0.5">
                {info.attendancePct !== null && info.attendancePct !== undefined
                  ? `${info.attendancePct}%`
                  : 'Pending'}
              </div>
            </div>
          </div>

          <div>
            <div className="flex items-center gap-2 mb-2">
              <Users size={15} className="text-[#5C6B73]" />
              <h3 className="text-[13px] font-bold text-[#1B2124]">
                Student Attendance Roster ({roster.length})
              </h3>
            </div>

            {loading ? (
              <div className="py-8 flex items-center justify-center gap-2 text-[12.5px] text-[#5C6B73]">
                <Loader2 size={16} className="animate-spin text-[#1E88E5]" />
                <span>Loading batch attendance roster…</span>
              </div>
            ) : roster.length === 0 ? (
              <div className="p-6 text-center rounded-[12px] bg-[#F8FAFC] border border-[#E7EEF2] text-[12.5px] text-[#6B7A86]">
                No students enrolled in this batch yet.
              </div>
            ) : (
              <div className="border border-[#E7EEF2] rounded-[12px] overflow-x-auto max-h-[260px] overflow-y-auto">
                <table className="w-full text-left border-collapse text-[12px] min-w-[440px]">
                  <thead className="bg-[#F8FAFC] border-b border-[#E7EEF2] sticky top-0">
                    <tr>
                      <th className="py-2 px-3 font-semibold text-[#5C6B73]">Reg No</th>
                      <th className="py-2 px-3 font-semibold text-[#5C6B73]">Student</th>
                      <th className="py-2 px-3 text-right font-semibold text-[#5C6B73]">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {roster.map((st) => (
                      <tr key={st.studentId} className="border-b border-[#EEF3F6] last:border-b-0">
                        <td className="py-2 px-3 font-mono text-[#5C6B73]">{st.regNo}</td>
                        <td className="py-2 px-3">
                          <div className="font-semibold text-[#1B2124]">{st.fullName}</div>
                          <div className="text-[11px] text-[#6B7A86]">{st.email}</div>
                        </td>
                        <td className="py-2 px-3 text-right">
                          <span
                            className={`inline-flex px-2 py-0.5 rounded-full font-semibold text-[11px] ${
                              st.attendanceStatus === 'Present'
                                ? 'bg-[#E7F8F0] text-[#059669]'
                                : st.attendanceStatus === 'Absent'
                                  ? 'bg-[#FEF2F2] text-[#DC2626]'
                                  : st.attendanceStatus === 'Late'
                                    ? 'bg-[#FEF6E7] text-[#D97706]'
                                    : 'bg-[#EEF2F5] text-[#5C6B73]'
                            }`}
                          >
                            {st.attendanceStatus}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        <div className="px-4 sm:px-6 py-4 border-t border-[#EEF3F6] flex flex-wrap items-center justify-end gap-2.5 shrink-0">
          {onEdit ? (
            <button
              type="button"
              onClick={() => {
                onClose?.();
                onEdit(info);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[10px] bg-[#1E88E5] hover:bg-[#1976D2] text-white text-[13px] font-semibold cursor-pointer"
            >
              <SquarePen size={14} />
              <span>Edit session</span>
            </button>
          ) : null}
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-[10px] border border-[#DCE5EB] bg-white hover:bg-[#F4F8FA] text-[13px] font-semibold text-[#4D595E] cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </ModalPortal>
  );
}

export function EditSessionModal({ open, session, modules = [], onClose, onSaved }) {
  const [form, setForm] = useState({
    title: '',
    moduleCode: 'M1',
    scheduledDate: '',
    timeRange: '',
    status: 'UPCOMING',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open || !session) return;
    setError('');
    setForm({
      title: session.title || '',
      moduleCode: session.moduleCode || 'M1',
      scheduledDate: session.scheduledDate || '',
      timeRange: session.timeRange || '7:00 AM – 9:00 AM',
      status: session.status || 'UPCOMING',
    });
  }, [open, session]);

  if (!open || !session) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const updated = await coordinatorSessionsService.updateSession(
        session.batchId,
        session.sessionNumber,
        form,
      );
      onSaved?.(updated);
      onClose?.();
    } catch (err) {
      setError(err?.message || 'Unable to update session.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalPortal onClose={onClose} closeOnBackdrop={!saving} closeOnEscape={!saving}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="edit-session-title"
        className="my-auto mx-auto bg-white rounded-[18px] border border-[#E1E8EE] shadow-xl w-full max-w-[520px] max-h-[calc(100dvh-24px)] sm:max-h-[90dvh] flex flex-col overflow-hidden"
      >
        <div className="px-4 sm:px-6 py-4 border-b border-[#EEF3F6] flex items-center justify-between gap-3 shrink-0">
          <div>
            <h2 id="edit-session-title" className="text-[16px] font-bold text-[#1B2124]">
              Edit Session #{session.sessionNumber}
            </h2>
            <p className="text-[12px] text-[#6B7A86]">{session.batchCode}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close edit session modal"
            className="w-8 h-8 rounded-[8px] flex items-center justify-center text-[#6B7A86] hover:bg-[#F4F8FA] cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
          <div className="p-4 sm:p-6 overflow-y-auto flex-1 min-h-0 space-y-4">
          {error ? (
            <div className="p-3 rounded-[10px] bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-[12.5px]">
              {error}
            </div>
          ) : null}

          <div>
            <label className="block text-[12px] font-semibold text-[#334155] mb-1">
              Session Topic / Title *
            </label>
            <input
              type="text"
              required
              value={form.title}
              onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
              className="w-full h-[38px] px-3 rounded-[10px] border border-[#DCE5EB] text-[13px] focus:outline-none focus:border-[#1E88E5]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-[12px] font-semibold text-[#334155] mb-1">
                Module
              </label>
              <select
                value={form.moduleCode}
                onChange={(e) => setForm((p) => ({ ...p, moduleCode: e.target.value }))}
                className="w-full h-[38px] px-3 rounded-[10px] border border-[#DCE5EB] bg-white text-[13px] focus:outline-none focus:border-[#1E88E5]"
              >
                {(modules.length > 0 ? modules : [{ code: 'M1', label: 'M1 · Platform Foundations' }]).map(
                  (m) => (
                    <option key={m.code} value={m.code}>
                      {m.label || m.code}
                    </option>
                  ),
                )}
              </select>
            </div>

            <div>
              <label className="block text-[12px] font-semibold text-[#334155] mb-1">
                Status
              </label>
              <select
                value={form.status}
                onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))}
                className="w-full h-[38px] px-3 rounded-[10px] border border-[#DCE5EB] bg-white text-[13px] focus:outline-none focus:border-[#1E88E5]"
              >
                <option value="UPCOMING">Upcoming</option>
                <option value="LIVE">Live now</option>
                <option value="COMPLETED">Completed</option>
                <option value="CANCELLED">Cancelled</option>
              </select>
            </div>

            <div>
              <label className="block text-[12px] font-semibold text-[#334155] mb-1">
                Scheduled Date *
              </label>
              <input
                type="date"
                required
                value={form.scheduledDate}
                onChange={(e) => setForm((p) => ({ ...p, scheduledDate: e.target.value }))}
                className="w-full h-[38px] px-3 rounded-[10px] border border-[#DCE5EB] text-[13px] focus:outline-none focus:border-[#1E88E5]"
              />
            </div>

            <div>
              <label className="block text-[12px] font-semibold text-[#334155] mb-1">
                Time Range
              </label>
              <input
                type="text"
                value={form.timeRange}
                onChange={(e) => setForm((p) => ({ ...p, timeRange: e.target.value }))}
                placeholder="7:00 AM – 9:00 AM"
                className="w-full h-[38px] px-3 rounded-[10px] border border-[#DCE5EB] text-[13px] focus:outline-none focus:border-[#1E88E5]"
              />
            </div>
          </div>
          </div>

          <div className="px-4 sm:px-6 py-3 sm:py-4 border-t border-[#EEF3F6] bg-white flex flex-wrap justify-end gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="px-4 py-2 rounded-[10px] border border-[#DCE5EB] bg-white hover:bg-[#F4F8FA] text-[13px] font-semibold text-[#4D595E] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-[10px] bg-[#1E88E5] hover:bg-[#1976D2] text-white text-[13px] font-semibold disabled:opacity-60 cursor-pointer"
            >
              {saving ? <Loader2 size={14} className="animate-spin" /> : null}
              <span>Save session</span>
            </button>
          </div>
        </form>
      </div>
    </ModalPortal>
  );
}
