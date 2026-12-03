import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { IconTimer } from '@/components/ui/icons';
import { apiClient } from '@/services/api';
import { clearAllCooldowns } from '@/features/authFiles/cooldownClear';
import { useNotificationStore } from '@/stores';
import styles from './VaultHeader.module.scss';

export type ClearCooldownsButtonProps = {
  disabled: boolean;
  onCleared: () => Promise<unknown> | void;
};

/**
 * Clears every credential's cooldowns and cached quota readings, for when an account's limits
 * were reset upstream and its cooldown would otherwise last until the original reset time
 */
export function ClearCooldownsButton({ disabled, onCleared }: ClearCooldownsButtonProps) {
  const { t } = useTranslation();
  const { showNotification, showConfirmation } = useNotificationStore();
  const [clearing, setClearing] = useState(false);
  const pendingRef = useRef(false);

  const handleClick = () => {
    if (pendingRef.current) return;
    const connectionRevision = apiClient.getConnectionRevision();
    showConfirmation({
      title: t('auth_files.clear_cooldowns_title'),
      message: t('auth_files.clear_cooldowns_confirm'),
      confirmText: t('auth_files.clear_cooldowns_button'),
      variant: 'primary',
      onConfirm: async () => {
        if (pendingRef.current || connectionRevision !== apiClient.getConnectionRevision()) return;
        pendingRef.current = true;
        setClearing(true);
        try {
          const summary = await clearAllCooldowns();
          if (connectionRevision !== apiClient.getConnectionRevision()) return;
          const cleared = t('auth_files.clear_cooldowns_success', { count: summary.cleared });
          if (summary.readFailed > 0) {
            const failed = t('auth_files.clear_cooldowns_read_failed', {
              count: summary.readFailed,
            });
            showNotification(`${cleared} ${failed}`, 'warning');
          } else {
            showNotification(cleared, 'success');
          }
          await onCleared();
        } catch (err: unknown) {
          if (connectionRevision !== apiClient.getConnectionRevision()) return;
          const message = err instanceof Error ? err.message : t('notification.update_failed');
          showNotification(t('auth_files.clear_cooldowns_failed', { message }), 'error');
        } finally {
          pendingRef.current = false;
          setClearing(false);
        }
      },
    });
  };

  return (
    <button
      type="button"
      className={styles.ghostAction}
      onClick={handleClick}
      disabled={disabled || clearing}
      title={t('auth_files.clear_cooldowns_hint')}
    >
      {clearing ? <LoadingSpinner size={14} /> : <IconTimer size={14} />}
      {t('auth_files.clear_cooldowns_button')}
    </button>
  );
}
