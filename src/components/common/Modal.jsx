import React, { useEffect, useRef, useState } from 'react';
import Icon from './Icon.jsx';
import ModalPortal from './ModalPortal.jsx';
import { btnClass } from '../../utils/uiClasses.js';

export default function Modal({
  title,
  wide = false,
  actions = [],
  closeLabel = 'Cancel',
  isForm = false,
  error = '',
  onSubmit,
  onClose,
  children,
}) {
  const backdropRef = useRef(null);
  const bodyRef = useRef(null);
  const [busyIdx, setBusyIdx] = useState(null);

  useEffect(() => {
    const prev = document.activeElement;
    const bd = backdropRef.current;

    const focusFirst = () => {
      if (!bd) return;
      const el =
        bd.querySelector('input:not([type=hidden]),select,textarea') ||
        bd.querySelector('[data-primary-btn]') ||
        bd.querySelector('[data-close]');
      if (el) el.focus();
    };
    const timer = setTimeout(focusFirst, 0);

    function onKey(e) {
      if (e.key === 'Escape') {
        if (document.querySelector('[data-searchable-select-open="true"]')) return;
        e.stopPropagation();
        onClose();
      } else if (e.key === 'Tab' && bd) {
        const focusables = Array.from(
          bd.querySelectorAll('a[href],button:not([disabled]),input:not([disabled]),select,textarea,[tabindex]:not([tabindex="-1"])')
        ).filter((x) => x.offsetParent !== null);
        if (!focusables.length) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    }

    document.addEventListener('keydown', onKey, true);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('keydown', onKey, true);
      if (prev && typeof prev.focus === 'function') prev.focus();
    };
  }, [onClose]);

  useEffect(() => {
    if (error && bodyRef.current) {
      bodyRef.current.scrollTop = 0;
    }
  }, [error]);

  const handleAction = async (act, idx) => {
    if (!act.onClick) return;
    setBusyIdx(idx);
    try {
      const res = await act.onClick();
      if (res !== false && typeof res !== 'string') {
        onClose();
      }
    } finally {
      setBusyIdx(null);
    }
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    if (onSubmit) {
      const primaryIdx = actions.findIndex((a) => a.primary);
      setBusyIdx(primaryIdx >= 0 ? primaryIdx : 0);
      try {
        await onSubmit(e);
      } finally {
        setBusyIdx(null);
      }
    } else {
      const primaryIdx = actions.findIndex((a) => a.primary);
      if (primaryIdx >= 0) await handleAction(actions[primaryIdx], primaryIdx);
    }
  };

  const content = (
    <>
      <div className="px-4 sm:px-6 py-2 flex-1 min-h-0 overflow-y-auto" ref={bodyRef}>
        {error ? (
          <div
            className="bg-[#fdeaea] text-[#b4232a] rounded-[8px] px-3 py-2.5 font-semibold text-[13px] mb-3.5 flex gap-2 items-start"
            role="alert"
          >
            <Icon name="alert" size={16} />
            <span>{error}</span>
          </div>
        ) : null}
        {children}
      </div>
      <div className="flex flex-wrap justify-end gap-2.5 px-4 sm:px-6 pt-3 sm:pt-4 pb-4 sm:pb-[22px] shrink-0">
        <button type="button" className={btnClass('secondary')} data-close onClick={onClose}>
          {closeLabel}
        </button>
        {actions.map((a, idx) => (
          <button
            key={a.label}
            type={isForm && a.primary ? 'submit' : 'button'}
            data-primary-btn={a.primary ? 'true' : undefined}
            className={btnClass(a.variant || (a.primary ? 'primary' : 'secondary'), { loading: busyIdx === idx })}
            disabled={busyIdx === idx}
            onClick={isForm && a.primary ? undefined : () => handleAction(a, idx)}
          >
            {a.label}
          </button>
        ))}
      </div>
    </>
  );

  return (
    <ModalPortal onClose={onClose} backdropRef={backdropRef} zClass="z-[100]">
      <div
        className={`my-auto mx-auto bg-white rounded-[14px] shadow-[var(--shadow-1)] ${wide ? 'w-full max-w-[780px]' : 'w-full max-w-[540px]'} max-h-[calc(100dvh-24px)] sm:max-h-[90dvh] flex flex-col overflow-hidden animate-[pop_.22s]`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
      >
        <div className="flex justify-between items-center gap-3 px-4 sm:px-6 pt-4 sm:pt-5 pb-2 shrink-0">
          <h2 id="modal-title" className="text-[16px] sm:text-[18px] font-extrabold min-w-0 break-words">
            {title}
          </h2>
          <button
            type="button"
            className={`${btnClass('ghost', { icon: true })} shrink-0`}
            data-close
            onClick={onClose}
            aria-label="Close dialog"
          >
            <Icon name="x" />
          </button>
        </div>
        {isForm ? (
          <form noValidate onSubmit={handleFormSubmit} className="flex flex-col flex-1 min-h-0">
            {content}
          </form>
        ) : (
          content
        )}
      </div>
    </ModalPortal>
  );
}
