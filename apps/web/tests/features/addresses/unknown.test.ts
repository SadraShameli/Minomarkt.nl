import { logger } from '@minomarkt/observability/logger';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
    addressToRemember,
    rememberUnknown,
} from '~/features/addresses/unknown';

const send = vi.fn<(address: string) => Promise<unknown>>();

beforeEach(() => {
    vi.useFakeTimers();
    send.mockReset();
    send.mockResolvedValue(null);
});

afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
});

describe('an unknown address', () => {
    it('is kept in one way of writing, and not too long', () => {
        expect(addressToRemember('/Oude-Pagina')).toBe('/oude-pagina/');
        expect(addressToRemember('/caf%C3%A9/')).toBe('/café/');
        expect(addressToRemember(`/${'a'.repeat(400)}/`)).toHaveLength(300);
    });

    it.each([
        '/mail/iemand@example.test/',
        '/mail/iemand%40example.test/',
        '/%zz/',
        '/wp-admin/setup/',
        '/wp-includes/',
        '/wordpress/',
        '/.git/config/',
        '/vendor/phpunit/',
        '/phpmyadmin/',
        '/index.php/',
    ])('is not kept: %s', (path) => {
        expect(addressToRemember(path)).toBeNull();
    });

    it('is counted every time', async () => {
        const remember = rememberUnknown(send);
        await remember('/weg/');
        await remember('/Weg');
        expect(send.mock.calls).toEqual([['/weg/'], ['/weg/']]);
    });

    it('stays within 60 new ones in a minute', async () => {
        const remember = rememberUnknown(send);
        for (let number = 0; number < 1000; number += 1) {
            await remember(`/verzonnen-${number}/`);
        }
        expect(send).toHaveBeenCalledTimes(60);
        await remember('/verzonnen-0/');
        expect(send).toHaveBeenCalledTimes(61);
        await vi.advanceTimersByTimeAsync(60_000);
        await remember('/verzonnen-999/');
        expect(send).toHaveBeenCalledTimes(62);
    });

    it('breaks nothing when it cannot be kept', async () => {
        const report = vi
            .spyOn(logger, 'error')
            .mockImplementation(() => undefined);
        send.mockRejectedValue(new Error('No answer'));
        await expect(rememberUnknown(send)('/weg/')).resolves.toBeUndefined();
        expect(report).toHaveBeenCalledTimes(1);
    });
});
