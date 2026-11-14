/**
 * Stands in for the auth file card's toggle row and adds a Routing toggle ahead of upstream's
 * Enabled toggle. Turning Routing off pauses traffic to the credential by setting its weight to 0,
 * which keeps it enabled so its usage keeps updating; turning it back on restores the default
 * weight
 */

import { useEffect, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ToggleSwitch } from '@/components/ui/ToggleSwitch';
import {
  isRoutingPaused,
  notifyAuthFileRoutingChanged,
  routingPausePatch,
} from '@/features/authFiles/routingPause';
import { authFilesApi } from '@/services/api';
import { useNotificationStore } from '@/stores';
import type { AuthFileItem } from '@/types';
import styles from './AuthFileRoutingToggleWrap.module.scss';

export type AuthFileRoutingToggleWrapProps = {
  file: AuthFileItem;
  className: string;
  disabled: boolean;
  children: ReactNode;
};

export function AuthFileRoutingToggleWrap({
  file,
  className,
  disabled,
  children,
}: AuthFileRoutingToggleWrapProps) {
  const { t } = useTranslation();
  const { showNotification } = useNotificationStore();
  const [saving, setSaving] = useState(false);
  // the saved state until the reloaded list carries the new weight
  const [pausedOverride, setPausedOverride] = useState<boolean | null>(null);

  useEffect(() => {
    setPausedOverride(null);
  }, [file.weight]);

  const paused = pausedOverride ?? isRoutingPaused(file);

  const handleChange = async (routed: boolean) => {
    setSaving(true);
    setPausedOverride(!routed);
    try {
      await authFilesApi.patchFields(file.name, routingPausePatch(!routed));
      notifyAuthFileRoutingChanged();
    } catch (err: unknown) {
      setPausedOverride(null);
      const errorMessage = err instanceof Error ? err.message : '';
      showNotification(`${t('notification.update_failed')}: ${errorMessage}`, 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className={className}>
      {/* each label stays beside its switch when the row spreads to full width on mobile */}
      <span className={styles.pair}>
        <span
          className={`${styles.routingLabel} ${paused ? styles.routingPaused : ''}`}
          title={t('auth_files.routing_toggle_tooltip')}
        >
          {paused ? t('auth_files.routing_paused_label') : t('auth_files.routing_toggle_label')}
        </span>
        <ToggleSwitch
          ariaLabel={t('auth_files.routing_toggle_aria', { name: file.name })}
          checked={!paused}
          disabled={disabled || saving}
          onChange={(routed) => void handleChange(routed)}
        />
      </span>
      <span className={styles.pair}>{children}</span>
    </div>
  );
}
