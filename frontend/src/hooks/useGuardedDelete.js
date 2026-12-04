import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useConfirm } from '../context/ConfirmContext.jsx';
import { useToast } from '../context/ToastContext.jsx';

export function useGuardedDelete() {
  const confirm = useConfirm();
  const showToast = useToast();
  const navigate = useNavigate();

  return useCallback(
    async ({
      title,
      message,
      confirmLabel = 'Delete',
      successMessage = 'Record deleted.',
      parentId = null,
      onConfirmDelete,
      onSuccess,
    }) => {
      const ok = await confirm({
        title,
        message,
        confirmLabel,
        danger: true,
      });
      if (!ok) return false;

      try {
        await onConfirmDelete();
        showToast(successMessage);
        if (onSuccess) await onSuccess();
        return true;
      } catch (e) {
        const msg = e?.message || 'Unable to delete this record.';
        showToast(msg, 'error');

        if (e?.code === 'PARENT_HAS_CHILDREN' || Array.isArray(e?.childSummary)) {
          const routeForType = (entityType) => {
            switch (entityType) {
              case 'Course':
                return parentId ? `/admin/colleges/${parentId}` : '/admin/colleges';
              case 'Batch':
                return '/admin/batches';
              case 'Student':
                return '/admin/students';
              case 'Trainer':
                return '/admin/trainers';
              case 'Coordinator':
                return '/admin/coordinators';
              case 'Salesforce Org':
                return '/admin/sandboxes';
              case 'Postman Collection':
                return '/admin/postman';
              default:
                return null;
            }
          };

          await confirm.alert({
            title: 'Cannot Delete Record',
            message: msg,
            childSummary: e.childSummary || [],
            childRecords: e.childRecords || [],
            actionLabel: 'Understood',
            onNavigate: navigate,
            routeForType,
          });
        }
        return false;
      }
    },
    [confirm, showToast, navigate],
  );
}
