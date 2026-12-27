import { globSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import { BUILD_ONLY } from '~/lib/build-only';
import { compiledMessagesIn } from '~/lib/i18n/compiled-messages';

const { connection, headers, localeInAddress } = vi.hoisted(() => ({
    connection: vi.fn(),
    headers: vi.fn(),
    localeInAddress: vi.fn(),
}));

vi.mock('next/root-params', () => ({ locale: localeInAddress }));
vi.mock('next/headers', () => ({ headers }));
vi.mock('next/server', () => ({ connection }));
vi.mock('next-intl/server', () => ({
    getRequestConfig: (read: unknown) => read,
}));

const SOURCE = path.join(import.meta.dirname, '../../../src');

async function read() {
    const { default: config } = await import('~/lib/i18n/request');
    return config({
        locale: undefined,
        requestLocale: Promise.resolve(undefined),
    });
}

beforeEach(() => {
    vi.resetAllMocks();
    headers.mockResolvedValue(new Headers({ 'x-next-intl-locale': 'pl' }));
});

describe('the language', () => {
    it.each([
        ['tr', 'tr'],
        [undefined, 'nl'],
        ['ru', 'nl'],
    ])('of a page is that of its address: %s', async (address, locale) => {
        localeInAddress.mockResolvedValue(address);
        await expect(read()).resolves.toEqual({
            locale,
            messages: compiledMessagesIn(locale === 'tr' ? 'tr' : 'nl'),
            timeZone: 'Europe/Amsterdam',
        });
        expect(headers).not.toHaveBeenCalled();
        expect(connection).not.toHaveBeenCalled();
    });

    it('of the build waits for a visitor, so nothing asks for data', async () => {
        localeInAddress.mockResolvedValue(BUILD_ONLY);
        const waiting = Promise.withResolvers<undefined>();
        connection.mockReturnValue(waiting.promise);
        const first = Promise.race([read(), Promise.resolve('waits')]);
        await expect(first).resolves.toBe('waits');
        waiting.resolve(undefined);
    });

    it.each(['a Server Action', 'a Route Handler'])(
        'in %s is what the proxy tells',
        async (place) => {
            localeInAddress.mockImplementation(() => {
                throw new Error(`locale() was used inside ${place}.`);
            });
            await expect(read()).resolves.toMatchObject({ locale: 'pl' });
        },
    );

    it('is never guessed after another fault', async () => {
        localeInAddress.mockImplementation(() => {
            throw new Error('inside `unstable_cache`');
        });
        await expect(read()).rejects.toThrow('unstable_cache');
        expect(headers).not.toHaveBeenCalled();
    });

    it('is asked from the headers in one file only', () => {
        const readers = globSync('**/*.{ts,tsx}', { cwd: SOURCE }).filter(
            (file) =>
                /LOCALE_HEADER|requestLocale/.test(
                    readFileSync(path.join(SOURCE, file), 'utf8'),
                ),
        );
        expect(readers.toSorted()).toEqual(
            [
                'features/dish/window-data.ts',
                'lib/i18n/locale-header.ts',
                'lib/i18n/request-locale.ts',
                'lib/i18n/request.ts',
                'proxy.ts',
            ].map((file) => path.normalize(file)),
        );
    });
});
