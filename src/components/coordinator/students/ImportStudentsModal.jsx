import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Loader2,
  Upload,
  X,
} from 'lucide-react';
import SearchableSelect from '../../common/SearchableSelect.jsx';
import ModalPortal from '../../common/ModalPortal.jsx';
import { coordinatorStudentService } from '../../../services/coordinatorStudentService.js';

export default function ImportStudentsModal({
  open,
  options = {},
  defaultCollegeId = 'all',
  defaultBatchId = '',
  service = coordinatorStudentService,
  onClose,
  onImported,
}) {
  const batches = options?.batches || [];
  const [file, setFile] = useState(null);
  const [batchId, setBatchId] = useState('');
  const [preview, setPreview] = useState(null);
  const [result, setResult] = useState(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [importing, setImporting] = useState(false);
  const [downloadingTemplate, setDownloadingTemplate] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setFile(null);
    setPreview(null);
    setResult(null);
    setError('');
    setBatchId(defaultBatchId && defaultBatchId !== 'all' ? defaultBatchId : batches[0]?.id || '');
  }, [open, defaultBatchId, batches]);

  const batchOptions = useMemo(
    () => batches.map((b) => ({ value: b.id, label: `${b.code} — ${b.name}` })),
    [batches],
  );

  if (!open) return null;

  const handleDownloadTemplate = async () => {
    setDownloadingTemplate(true);
    try {
      const blob = await service.downloadTemplateBlob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'student-import-template.csv';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err?.message || 'Unable to download CSV template.');
    } finally {
      setDownloadingTemplate(false);
    }
  };

  const handleFilePick = async (pickedFile) => {
    setFile(pickedFile || null);
    setResult(null);
    setPreview(null);
    setError('');
    if (!pickedFile) return;

    setLoadingPreview(true);
    try {
      const fd = new FormData();
      fd.append('file', pickedFile);
      if (defaultCollegeId && defaultCollegeId !== 'all') fd.append('collegeId', defaultCollegeId);
      if (batchId) fd.append('batchId', batchId);
      fd.append('previewOnly', 'true');
      const data = await service.previewCsv(fd);
      setPreview(data);
    } catch (err) {
      setError(err?.message || 'Unable to parse uploaded CSV file.');
    } finally {
      setLoadingPreview(false);
    }
  };

  const handleConfirmImport = async () => {
    if (!file) return;
    setImporting(true);
    setError('');
    try {
      const fd = new FormData();
      fd.append('file', file);
      if (defaultCollegeId && defaultCollegeId !== 'all') fd.append('collegeId', defaultCollegeId);
      if (batchId) fd.append('batchId', batchId);
      fd.append('previewOnly', 'false');
      const data = await service.importCsv(fd);
      setResult(data);
      onImported?.(data);
    } catch (err) {
      setError(err?.message || 'Import failed.');
    } finally {
      setImporting(false);
    }
  };

  return (
    <ModalPortal onClose={onClose} closeOnBackdrop={!importing} closeOnEscape={!importing}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="import-csv-modal-title"
        className="my-auto mx-auto bg-white rounded-[18px] border border-[#E1E8EE] shadow-xl w-full max-w-[740px] max-h-[calc(100dvh-24px)] sm:max-h-[90dvh] flex flex-col overflow-hidden"
      >
        <div className="px-4 sm:px-6 py-4 border-b border-[#EEF3F6] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-[10px] bg-[#E7F8F0] text-[#059669] flex items-center justify-center">
              <FileSpreadsheet size={18} />
            </div>
            <div>
              <h2 id="import-csv-modal-title" className="text-[16px] font-bold text-[#1B2124]">
                Import Students via CSV
              </h2>
              <p className="text-[12px] text-[#6B7A86]">
                Upload student roster with duplicate and header validation before saving
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-8 h-8 rounded-[8px] flex items-center justify-center text-[#6B7A86] hover:bg-[#F4F8FA] cursor-pointer"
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
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                <div className="flex-1">
                  <label className="block text-[12px] font-semibold text-[#334155] mb-1">
                    Default Batch (when batch_code is blank in CSV)
                  </label>
                  <SearchableSelect
                    value={batchId}
                    onChange={(val) => {
                      setBatchId(val);
                      if (file) handleFilePick(file);
                    }}
                    options={batchOptions}
                    placeholder="Select default batch..."
                    className="w-full h-[38px] px-3 rounded-[10px] border border-[#DCE5EB] bg-white text-[13px] text-[#1B2124] focus:outline-none focus:border-[#1E88E5]"
                  />
                </div>

                <button
                  type="button"
                  onClick={handleDownloadTemplate}
                  disabled={downloadingTemplate}
                  className="inline-flex items-center gap-2 h-[38px] px-3.5 rounded-[10px] border border-[#DCE5EB] bg-white hover:bg-[#F4F8FA] text-[12.5px] font-semibold text-[#1B2124] cursor-pointer shrink-0"
                >
                  <Download size={14} />
                  <span>{downloadingTemplate ? 'Downloading…' : 'Download CSV template'}</span>
                </button>
              </div>

              <label className="block border-2 border-dashed border-[#CBD5E1] hover:border-[#1E88E5] rounded-[14px] p-6 text-center cursor-pointer transition-colors bg-[#F8FAFC]">
                <input
                  type="file"
                  accept=".csv,.xlsx"
                  className="sr-only"
                  onChange={(e) => handleFilePick(e.target.files?.[0])}
                />
                <Upload size={24} className="mx-auto text-[#1E88E5] mb-2" />
                <div className="text-[13.5px] font-semibold text-[#1B2124]">
                  {file ? file.name : 'Click to choose a .csv or .xlsx file'}
                </div>
                <p className="text-[12px] text-[#6B7A86] mt-1">
                  Required columns: full_name, email. Optional: student_id, mobile_number, salesforce_username, trailblazer_username, batch_code, programme
                </p>
              </label>

              {loadingPreview ? (
                <div className="py-6 flex items-center justify-center gap-2 text-[13px] text-[#5C6B73]">
                  <Loader2 size={16} className="animate-spin text-[#1E88E5]" />
                  <span>Validating CSV rows and checking duplicates…</span>
                </div>
              ) : null}

              {preview ? (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="p-3 rounded-[10px] bg-[#E7F8F0] text-[#059669]">
                      <div className="text-[11px] font-semibold uppercase">Ready to Import</div>
                      <div className="text-[20px] font-extrabold mt-0.5">{preview.validCount}</div>
                    </div>
                    <div className="p-3 rounded-[10px] bg-[#FEF6E7] text-[#D97706]">
                      <div className="text-[11px] font-semibold uppercase">Duplicates Skipped</div>
                      <div className="text-[20px] font-extrabold mt-0.5">{preview.duplicateCount}</div>
                    </div>
                    <div className="p-3 rounded-[10px] bg-[#FEF2F2] text-[#DC2626]">
                      <div className="text-[11px] font-semibold uppercase">Invalid Rows</div>
                      <div className="text-[20px] font-extrabold mt-0.5">{preview.errorCount}</div>
                    </div>
                  </div>

                  <div className="border border-[#E7EEF2] rounded-[12px] overflow-x-auto max-h-[240px] overflow-y-auto">
                    <table className="w-full text-left border-collapse text-[12px] min-w-[460px]">
                      <thead className="bg-[#F8FAFC] border-b border-[#E7EEF2] sticky top-0">
                        <tr>
                          <th className="py-2 px-3 font-semibold text-[#5C6B73]">Row</th>
                          <th className="py-2 px-3 font-semibold text-[#5C6B73]">Student</th>
                          <th className="py-2 px-3 font-semibold text-[#5C6B73]">Batch</th>
                          <th className="py-2 px-3 font-semibold text-[#5C6B73]">Validation</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(preview.previewRows || []).map((row) => (
                          <tr key={row.rowNumber} className="border-b border-[#EEF3F6] last:border-b-0">
                            <td className="py-2 px-3 text-[#6B7A86]">#{row.rowNumber}</td>
                            <td className="py-2 px-3">
                              <div className="font-semibold text-[#1B2124]">{row.fullName || '—'}</div>
                              <div className="text-[11px] text-[#6B7A86]">{row.email || '—'}</div>
                            </td>
                            <td className="py-2 px-3 text-[#1B2124]">{row.batchCode}</td>
                            <td className="py-2 px-3">
                              {row.status === 'VALID' ? (
                                <span className="inline-flex px-2 py-0.5 rounded-full bg-[#E7F8F0] text-[#059669] font-semibold">
                                  Valid
                                </span>
                              ) : row.status === 'DUPLICATE' ? (
                                <span className="text-[#D97706] font-medium">{row.reason}</span>
                              ) : (
                                <span className="text-[#DC2626] font-medium">{row.reason}</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : null}
            </>
          ) : (
            <div className="space-y-4 py-2">
              <div className="p-4 rounded-[12px] bg-[#E7F8F0] border border-[#BBF7D0] flex items-start gap-3">
                <CheckCircle2 size={20} className="text-[#059669] shrink-0 mt-0.5" />
                <div>
                  <div className="text-[14px] font-bold text-[#065F46]">
                    CSV Import Complete
                  </div>
                  <p className="text-[12.5px] text-[#047857] mt-0.5">
                    Imported {result.importedCount} student(s), skipped {result.skippedCount} duplicate(s), {result.errorCount} failed.
                  </p>
                </div>
              </div>

              {(result.skipped?.length > 0 || result.errors?.length > 0) ? (
                <div className="border border-[#E7EEF2] rounded-[12px] p-3 max-h-[200px] overflow-y-auto space-y-1.5 text-[12px]">
                  {[...(result.skipped || []), ...(result.errors || [])].map((item, idx) => (
                    <div key={idx} className="flex items-center justify-between text-[#4D595E]">
                      <span>
                        Row #{item.row} ({item.email || 'unknown'})
                      </span>
                      <span className="text-[#D97706] font-medium">{item.reason}</span>
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
          )}
        </div>

        <div className="px-4 sm:px-6 py-4 border-t border-[#EEF3F6] flex flex-wrap items-center justify-end gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-[10px] border border-[#DCE5EB] bg-white hover:bg-[#F4F8FA] text-[13px] font-semibold text-[#4D595E] cursor-pointer"
          >
            {result ? 'Done' : 'Cancel'}
          </button>
          {!result ? (
            <button
              type="button"
              disabled={!preview || preview.validCount === 0 || importing}
              onClick={handleConfirmImport}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-[10px] bg-[#1E88E5] hover:bg-[#1976D2] text-white text-[13px] font-semibold disabled:opacity-50 cursor-pointer"
            >
              {importing ? <Loader2 size={14} className="animate-spin" /> : null}
              <span>Import {preview?.validCount || 0} valid student(s)</span>
            </button>
          ) : null}
        </div>
      </div>
    </ModalPortal>
  );
}
