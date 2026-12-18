import React, { useEffect, useMemo, useState } from 'react';
import { CalendarPlus, Loader2, SquarePen, X } from 'lucide-react';
import SearchableSelect from '../../common/SearchableSelect.jsx';
import ModalPortal from '../../common/ModalPortal.jsx';
import { adminSessionsService } from '../../../services/adminSessionsService.js';

function to24hFallback(timeRange, part) {
  const str = String(timeRange || '');
  const parts = str.split(/[–-]/).map((s) => s.trim());
  const raw = part === 'end' ? parts[1] : parts[0];
  if (!raw) return part === 'end' ? '09:00' : '07:00';
  const match = /^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i.exec(raw);
  if (!match) return part === 'end' ? '09:00' : '07:00';
  let hour = Number(match[1]);
  const mins = match[2];
  const meridiem = (match[3] || '').toUpperCase();
  if (meridiem === 'PM' && hour < 12) hour += 12;
  if (meridiem === 'AM' && hour === 12) hour = 0;
  return `${String(hour).padStart(2, '0')}:${mins}`;
}

export default function ScheduleSessionModal({
  open,
  session = null,
  colleges = [],
  batches = [],
  trainers = [],
  modules = [],
  defaultCollegeId = 'all',
  defaultBatchId = 'all',
  onClose,
  onSaved,
}) {
  const isEdit = Boolean(session?.batchId && session?.sessionNumber);

  const [form, setForm] = useState({
    collegeId: '',
    batchId: '',
    title: '',
    moduleCode: 'M1',
    scheduledDate: '',
    startTime: '07:00',
    endTime: '09:00',
    trainerId: '',
    trainerName: '',
    materials: '',
    description: '',
    status: 'UPCOMING',
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError('');
    setFieldErrors({});

    if (session?.batchId && session?.sessionNumber) {
      const matchedTrainer = trainers.find(
        (t) => t.id === session.trainerId || t.fullName === session.trainerName,
      );
      setForm({
        collegeId: session.collegeId || '',
        batchId: session.batchId || '',
        title: session.title || '',
        moduleCode: session.moduleCode || modules[0]?.code || 'M1',
        scheduledDate: session.scheduledDate || new Date().toISOString().slice(0, 10),
        startTime: session.startTime || to24hFallback(session.timeRange, 'start'),
        endTime: session.endTime || to24hFallback(session.timeRange, 'end'),
        trainerId: matchedTrainer?.id || session.trainerId || '',
        trainerName: session.trainerName || matchedTrainer?.fullName || '',
        materials: session.materials || '',
        description: session.description || '',
        status: session.status || 'UPCOMING',
      });
    } else {
      const initCollege =
        defaultCollegeId && defaultCollegeId !== 'all'
          ? defaultCollegeId
          : colleges[0]?.id || '';
      const scopedBatches = initCollege
        ? batches.filter((b) => b.collegeId === initCollege)
        : batches;
      const initBatch =
        defaultBatchId &&
        defaultBatchId !== 'all' &&
        scopedBatches.some((b) => b.id === defaultBatchId)
          ? scopedBatches.find((b) => b.id === defaultBatchId)
          : scopedBatches[0] || null;
      const initTrainer =
        trainers.find((t) => t.id === initBatch?.trainerId) || trainers[0] || null;

      setForm({
        collegeId: initCollege,
        batchId: initBatch?.id || '',
        title: '',
        moduleCode: modules[0]?.code || 'M1',
        scheduledDate: new Date().toISOString().slice(0, 10),
        startTime: '07:00',
        endTime: '09:00',
        trainerId: initTrainer?.id || '',
        trainerName: initBatch?.trainerName || initTrainer?.fullName || '',
        materials: '',
        description: '',
        status: 'UPCOMING',
      });
    }
  }, [open, session, colleges, batches, trainers, modules, defaultCollegeId, defaultBatchId]);

  const collegeOptions = useMemo(
    () => colleges.map((c) => ({ value: c.id, label: c.name || c.code })),
    [colleges],
  );

  const filteredBatches = useMemo(() => {
    if (!form.collegeId) return batches;
    return batches.filter((b) => b.collegeId === form.collegeId);
  }, [batches, form.collegeId]);

  const batchOptions = useMemo(
    () =>
      filteredBatches.map((b) => ({
        value: b.id,
        label: b.code ? `${b.code} · ${b.name}` : b.name,
      })),
    [filteredBatches],
  );

  const moduleOptions = useMemo(
    () =>
      modules.map((m) => ({
        value: m.code,
        label: m.label || `${m.code} · ${m.name}`,
      })),
    [modules],
  );

  const trainerOptions = useMemo(() => {
    const list = trainers.map((t) => ({
      value: t.id,
      label: t.fullName,
    }));
    if (form.trainerName && !list.some((t) => t.label === form.trainerName) && !form.trainerId) {
      list.unshift({ value: form.trainerName, label: form.trainerName });
    }
    return list;
  }, [trainers, form.trainerId, form.trainerName]);

  const statusOptions = [
    { value: 'UPCOMING', label: 'Upcoming' },
    { value: 'COMPLETED', label: 'Completed' },
    { value: 'LIVE', label: 'Live now' },
    { value: 'CANCELLED', label: 'Cancelled' },
  ];

  if (!open) return null;

  const setField = (key, val) => {
    setForm((prev) => ({ ...prev, [key]: val }));
    if (fieldErrors[key]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  };

  const handleCollegeChange = (nextCollegeId) => {
    const nextBatches = batches.filter((b) => b.collegeId === nextCollegeId);
    const firstBatch = nextBatches[0] || null;
    const batchTrainer = trainers.find((t) => t.id === firstBatch?.trainerId);
    setForm((prev) => ({
      ...prev,
      collegeId: nextCollegeId,
      batchId: firstBatch?.id || '',
      trainerId: batchTrainer?.id || prev.trainerId,
      trainerName: batchTrainer?.fullName || firstBatch?.trainerName || prev.trainerName,
    }));
    setFieldErrors((prev) => {
      const next = { ...prev };
      delete next.collegeId;
      delete next.batchId;
      return next;
    });
  };

  const handleBatchChange = (nextBatchId) => {
    const selectedBatch = batches.find((b) => b.id === nextBatchId);
    const batchTrainer = trainers.find((t) => t.id === selectedBatch?.trainerId);
    setForm((prev) => ({
      ...prev,
      batchId: nextBatchId,
      trainerId: batchTrainer?.id || prev.trainerId,
      trainerName: batchTrainer?.fullName || selectedBatch?.trainerName || prev.trainerName,
    }));
    if (fieldErrors.batchId) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next.batchId;
        return next;
      });
    }
  };

  const handleTrainerChange = (val) => {
    const found = trainers.find((t) => t.id === val);
    setForm((prev) => ({
      ...prev,
      trainerId: found ? found.id : '',
      trainerName: found ? found.fullName : val,
    }));
    if (fieldErrors.trainerId) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next.trainerId;
        return next;
      });
    }
  };

  const validate = () => {
    const errs = {};
    if (!form.collegeId && !isEdit) errs.collegeId = 'Please select a College.';
    if (!form.batchId) errs.batchId = 'Please select a Batch.';
    if (!form.title.trim() || form.title.trim().length < 2) {
      errs.title = 'Session Topic is required (min 2 characters).';
    }
    if (!form.moduleCode) errs.moduleCode = 'Please select a Module.';
    if (!form.scheduledDate) errs.scheduledDate = 'Session Date is required.';
    if (!form.startTime) errs.startTime = 'Start Time is required.';
    if (!form.endTime) {
      errs.endTime = 'End Time is required.';
    } else if (form.startTime && form.endTime <= form.startTime) {
      errs.endTime = 'End Time must be after Start Time.';
    }
    if (!form.trainerId && !form.trainerName.trim()) {
      errs.trainerId = 'Please select a Trainer.';
    }
    return errs;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const errs = validate();
    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      setError('Please complete all required session details.');
      return;
    }

    setSaving(true);
    setError('');
    setFieldErrors({});
    try {
      const payload = {
        collegeId: form.collegeId,
        batchId: form.batchId,
        title: form.title.trim(),
        moduleCode: form.moduleCode,
        scheduledDate: form.scheduledDate,
        startTime: form.startTime,
        endTime: form.endTime,
        trainerId: form.trainerId || undefined,
        trainerName: form.trainerName || undefined,
        materials: form.materials.trim(),
        description: form.description.trim(),
        ...(isEdit ? { status: form.status } : {}),
      };

      const saved = isEdit
        ? await adminSessionsService.updateSession(session.batchId, session.sessionNumber, payload)
        : await adminSessionsService.createSession(payload);

      onSaved?.(saved, isEdit);
      onClose?.();
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || 'Unable to save session.');
    } finally {
      setSaving(false);
    }
  };

  const inputCls =
    'w-full h-[38px] px-3 rounded-[10px] border border-[#DCE5EB] bg-white text-[13px] text-[#1B2124] focus:outline-none focus:border-[#1E88E5] focus:ring-2 focus:ring-[#1E88E5]/15';

  return (
    <ModalPortal onClose={onClose} closeOnBackdrop={!saving} closeOnEscape={!saving}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="schedule-session-title"
        className="my-auto mx-auto bg-white rounded-[18px] border border-[#E1E8EE] shadow-xl w-full max-w-[680px] max-h-[calc(100dvh-24px)] sm:max-h-[90dvh] flex flex-col overflow-hidden"
      >
        <div className="px-4 sm:px-6 py-4 border-b border-[#EEF3F6] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-[10px] bg-[#EBF4FF] text-[#1E88E5] flex items-center justify-center">
              {isEdit ? <SquarePen size={18} /> : <CalendarPlus size={18} />}
            </div>
            <div>
              <h2 id="schedule-session-title" className="text-[16px] font-bold text-[#1B2124]">
                {isEdit ? `Edit Session #${session.sessionNumber}` : 'Schedule Session'}
              </h2>
              <p className="text-[12px] text-[#6B7A86]">
                {isEdit
                  ? `${session.batchCode} · Update timing, trainer, materials, or status`
                  : 'Create a training session and assign trainer, timing, and materials'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close session modal"
            className="w-8 h-8 rounded-[8px] flex items-center justify-center text-[#6B7A86] hover:bg-[#F4F8FA] cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="flex flex-col flex-1 min-h-0">
          <div className="p-4 sm:p-6 overflow-y-auto flex-1 min-h-0 space-y-4">
          {error ? (
            <div className="p-3 rounded-[10px] bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-[12.5px]">
              {error}
            </div>
          ) : null}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* College */}
            <div>
              <label htmlFor="sess-college" className="block text-[12px] font-semibold text-[#334155] mb-1">
                College *
              </label>
              <SearchableSelect
                id="sess-college"
                value={form.collegeId}
                onChange={handleCollegeChange}
                options={collegeOptions}
                placeholder="Select college"
                searchPlaceholder="Search college..."
                disabled={isEdit}
                className={`${inputCls} cursor-pointer disabled:bg-[#F8FAFC] disabled:text-[#64748B]`}
              />
              {fieldErrors.collegeId ? (
                <p className="text-[11px] text-[#DC2626] mt-1">{fieldErrors.collegeId}</p>
              ) : null}
            </div>

            {/* Batch */}
            <div>
              <label htmlFor="sess-batch" className="block text-[12px] font-semibold text-[#334155] mb-1">
                Batch *
              </label>
              <SearchableSelect
                id="sess-batch"
                value={form.batchId}
                onChange={handleBatchChange}
                options={batchOptions}
                placeholder="Select batch"
                searchPlaceholder="Search batch..."
                disabled={isEdit}
                className={`${inputCls} cursor-pointer disabled:bg-[#F8FAFC] disabled:text-[#64748B]`}
              />
              {fieldErrors.batchId ? (
                <p className="text-[11px] text-[#DC2626] mt-1">{fieldErrors.batchId}</p>
              ) : null}
            </div>

            {/* Session Topic */}
            <div className="sm:col-span-2">
              <label htmlFor="sess-topic" className="block text-[12px] font-semibold text-[#334155] mb-1">
                Session Topic *
              </label>
              <input
                id="sess-topic"
                type="text"
                value={form.title}
                onChange={(e) => setField('title', e.target.value)}
                placeholder="e.g. BRD & user-story writing"
                className={inputCls}
                required
              />
              {fieldErrors.title ? (
                <p className="text-[11px] text-[#DC2626] mt-1">{fieldErrors.title}</p>
              ) : null}
            </div>

            {/* Module */}
            <div>
              <label htmlFor="sess-module" className="block text-[12px] font-semibold text-[#334155] mb-1">
                Module *
              </label>
              <SearchableSelect
                id="sess-module"
                value={form.moduleCode}
                onChange={(val) => setField('moduleCode', val)}
                options={moduleOptions}
                searchPlaceholder="Search module..."
                className={`${inputCls} cursor-pointer`}
              />
              {fieldErrors.moduleCode ? (
                <p className="text-[11px] text-[#DC2626] mt-1">{fieldErrors.moduleCode}</p>
              ) : null}
            </div>

            {/* Session Date */}
            <div>
              <label htmlFor="sess-date" className="block text-[12px] font-semibold text-[#334155] mb-1">
                Session Date *
              </label>
              <input
                id="sess-date"
                type="date"
                value={form.scheduledDate}
                onChange={(e) => setField('scheduledDate', e.target.value)}
                className={inputCls}
                required
              />
              {fieldErrors.scheduledDate ? (
                <p className="text-[11px] text-[#DC2626] mt-1">{fieldErrors.scheduledDate}</p>
              ) : null}
            </div>

            {/* Start Time */}
            <div>
              <label htmlFor="sess-start" className="block text-[12px] font-semibold text-[#334155] mb-1">
                Start Time *
              </label>
              <input
                id="sess-start"
                type="time"
                value={form.startTime}
                onChange={(e) => setField('startTime', e.target.value)}
                className={inputCls}
                required
              />
              {fieldErrors.startTime ? (
                <p className="text-[11px] text-[#DC2626] mt-1">{fieldErrors.startTime}</p>
              ) : null}
            </div>

            {/* End Time */}
            <div>
              <label htmlFor="sess-end" className="block text-[12px] font-semibold text-[#334155] mb-1">
                End Time *
              </label>
              <input
                id="sess-end"
                type="time"
                value={form.endTime}
                onChange={(e) => setField('endTime', e.target.value)}
                className={inputCls}
                required
              />
              {fieldErrors.endTime ? (
                <p className="text-[11px] text-[#DC2626] mt-1">{fieldErrors.endTime}</p>
              ) : null}
            </div>

            {/* Trainer */}
            <div>
              <label htmlFor="sess-trainer" className="block text-[12px] font-semibold text-[#334155] mb-1">
                Trainer *
              </label>
              <SearchableSelect
                id="sess-trainer"
                value={form.trainerId || form.trainerName}
                onChange={handleTrainerChange}
                options={trainerOptions}
                placeholder="Select trainer"
                searchPlaceholder="Search trainer..."
                className={`${inputCls} cursor-pointer`}
              />
              {fieldErrors.trainerId ? (
                <p className="text-[11px] text-[#DC2626] mt-1">{fieldErrors.trainerId}</p>
              ) : null}
            </div>

            {/* Status (in Edit mode) or Materials */}
            {isEdit ? (
              <div>
                <label htmlFor="sess-status" className="block text-[12px] font-semibold text-[#334155] mb-1">
                  Status
                </label>
                <SearchableSelect
                  id="sess-status"
                  value={form.status}
                  onChange={(val) => setField('status', val)}
                  options={statusOptions}
                  className={`${inputCls} cursor-pointer`}
                />
              </div>
            ) : null}

            <div className={isEdit ? 'sm:col-span-2' : ''}>
              <label htmlFor="sess-materials" className="block text-[12px] font-semibold text-[#334155] mb-1">
                Session Materials
              </label>
              <input
                id="sess-materials"
                type="text"
                value={form.materials}
                onChange={(e) => setField('materials', e.target.value)}
                placeholder="Slide deck URL, Trailhead link, or resource title"
                className={inputCls}
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="sess-desc" className="block text-[12px] font-semibold text-[#334155] mb-1">
                Session Description
              </label>
              <textarea
                id="sess-desc"
                rows={3}
                value={form.description}
                onChange={(e) => setField('description', e.target.value)}
                placeholder="Agenda, learning outcomes, and prerequisites for learners..."
                className="w-full px-3 py-2 rounded-[10px] border border-[#DCE5EB] bg-white text-[13px] text-[#1B2124] focus:outline-none focus:border-[#1E88E5] focus:ring-2 focus:ring-[#1E88E5]/15"
              />
            </div>
          </div>
          </div>

          <div className="px-4 sm:px-6 py-3 sm:py-4 border-t border-[#EEF3F6] bg-white flex flex-wrap items-center justify-end gap-2.5 shrink-0">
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
              className="inline-flex items-center gap-2 px-4 py-2 rounded-[10px] bg-[#1E88E5] hover:bg-[#1565C0] text-white text-[13px] font-semibold cursor-pointer disabled:opacity-50"
            >
              {saving ? <Loader2 size={14} className="animate-spin" /> : null}
              <span>{isEdit ? 'Save changes' : 'Schedule session'}</span>
            </button>
          </div>
        </form>
      </div>
    </ModalPortal>
  );
}
