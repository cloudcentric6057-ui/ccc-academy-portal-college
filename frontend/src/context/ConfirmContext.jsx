import React, { createContext, useContext, useState, useCallback, useRef, useMemo } from 'react';
import Modal from '../components/common/Modal.jsx';
import Icon from '../components/common/Icon.jsx';
import { btnClass } from '../utils/uiClasses.js';

const ConfirmContext = createContext(null);

export function ConfirmProvider({ children }) {
  const [dialog, setDialog] = useState(null);
  const resolverRef = useRef(null);

  const confirm = useCallback(({ title, message, confirmLabel = 'Confirm', danger = false }) => {
    return new Promise((resolve) => {
      resolverRef.current = resolve;
      setDialog({ title, message, confirmLabel, danger, isAlert: false });
    });
  }, []);

  const alert = useCallback(
    ({ title, message, childSummary = [], childRecords = [], actionLabel = 'OK', onNavigate, routeForType }) => {
      return new Promise((resolve) => {
        resolverRef.current = resolve;
        setDialog({
          title,
          message,
          childSummary,
          childRecords,
          confirmLabel: actionLabel,
          isAlert: true,
          onNavigate,
          routeForType,
        });
      });
    },
    [],
  );

  const api = useMemo(() => Object.assign((opts) => confirm(opts), { alert }), [confirm, alert]);

  const handleClose = useCallback((result) => {
    if (resolverRef.current) {
      resolverRef.current(result);
      resolverRef.current = null;
    }
    setDialog(null);
  }, []);

  return (
    <ConfirmContext.Provider value={api}>
      {children}
      {dialog && (
        <Modal
          title={dialog.title}
          onClose={() => handleClose(false)}
          closeLabel={dialog.isAlert ? dialog.confirmLabel || 'Close' : 'Cancel'}
          actions={
            dialog.isAlert
              ? []
              : [
                  {
                    label: dialog.confirmLabel,
                    variant: dialog.danger ? 'danger' : 'primary',
                    primary: !dialog.danger,
                    onClick: () => handleClose(true),
                  },
                ]
          }
        >
          {dialog.isAlert ? (
            <div className="space-y-4">
              <div
                className="bg-[#fff4e5] border border-[#f5c27a] text-[#7a4500] rounded-[10px] px-3.5 py-3 text-[13.5px] font-semibold flex gap-2.5 items-start"
                role="alert"
              >
                <span className="mt-0.5 text-[#c76c00] shrink-0">
                  <Icon name="alert" size={18} />
                </span>
                <span>{dialog.message}</span>
              </div>

              {dialog.childSummary?.length > 0 ? (
                <div className="space-y-3">
                  <p className="text-[12.5px] font-bold uppercase tracking-[0.04em] text-[#4d595e]">
                    Associated Child Records ({dialog.childRecords?.length || dialog.childSummary.reduce((a, b) => a + b.count, 0)})
                  </p>
                  <div className="space-y-2.5 max-h-[260px] overflow-y-auto pr-1">
                    {dialog.childSummary.map((group) => {
                      const targetPath = dialog.routeForType ? dialog.routeForType(group.entityType) : null;
                      return (
                        <div
                          key={group.entityType}
                          className="border border-[#dfe7eb] bg-[#f8fbfc] rounded-[10px] p-3"
                        >
                          <div className="flex items-center justify-between gap-2 mb-1.5">
                            <span className="text-[13px] font-bold text-[#142024]">
                              {group.entityType} ({group.count})
                            </span>
                            {targetPath && dialog.onNavigate ? (
                              <button
                                type="button"
                                className={btnClass('secondary', { sm: true })}
                                onClick={() => {
                                  const nav = dialog.onNavigate;
                                  handleClose(false);
                                  nav(targetPath);
                                }}
                              >
                                Manage {group.entityType}s
                              </button>
                            ) : null}
                          </div>
                          <ul className="list-disc pl-5 space-y-0.5 text-[13px] text-[#3c4a50]">
                            {group.names.map((name, i) => (
                              <li key={`${group.entityType}-${i}`}>{name}</li>
                            ))}
                          </ul>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : null}
            </div>
          ) : (
            <p className="text-[#4d595e]">{dialog.message}</p>
          )}
        </Modal>
      )}
    </ConfirmContext.Provider>
  );
}

export function useConfirm() {
  const ctx = useContext(ConfirmContext);
  if (!ctx) throw new Error('useConfirm must be used inside ConfirmProvider');
  return ctx;
}
