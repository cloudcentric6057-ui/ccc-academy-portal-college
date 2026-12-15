import React from 'react';
import { Download, Loader2 } from 'lucide-react';

export default function ReportCard({
  icon: Icon,
  iconBg = 'bg-[#EBF4FF]',
  iconColor = 'text-[#1E88E5]',
  title,
  description,
  downloading = false,
  disabled = false,
  children,
  onDownload,
}) {
  return (
    <article className="bg-white rounded-[16px] border border-[#E7EEF2] shadow-[0_1px_3px_rgba(16,24,40,0.03)] p-5 sm:p-6 flex flex-col justify-between gap-4">
      <div>
        <div
          className={`w-9 h-9 rounded-[10px] ${iconBg} ${iconColor} flex items-center justify-center`}
          aria-hidden="true"
        >
          {Icon ? <Icon size={17} strokeWidth={2} /> : null}
        </div>

        <h2 className="text-[14.5px] font-bold text-[#1B2124] mt-3.5 leading-snug">
          {title}
        </h2>
        <p className="text-[12.5px] text-[#5C6B73] mt-1.5 leading-relaxed">
          {description}
        </p>

        {children ? <div className="mt-3.5">{children}</div> : null}
      </div>

      <div>
        <button
          type="button"
          onClick={onDownload}
          disabled={downloading || disabled}
          className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-[9px] border border-[#DCE5EB] bg-white hover:bg-[#F4F8FA] text-[12.5px] font-semibold text-[#1B2124] transition-colors disabled:opacity-50 cursor-pointer"
        >
          {downloading ? (
            <Loader2 size={13.5} className="animate-spin text-[#1E88E5]" />
          ) : (
            <Download size={13.5} className="text-[#4D595E]" />
          )}
          <span>{downloading ? 'Downloading…' : 'Download CSV'}</span>
        </button>
      </div>
    </article>
  );
}
