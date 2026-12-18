import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';

let scrollLockCount = 0;
let savedHtmlOverflow = '';
let savedBodyOverflow = '';

export function useBodyScrollLock(locked = true) {
  useEffect(() => {
    if (!locked || typeof document === 'undefined') return undefined;

    if (scrollLockCount === 0) {
      savedHtmlOverflow = document.documentElement.style.overflow;
      savedBodyOverflow = document.body.style.overflow;
      document.documentElement.style.overflow = 'hidden';
      document.body.style.overflow = 'hidden';
    }
    scrollLockCount += 1;

    return () => {
      scrollLockCount = Math.max(0, scrollLockCount - 1);
      if (scrollLockCount === 0) {
        document.documentElement.style.overflow = savedHtmlOverflow;
        document.body.style.overflow = savedBodyOverflow;
      }
    };
  }, [locked]);
}

export default function ModalPortal({
  open = true,
  onClose,
  zClass = 'z-[100]',
  closeOnBackdrop = true,
  closeOnEscape = true,
  role,
  ariaModal,
  ariaLabel,
  ariaLabelledBy,
  backdropRef: externalBackdropRef,
  children,
}) {
  const internalBackdropRef = useRef(null);
  const backdropRef = externalBackdropRef || internalBackdropRef;

  useBodyScrollLock(Boolean(open));

  useEffect(() => {
    if (!open || !closeOnEscape || !onClose || typeof document === 'undefined') return undefined;
    const onKeyDown = (e) => {
      if (e.key !== 'Escape') return;
      if (document.querySelector('[data-searchable-select-open="true"]')) return;
      e.stopPropagation();
      onClose();
    };
    document.addEventListener('keydown', onKeyDown, true);
    return () => document.removeEventListener('keydown', onKeyDown, true);
  }, [open, closeOnEscape, onClose]);

  if (!open) return null;

  const content = (
    <div
      ref={backdropRef}
      role={role}
      aria-modal={ariaModal}
      aria-label={ariaLabel}
      aria-labelledby={ariaLabelledBy}
      onMouseDown={(e) => {
        if (closeOnBackdrop && onClose && e.target === backdropRef.current) {
          onClose();
        }
      }}
      className={`fixed inset-0 ${zClass} w-full max-w-full bg-[#0E1824]/50 backdrop-blur-[2px] flex justify-center items-start overflow-y-auto overflow-x-hidden overscroll-contain p-[max(12px,env(safe-area-inset-top))_max(12px,env(safe-area-inset-right))_max(12px,env(safe-area-inset-bottom))_max(12px,env(safe-area-inset-left))] sm:p-5 animate-[fade_.18s]`}
    >
      {children}
    </div>
  );

  if (typeof document !== 'undefined' && document.body && document.getElementById('root')) {
    return createPortal(content, document.body);
  }

  return content;
}
