import { describe, expect, it, vi } from 'vitest';
import { BiDiFacade } from '@/firefox/bidi.js';
import type { FirefoxClient } from '@/firefox/index.js';
import { BiDiTimeoutError } from '@/utils/errors.js';
import { closeFirefox, createTestFirefox } from '../../helpers/firefox.js';

const timeout = () => new BiDiTimeoutError('session.subscribe');

describe('Firefox startup', () => {
  it.each([
    ['console timeout', 'log.entryAdded', timeout],
    ['network timeout', 'network.beforeRequestSent', timeout],
    ['debugging timeout', 'moz:debugging.paused', timeout],
    ['dialog timeout', 'browsingContext.userPromptOpened', timeout],
    ['download timeout', 'browsingContext.downloadWillBegin', timeout],
    [
      'unsupported download event',
      'browsingContext.downloadWillBegin',
      () =>
        new Error(
          'BiDi error: "invalid argument": browsingContext.downloadWillBegin is not a valid event name'
        ),
    ],
    [
      'missing debugging module',
      'moz:debugging.paused',
      () => new Error('BiDi error: "invalid argument": Module moz:debugging does not exist'),
    ],
  ] as const)(
    'rejects startup for a %s subscription error',
    async (_name, event, createError) => {
      const error = createError();
      const originalSubscribe = Reflect.get(BiDiFacade.prototype, 'subscribe');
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
