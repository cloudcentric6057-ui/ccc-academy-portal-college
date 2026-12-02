import React, { createContext, useContext, useState, useCallback, useRef } from 'react';
import Modal from '../components/common/Modal.jsx';

const ConfirmContext = createContext(null);

export function ConfirmProvider({ children }) {
  const [dialog, setDialog] = useState(null);
  const resolverRef = useRef(null);

  const confirm = useCallback(({ title, message, confirmLabel = 'Confirm', danger = false }) => {
    return new Promise((resolve) => {
      resolverRef.current = resolve;
      setDialog({ title, message, confirmLabel, danger });
    });
  }, []);

  const handleClose = useCallback((result) => {
    if (resolverRef.current) {
      resolverRef.current(result);
      resolverRef.current = null;
    }
    setDialog(null);
  }, []);

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {dialog && (
        <Modal
          title={dialog.title}
          onClose={() => handleClose(false)}
          closeLabel="Cancel"
          actions={[
            {
              label: dialog.confirmLabel,
              variant: dialog.danger ? 'danger' : 'primary',
              primary: !dialog.danger,
              onClick: () => handleClose(true),
            },
          ]}
        >
          <p className="text-[#4d595e]">{dialog.message}</p>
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
