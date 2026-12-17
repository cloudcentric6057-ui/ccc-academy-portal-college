import React from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, RotateCcw, Users } from 'lucide-react';
import StudentTableRow from './StudentTableRow.jsx';

const COLUMNS = [
  { key: 'name', label: 'Student', align: 'left' },
  { key: 'batch', label: 'Batch', align: 'left' },
  { key: 'salesforceVerificationStatus', label: 'SF Verification', align: 'left' },
  { key: 'salesforceCertified', label: 'Salesforce Certified', align: 'left' },
  { key: 'trailheadPoints', label: 'Trailhead pts', align: 'right' },
  { key: 'sandboxLogins30d', label: 'Sandbox logins (30d)', align: 'right' },
  { key: 'attendancePct', label: 'Attendance', align: 'right' },
  { key: 'lastSandboxLoginAt', label: 'Last Sandbox login', align: 'left' },
  { key: 'certificateDownloaded', label: 'Certificate Downloaded', align: 'left' },
];

function SortIcon({ active, order }) {
  if (!active) {
    return <ArrowUpDown size={12} className="text-[#94A3B8] opacity-0 group-hover:opacity-100 transition-opacity" />;
  }
  return order === 'desc' ? (
    <ArrowDown size={12} className="text-[#1E88E5]" />
  ) : (
    <ArrowUp size={12} className="text-[#1E88E5]" />
  );
}

export default function StudentsTable({
  items = [],
  loading = false,
  syncingStudentId = null,
  togglingStudentId = null,
  sortBy = 'name',
  sortOrder = 'asc',
  hasActiveFilters = false,
  onSort,
  onSelectStudent,
  onSyncStudent,
  onEditStudent,
  onToggleLock,
  onResetFilters,
}) {
  return (
    <div className="w-full overflow-x-auto">
      <table className="w-full border-collapse text-left min-w-[920px]">
        <thead>
          <tr className="bg-[#F8FAFC] border-b border-[#E7EEF2]">
            {COLUMNS.map((col, idx) => {
              const isActive = sortBy === col.key;
              const isRight = col.align === 'right';
              const padX = idx === 0 ? 'px-4' : 'px-3';

              return (
                <th
                  key={col.key}
                  scope="col"
                  className={`py-3 ${padX} text-[12px] font-semibold text-[#5C6B73] whitespace-nowrap select-none ${
                    isRight ? 'text-right' : 'text-left'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSort?.(col.key)}
                    className={`group inline-flex items-center gap-1 hover:text-[#1B2124] transition-colors cursor-pointer ${
                      isRight ? 'flex-row-reverse' : ''
                    } ${isActive ? 'text-[#1B2124] font-bold' : ''}`}
                  >
                    <span>{col.label}</span>
                    <SortIcon active={isActive} order={sortOrder} />
                  </button>
                </th>
              );
            })}

            <th
              scope="col"
              className="py-3 px-4 text-right text-[12px] font-semibold text-[#5C6B73] whitespace-nowrap w-[140px]"
            >
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>

        <tbody className={loading ? 'opacity-60 transition-opacity' : ''}>
          {items.length === 0 ? (
            <tr>
              <td colSpan={COLUMNS.length + 1} className="py-14 px-6 text-center">
                <div className="mx-auto w-11 h-11 rounded-full bg-[#F1F5F9] text-[#64748B] flex items-center justify-center mb-3">
                  <Users size={20} />
                </div>
                <div className="text-[14px] font-bold text-[#1B2124]">
                  No students match your filters
                </div>
                <p className="text-[12.5px] text-[#6B7A86] mt-1">
                  {hasActiveFilters
                    ? 'Try clearing or adjusting your search and dropdown filters.'
                    : 'Enroll your first student or import students via CSV to get started.'}
                </p>
                {hasActiveFilters && onResetFilters ? (
                  <button
                    type="button"
                    onClick={onResetFilters}
                    className="mt-3 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-[8px] border border-[#DCE5EB] bg-white hover:bg-[#F4F8FA] text-[12.5px] font-semibold text-[#1B2124] cursor-pointer"
                  >
                    <RotateCcw size={13} />
                    <span>Reset filters</span>
                  </button>
                ) : null}
              </td>
            </tr>
          ) : (
            items.map((student) => (
              <StudentTableRow
                key={student.id}
                student={student}
                syncing={syncingStudentId === student.id}
                togglingStatus={togglingStudentId === student.id}
                onSelect={onSelectStudent}
                onSyncStudent={onSyncStudent}
                onEditStudent={onEditStudent}
                onToggleLock={onToggleLock}
              />
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
