import { apiClient } from './client';

/** What the usage read made right after a cooldown clear did for one credential */
export type QuotaRefreshOutcome = 'recorded' | 'failed' | 'skipped';

/** One credential whose cooldowns and cached quota readings were cleared */
export interface ClearedCredential {
  auth_index: string;
  name?: string;
  provider: string;
  models: string[];
  quota_refresh: QuotaRefreshOutcome;
}

export interface ClearCooldownsResponse {
  status: 'ok';
  credentials: ClearedCredential[];
}

const CLEAR_COOLDOWNS_PATH = '/routing/cooldown/clear';

/**
 * Clears cached rate-limit state, meaning cooldowns, quota readings and usage-read backoff,
 * through the backend fork's endpoint, which reads usage again before it responds. Each request
 * is bound to the server it started on, so a reply that arrives after a server switch cannot
 * log out or update the new connection
 */
export const cooldownClearApi = {
  clearOne: (authIndex: string) =>
    apiClient
      .captureConnection()
      .post<ClearCooldownsResponse>(CLEAR_COOLDOWNS_PATH, { auth_index: authIndex }),

  // one usage read per credential runs before the response, so allow longer than one request
  clearAll: () =>
    apiClient
      .captureConnection()
      .post<ClearCooldownsResponse>(CLEAR_COOLDOWNS_PATH, { all: true }, { timeout: 300_000 }),
};
