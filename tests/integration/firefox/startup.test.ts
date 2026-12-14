import { describe, expect, it, vi } from 'vitest';
import { BiDiFacade } from '@/firefox/bidi.js';
import type { FirefoxClient } from '@/firefox/index.js';
import { BiDiTimeoutError } from '@/utils/errors.js';
import { closeFirefox, createTestFirefox } from '../../helpers/firefox.js';

describe('Firefox startup', () => {
  it.each([
    ['console', 'log.entryAdded'],
    ['network', 'network.beforeRequestSent'],
    ['debugging', 'moz:debugging.paused'],
    ['dialog', 'browsingContext.userPromptOpened'],
    ['download', 'browsingContext.downloadWillBegin'],
  ] as const)(
    'rejects startup if the %s event subscription times out',
    async (_name, event) => {
      const error = new BiDiTimeoutError('session.subscribe');
      const originalSubscribe = BiDiFacade.prototype.subscribe;
      const subscribe = vi.spyOn(BiDiFacade.prototype, 'subscribe').mockImplementation(function (
        this: BiDiFacade,
        events
      ) {
        if (typeof events === 'string' ? events === event : events.includes(event)) {
          return Promise.reject(error);
        }
        return originalSubscribe.call(this, events);
      });
      let firefox: FirefoxClient | undefined;
      try {
        await expect(
          createTestFirefox().then((client) => {
            firefox = client;
            return client;
          })
        ).rejects.toBe(error);
      } finally {
        subscribe.mockRestore();
        await closeFirefox(firefox);
      }
    },
    120000
  );
});
