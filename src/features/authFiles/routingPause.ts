/**
 * Pausing routing to an auth file. The fork's backend treats a weight at or below 0 as paused
 * under every routing strategy: the credential gets no traffic but stays enabled, so its tokens
 * keep refreshing and its quota keeps being polled into the usage history. Disabling a credential
 * stops that polling too
 */

import type { AuthFileFieldsPatch } from '@/services/api';
import type { AuthFileItem } from '@/types';

/** Fired after a routing pause change is saved, so the auth files list reloads the new weight */
export const AUTH_FILE_ROUTING_CHANGED_EVENT = 'auth-file-routing-changed';

export const notifyAuthFileRoutingChanged = () => {
  window.dispatchEvent(new Event(AUTH_FILE_ROUTING_CHANGED_EVENT));
};

/** Whether routing to the auth file is paused; a missing weight means the default of 1 */
export const isRoutingPaused = (file: Pick<AuthFileItem, 'weight'>): boolean =>
  typeof file.weight === 'number' && Number.isFinite(file.weight) && file.weight <= 0;

/**
 * Fields patch that pauses or resumes routing. Resuming removes the weight so the credential
 * returns to the default weight, since a paused credential no longer knows its earlier weight
 */
export const routingPausePatch = (paused: boolean): AuthFileFieldsPatch => ({
  weight: paused ? 0 : null,
});
