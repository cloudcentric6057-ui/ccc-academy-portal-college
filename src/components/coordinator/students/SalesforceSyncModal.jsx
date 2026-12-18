import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, CloudCog, Loader2, RefreshCw, X } from 'lucide-react';
import ModalPortal from '../../common/ModalPortal.jsx';
import { coordinatorStudentService } from '../../../services/coordinatorStudentService.js';

export default function SalesforceSyncModal({
  open,
  selectedCollegeId = 'all',
  selectedBatchId = 'all',
  selectedBatchCode = '',
  totalStudents = 0,
  service = coordinatorStudentService,
  onClose,
  onSynced,
}) {
  const [scope, setScope] = useState('all');
  const [syncing, setSyncing] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setResult(null);
    setError('');
    setScope(selectedBatchId && selectedBatchId !== 'all' ? 'batch' : 'all');
  }, [open, selectedBatchId]);

  if (!open) return null;

  const handleStartSync = async () => {
    if (syncing) return;
    setSyncing(true);
    setError('');
    try {
      const payload = {
        ...(selectedCollegeId && selectedCollegeId !== 'all' ? { collegeId: selectedCollegeId } : {}),
        ...(scope === 'batch' && selectedBatchId && selectedBatchId !== 'all'
          ? { batchId: selectedBatchId }
          : {}),
      };
      const res = await service.syncSalesforce(payload);
      setResult(res);
      onSynced?.(res);
    } catch (err) {
      setError(err?.message || 'Unable to synchronize student records with Salesforce.');
    } finally {
      setSyncing(false);
    }
  };

  return (
    <ModalPortal onClose={onClose} closeOnBackdrop={!syncing} closeOnEscape={!syncing}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="sf-sync-modal-title"
        className="my-auto mx-auto bg-white rounded-[18px] border border-[#E1E8EE] shadow-xl w-full max-w-[620px] max-h-[calc(100dvh-24px)] sm:max-h-[90dvh] flex flex-col overflow-hidden"
      >
        <div className="px-4 sm:px-6 py-4 border-b border-[#EEF3F6] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-[10px] bg-[#EBF4FF] text-[#1A6FE0] flex items-center justify-center">
              <CloudCog size={18} />
            </div>
            <div>
              <h2 id="sf-sync-modal-title" className="text-[16px] font-bold text-[#1B2124]">
                Sync Students with Salesforce
              </h2>
              <p className="text-[12px] text-[#6B7A86]">
                Refresh Trailhead certifications, points, badges, and Sandbox verification states
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={syncing}
            onClick={onClose}
            aria-label="Close modal"
            className="w-8 h-8 rounded-[8px] flex items-center justify-center text-[#6B7A86] hover:bg-[#F4F8FA] disabled:opacity-40 cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-4 sm:p-6 overflow-y-auto space-y-4">
          {error ? (
            <div className="p-3 rounded-[10px] bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-[12.5px] flex items-start gap-2">
              <AlertCircle size={15} className="shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          ) : null}

          {!result ? (
            <>
              <div className="space-y-2.5">
                <label className="block text-[12.5px] font-semibold text-[#334155]">
                  Synchronization Scope
                </label>

                <label className="flex items-start gap-3 p-3.5 rounded-[12px] border border-[#DCE5EB] cursor-pointer hover:bg-[#F8FBFE]">
                  <input
                    type="radio"
                    name="sfSyncScope"
                    value="all"
                    checked={scope === 'all'}
                    onChange={() => setScope('all')}
                    className="mt-1 accent-[#1E88E5]"
                  />
                  <div>
                    <div className="text-[13px] font-bold text-[#1B2124]">
                      All students in my college
                    </div>
                    <div className="text-[12px] text-[#6B7A86]">
                      Synchronizes every active and invited student across all batches.
                    </div>
                  </div>
                </label>

                {selectedBatchId && selectedBatchId !== 'all' ? (
                  <label className="flex items-start gap-3 p-3.5 rounded-[12px] border border-[#DCE5EB] cursor-pointer hover:bg-[#F8FBFE]">
                    <input
                      type="radio"
                      name="sfSyncScope"
                      value="batch"
                      checked={scope === 'batch'}
                      onChange={() => setScope('batch')}
                      className="mt-1 accent-[#1E88E5]"
                    />
                    <div>
                      <div className="text-[13px] font-bold text-[#1B2124]">
                        Selected batch only ({selectedBatchCode || 'Filtered Batch'})
                      </div>
                      <div className="text-[12px] text-[#6B7A86]">
                        Synchronizes {totalStudents} student(s) currently filtered in this batch.
                      </div>
                    </div>
                  </label>
                ) : null}
              </div>

              {syncing ? (
                <div className="p-4 rounded-[12px] bg-[#F0F7FF] border border-[#BFDBFE] flex items-center gap-3 text-[13px] text-[#1E40AF]">
                  <Loader2 size={18} className="animate-spin shrink-0" />
                  <span>
                    Syncing Trailhead & Salesforce status for college students… Please keep this dialog open.
                  </span>
                </div>
              ) : null}
            </>
          ) : (
            <div className="space-y-4">
              <div className="p-4 rounded-[12px] bg-[#E7F8F0] border border-[#BBF7D0] flex items-start gap-3">
                <CheckCircle2 size={20} className="text-[#059669] shrink-0 mt-0.5" />
                <div>
                  <div className="text-[14px] font-bold text-[#065F46]">
                    Synchronization Complete
                  </div>
                  <p className="text-[12.5px] text-[#047857] mt-0.5">
                    Processed {result.totalAttempted} student(s) in {Math.max(1, Math.round((result.durationMs || 0) / 100) / 10)}s.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-3 rounded-[10px] bg-[#E7F8F0] text-[#059669]">
                  <div className="text-[11px] font-semibold uppercase">Synced</div>
                  <div className="text-[20px] font-extrabold mt-0.5">{result.syncedCount}</div>
                </div>
                <div className="p-3 rounded-[10px] bg-[#F1F5F9] text-[#475569]">
                  <div className="text-[11px] font-semibold uppercase">Skipped</div>
                  <div className="text-[20px] font-extrabold mt-0.5">{result.skippedCount}</div>
                </div>
                <div className="p-3 rounded-[10px] bg-[#FEF2F2] text-[#DC2626]">
                  <div className="text-[11px] font-semibold uppercase">Failed</div>
                  <div className="text-[20px] font-extrabold mt-0.5">{result.failedCount}</div>
                </div>
              </div>

              {(result.results || []).length > 0 ? (
                <div className="border border-[#E7EEF2] rounded-[12px] overflow-x-auto max-h-[220px] overflow-y-auto">
                  <table className="w-full text-left border-collapse text-[12px] min-w-[420px]">
                    <thead className="bg-[#F8FAFC] border-b border-[#E7EEF2] sticky top-0">
                      <tr>
                        <th className="py-2 px-3 font-semibold text-[#5C6B73]">Student</th>
                        <th className="py-2 px-3 font-semibold text-[#5C6B73]">Outcome</th>
                        <th className="py-2 px-3 font-semibold text-[#5C6B73]">Detail</th>
                      </tr>
                    </thead>
                    <tbody>
                      {result.results.map((r) => (
                        <tr key={r.studentId} className="border-b border-[#EEF3F6] last:border-b-0">
                          <td className="py-2 px-3 font-semibold text-[#1B2124]">{r.fullName}</td>
                          <td className="py-2 px-3">
                            <span
                              className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                                r.status === 'SYNCED'
                                  ? 'bg-[#E7F8F0] text-[#059669]'
                                  : r.status === 'FAILED'
                                    ? 'bg-[#FEF2F2] text-[#DC2626]'
                                    : 'bg-[#F1F5F9] text-[#64748B]'
                              }`}
                            >
                              {r.status}
                            </span>
                          </td>
                          <td className="py-2 px-3 text-[#5C6B73]">{r.message}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : null}
            </div>
          )}
        </div>

        <div className="px-4 sm:px-6 py-4 border-t border-[#EEF3F6] flex flex-wrap items-center justify-end gap-2.5 shrink-0">
          <button
            type="button"
            disabled={syncing}
            onClick={onClose}
            className="px-4 py-2 rounded-[10px] border border-[#DCE5EB] bg-white hover:bg-[#F4F8FA] text-[13px] font-semibold text-[#4D595E] disabled:opacity-50 cursor-pointer"
          >
            {result ? 'Close' : 'Cancel'}
          </button>
          {!result ? (
            <button
              type="button"
              disabled={syncing}
              onClick={handleStartSync}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-[10px] bg-[#1E88E5] hover:bg-[#1976D2] text-white text-[13px] font-semibold disabled:opacity-60 cursor-pointer"
            >
              <RefreshCw size={14} className={syncing ? 'animate-spin' : ''} />
              <span>{syncing ? 'Syncing…' : 'Start Salesforce Sync'}</span>
            </button>
          ) : null}
        </div>
      </div>
    </ModalPortal>
  );
}
