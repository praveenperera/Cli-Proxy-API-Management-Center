import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import i18n from '../src/i18n/index';
import { AuthFileRoutingToggleWrap } from '../src/features/authFiles/components/AuthFileRoutingToggleWrap';
import { isRoutingPaused, routingPausePatch } from '../src/features/authFiles/routingPause';
import type { AuthFileItem } from '../src/types';

describe('routing pause', () => {
  test('a weight at or below 0 is paused and a missing weight is the default', () => {
    expect(isRoutingPaused({ weight: 0 })).toBe(true);
    expect(isRoutingPaused({ weight: -3 })).toBe(true);
    expect(isRoutingPaused({ weight: 4 })).toBe(false);
    expect(isRoutingPaused({})).toBe(false);
  });

  test('pausing sets weight 0 and resuming clears it back to the default', () => {
    expect(routingPausePatch(true)).toEqual({ weight: 0 });
    expect(routingPausePatch(false)).toEqual({ weight: null });
  });
});

describe('auth file routing toggle', () => {
  // other suites share this i18n instance and expect its default language
  const defaultLanguage = i18n.language;
  beforeAll(() => i18n.changeLanguage('en'));
  afterAll(() => i18n.changeLanguage(defaultLanguage));

  const render = (file: AuthFileItem) =>
    renderToStaticMarkup(
      createElement(AuthFileRoutingToggleWrap, {
        file,
        className: 'toggle-row',
        disabled: false,
        children: createElement('span', { id: 'upstream-toggle' }),
      })
    );

  test('shows a routed credential as on and keeps the upstream toggle in the row', () => {
    const html = render({ name: 'claude-a.json', type: 'claude' });
    expect(html).toContain('class="toggle-row"');
    expect(html).toContain('>Routing<');
    expect(html).toContain('aria-label="Route requests to credential claude-a.json"');
    expect(html).toMatch(/<input[^>]*checked/);
    expect(html).toContain('id="upstream-toggle"');
  });

  test('shows a weight 0 credential as paused and off', () => {
    const html = render({ name: 'claude-b.json', type: 'claude', weight: 0 });
    expect(html).toContain('>Paused<');
    expect(html).not.toMatch(/<input[^>]*checked/);
  });
});
