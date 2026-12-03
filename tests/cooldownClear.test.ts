import { describe, expect, spyOn, test } from 'bun:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import i18n from '../src/i18n/index';
import { apiClient } from '../src/services/api/client';
import { cooldownClearApi } from '../src/services/api/cooldownClear';
import {
  clearAllCooldowns,
  clearCredentialCooldowns,
  summarizeCooldownClear,
} from '../src/features/authFiles/cooldownClear';
import { useQuotaStore } from '../src/stores/useQuotaStore';
import { VaultHeader } from '../src/features/authFiles/components/VaultHeader';

const cleared = {
  status: 'ok' as const,
  credentials: [
    {
      auth_index: 'a',
      provider: 'claude',
      models: ['claude-opus'],
      quota_refresh: 'recorded' as const,
    },
    { auth_index: 'b', provider: 'codex', models: [], quota_refresh: 'failed' as const },
    { auth_index: 'c', provider: 'gemini', models: [], quota_refresh: 'skipped' as const },
  ],
};

// the clear requests go through a client captured for the current connection; hand back the
// shared client so its post can be spied on
const mockPost = (impl: () => Promise<unknown>) => {
  const capture = spyOn(apiClient, 'captureConnection').mockReturnValue(apiClient);
  const post = spyOn(apiClient, 'post').mockImplementation(impl as never);
  return {
    capture,
    post,
    restore: () => {
      post.mockRestore();
      capture.mockRestore();
    },
  };
};

describe('clear cooldowns', () => {
  test('clears one credential by auth index', async () => {
    const { capture, post, restore } = mockPost(async () => cleared);
    try {
      await cooldownClearApi.clearOne('auth-index-1');
      expect(capture).toHaveBeenCalledTimes(1);
      expect(post).toHaveBeenCalledWith('/routing/cooldown/clear', { auth_index: 'auth-index-1' });
    } finally {
      restore();
    }
  });

  test('clears every credential with a longer timeout for the usage reads', async () => {
    const { capture, post, restore } = mockPost(async () => cleared);
    try {
      expect(await cooldownClearApi.clearAll()).toEqual(cleared);
      expect(capture).toHaveBeenCalledTimes(1);
      expect(post).toHaveBeenCalledWith(
        '/routing/cooldown/clear',
        { all: true },
        { timeout: 300_000 }
      );
    } finally {
      restore();
    }
  });

  test('counts cleared credentials and failed usage reads', () => {
    expect(summarizeCooldownClear(cleared)).toEqual({ cleared: 3, readFailed: 1 });
    expect(
      summarizeCooldownClear({ status: 'ok', credentials: undefined } as unknown as typeof cleared)
    ).toEqual({ cleared: 0, readFailed: 0 });
  });

  test('pluralizes the result in English', () => {
    const english = i18n.getFixedT('en');
    expect(english('auth_files.clear_cooldowns_success', { count: 1 })).toBe(
      'Cleared cooldowns on 1 credential.'
    );
    expect(english('auth_files.clear_cooldowns_read_failed', { count: 2 })).toBe(
      'The usage read failed for 2 credentials; the next poll reads them again.'
    );
  });

  test('the vault header renders extra actions', () => {
    const markup = renderToStaticMarkup(
      createElement(VaultHeader, {
        totalCount: 1,
        activeCount: 1,
        problemCount: 0,
        loading: false,
        refreshing: false,
        uploading: false,
        disableControls: false,
        onUpload: () => {},
        onRefresh: () => {},
        extraActions: createElement('button', { 'data-testid': 'clear' }, 'Clear all cooldowns'),
      })
    );
    expect(markup).toContain('data-testid="clear"');
  });
});

describe('clearing cooldowns drops cached quota', () => {
  test('one credential invalidates only its own quota cache', async () => {
    const { restore } = mockPost(async () => cleared);
    const before = useQuotaStore.getState().fileGenerations;
    try {
      await clearCredentialCooldowns('auth-index-1', 'claude-a.json');
      const after = useQuotaStore.getState().fileGenerations;
      expect(after['claude-a.json']).toBe((before['claude-a.json'] ?? 0) + 1);
      expect(after['codex-b.json'] ?? 0).toBe(before['codex-b.json'] ?? 0);
    } finally {
      restore();
    }
  });

  test('all credentials invalidate every cleared file and report the summary', async () => {
    const named = {
      ...cleared,
      credentials: cleared.credentials.map((credential, index) => ({
        ...credential,
        name: index < 2 ? `file-${index}.json` : undefined,
      })),
    };
    const { restore } = mockPost(async () => named);
    const before = useQuotaStore.getState().fileGenerations;
    try {
      expect(await clearAllCooldowns()).toEqual({ cleared: 3, readFailed: 1 });
      const after = useQuotaStore.getState().fileGenerations;
      expect(after['file-0.json']).toBe((before['file-0.json'] ?? 0) + 1);
      expect(after['file-1.json']).toBe((before['file-1.json'] ?? 0) + 1);
    } finally {
      restore();
    }
  });
});

describe('a clear that finishes after a server switch', () => {
  test('leaves the new server quota cache alone', async () => {
    let revision = 1;
    const current = spyOn(apiClient, 'getConnectionRevision').mockImplementation(() => revision);
    const { restore } = mockPost(async () => {
      revision = 2;
      return cleared;
    });
    const before = useQuotaStore.getState().fileGenerations['switched.json'] ?? 0;
    try {
      await clearCredentialCooldowns('auth-index-1', 'switched.json');
      expect(useQuotaStore.getState().fileGenerations['switched.json'] ?? 0).toBe(before);
    } finally {
      restore();
      current.mockRestore();
    }
  });
});
