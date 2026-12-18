import React, { useId } from 'react';

export function PlatformLogoMark({
  brand,
  compact = false,
  iconOnlySalesforce = false,
  iconOnly = false,
}) {
  const uid = useId().replace(/:/g, '');
  const agentforceGradId = `agentforceGrad-${uid}`;
  const heightCls = compact ? 'h-6' : 'h-7';
  const showSalesforceText = !iconOnlySalesforce && !iconOnly;
  const showSalesforceCloudWordmark = iconOnlySalesforce || iconOnly;

  switch (brand) {
    case 'salesforce':
      return (
        <span className={`inline-flex items-center gap-1.5 ${heightCls}`} aria-label="Salesforce">
          <svg viewBox="0 0 48 34" className="h-full w-auto" aria-hidden="true">
            <path
              d="M20.2 5.4c2.1-2.2 5-3.4 8.1-3.4 4.7 0 8.8 2.9 10.4 7.1a8.8 8.8 0 0 1 2.2-.3c4 0 7.1 3.2 7.1 7.2 0 4-3.2 7.2-7.1 7.2H11.1C6.1 23.2 2 19.1 2 14.1c0-4.4 3.1-8.1 7.3-8.9A10.1 10.1 0 0 1 18 1.5c.8 0 1.5.1 2.2.3v3.6Z"
              fill="#00A1E0"
            />
            {showSalesforceCloudWordmark ? (
              <text
                x="24.5"
                y="16.5"
                textAnchor="middle"
                fill="#FFFFFF"
                fontSize="6.6"
                fontWeight="800"
                fontFamily="var(--font-plus-jakarta-sans), 'Plus Jakarta Sans', system-ui, sans-serif"
              >
                salesforce
              </text>
            ) : null}
          </svg>
          {showSalesforceText ? (
            <span className="text-[14px] font-extrabold tracking-tight text-[#032D60]">
              salesforce
            </span>
          ) : null}
        </span>
      );

    case 'agentforce':
      return (
        <span className={`inline-flex items-center gap-1.5 ${heightCls}`} aria-label="Agentforce">
          <svg viewBox="0 0 28 28" className="h-full w-auto" aria-hidden="true">
            <defs>
              <linearGradient id={agentforceGradId} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#0176D3" />
                <stop offset="100%" stopColor="#7C3AED" />
              </linearGradient>
            </defs>
            <rect x="2" y="2" width="24" height="24" rx="7" fill={`url(#${agentforceGradId})`} />
            <path
              d="M14 6.5 15.8 11.7 21 13.5 15.8 15.3 14 20.5 12.2 15.3 7 13.5 12.2 11.7Z"
              fill="#FFFFFF"
            />
          </svg>
          {!iconOnly ? (
            <span className="text-[14px] font-extrabold tracking-tight text-[#141c24]">
              Agentforce <span className="font-semibold text-[#1a6fe0]">AI</span>
            </span>
          ) : null}
        </span>
      );

    case 'tableau':
      return (
        <span className={`inline-flex items-center gap-1.5 ${heightCls}`} aria-label="Tableau">
          <svg viewBox="0 0 28 28" className="h-full w-auto" aria-hidden="true">
            <path d="M13 3h2v6h-2zM10 5h8v2h-8z" fill="#E97627" />
            <path d="M13 19h2v6h-2zM10 21h8v2h-8z" fill="#5C8BB8" />
            <path d="M3 13h6v2H3zM5 10h2v8H5z" fill="#E97627" />
            <path d="M19 13h6v2h-6zM21 10h2v8h-2z" fill="#7099A6" />
            <path d="M12.7 10h2.6v8h-2.6zM10 12.7h8v2.6h-8z" fill="#1F4E78" />
          </svg>
          {!iconOnly ? (
            <span className="text-[14px] font-extrabold tracking-tight text-[#1F4E78]">
              tableau
            </span>
          ) : null}
        </span>
      );

    case 'mulesoft':
      return (
        <span className={`inline-flex items-center gap-1.5 ${heightCls}`} aria-label="MuleSoft">
          <svg viewBox="0 0 28 28" className="h-full w-auto" aria-hidden="true">
            <circle cx="14" cy="14" r="11.5" fill="none" stroke="#00A0DF" strokeWidth="2.4" />
            <path
              d="M8.5 18.5V9.8l5.5 6.4 5.5-6.4v8.7"
              fill="none"
              stroke="#00A0DF"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <span className="text-[14px] font-extrabold tracking-tight text-[#082B4B]">
            MuleSoft
          </span>
        </span>
      );

    case 'sap':
      return (
        <span className={`inline-flex items-center ${heightCls}`} aria-label="SAP">
          <svg viewBox="0 0 56 26" className="h-full w-auto" aria-hidden="true">
            <polygon points="0,0 56,0 44,26 0,26" fill="#008FD3" />
            <text
              x="22"
              y="18.5"
              textAnchor="middle"
              fill="#FFFFFF"
              fontSize="14.5"
              fontWeight="900"
              fontFamily="var(--font-plus-jakarta-sans), 'Plus Jakarta Sans', system-ui, sans-serif"
              letterSpacing="0.5"
            >
              SAP
            </text>
          </svg>
        </span>
      );

    case 'servicenow':
      return (
        <span className={`inline-flex items-center gap-1 ${heightCls}`} aria-label="ServiceNow">
          <span className="text-[14.5px] font-extrabold tracking-tight text-[#1B2124]">
            service
          </span>
          <span className="inline-flex items-center text-[14.5px] font-extrabold tracking-tight text-[#1B2124]">
            n
            <svg viewBox="0 0 18 18" className="w-3.5 h-3.5 mx-[0.5px]" aria-hidden="true">
              <circle cx="9" cy="9" r="6.5" fill="none" stroke="#62D84E" strokeWidth="3.5" />
            </svg>
            w
          </span>
        </span>
      );

    default:
      return <span className="text-[13px] font-bold text-[#1B2124]">{brand}</span>;
  }
}
