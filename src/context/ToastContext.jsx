import React, { createContext, useContext, useState, useCallback, useRef } from 'react';
import Icon from '../components/common/Icon.jsx';

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const nextId = useRef(1);

  const showToast = useCallback((msg, type = 'success') => {
    const id = nextId.current++;
    setToasts((prev) => [...prev, { id, msg, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      {toasts.length > 0 && (
        <div
          className="fixed left-3 right-3 sm:left-auto sm:right-5 bottom-4 sm:bottom-5 grid gap-2.5 z-[200] sm:max-w-[380px]"
          role="status"
          aria-live="polite"
        >
          {toasts.map((t) => (
            <div
              key={t.id}
              className="bg-[#1b2124] text-white px-4 py-3 rounded-[10px] shadow-[var(--shadow-1)] flex gap-2.5 items-center font-semibold w-full animate-[pop_.25s]"
            >
              <span className={t.type === 'error' ? 'text-[#ff8a8e]' : 'text-[#5fe0a8]'}>
                <Icon name={t.type === 'error' ? 'alert' : 'check'} size={18} />
              </span>
              <span>{t.msg}</span>
            </div>
          ))}
        </div>
      )}
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside ToastProvider');
  return ctx.showToast;
}
