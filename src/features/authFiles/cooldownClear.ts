import { cooldownClearApi, type ClearCooldownsResponse } from '@/services/api/cooldownClear';
import { apiClient } from '@/services/api/client';
import { useQuotaStore } from '@/stores/useQuotaStore';

export type CooldownClearSummary = {
  cleared: number;
  readFailed: number;
};

/** Counts the cleared credentials and the usage reads that failed after the clear */
export function summarizeCooldownClear(response: ClearCooldownsResponse): CooldownClearSummary {
  const credentials = clearedCredentials(response);
  return {
    cleared: credentials.length,
    readFailed: credentials.filter((credential) => credential.quota_refresh === 'failed').length,
  };
}

const clearedCredentials = (response: ClearCooldownsResponse) =>
  Array.isArray(response?.credentials) ? response.credentials : [];

// the backend dropped its cached quota for these files, so drop the panel's too and let open
// cards read usage again instead of showing the exhausted reading; a reply that arrives after
// the panel switched servers must not touch the new server's same-named files
const invalidateQuota = (names: string[], connectionRevision: number) => {
  if (names.length === 0 || connectionRevision !== apiClient.getConnectionRevision()) return;
  useQuotaStore.getState().clearQuotaCache(names);
};

/** Clears one credential's cooldowns and cached quota, here and on the backend */
export async function clearCredentialCooldowns(
  authIndex: string,
  name: string
): Promise<ClearCooldownsResponse> {
  const connectionRevision = apiClient.getConnectionRevision();
  const response = await cooldownClearApi.clearOne(authIndex);
  invalidateQuota([name], connectionRevision);
  return response;
}

/** Clears every credential's cooldowns and cached quota, here and on the backend */
export async function clearAllCooldowns(): Promise<CooldownClearSummary> {
  const connectionRevision = apiClient.getConnectionRevision();
  const response = await cooldownClearApi.clearAll();
  invalidateQuota(
    clearedCredentials(response)
      .map((credential) => credential.name ?? '')
      .filter((name) => name !== ''),
    connectionRevision
  );
  return summarizeCooldownClear(response);
}
