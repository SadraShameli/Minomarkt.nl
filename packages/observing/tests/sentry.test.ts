import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { makeReportOptions } from '../src/report-options.ts';
import { startReports } from '../src/sentry.ts';

const DSN = 'https://invented@errors.example.test/1';

beforeEach(() => {
    vi.stubEnv('SENTRY_DSN', DSN);
    vi.stubEnv('SHOP_COMMIT', '0123abc');
    vi.stubEnv('SHOP_MODE', 'live');
});

afterEach(() => {
    vi.unstubAllEnvs();
});

describe('the options', () => {
    const { beforeSend, beforeSendTransaction } = makeReportOptions({
        commit: '0123abc',
        dsn: DSN,
        program: 'medusa',
    });
    const user = { email: 'noor@example.test', id: 'cus_invented' };

    it('never name a person', async () => {
        const sent = await beforeSend?.(
            {
                message: 'No order for noor@example.test',
                user,
                type: undefined,
            },
            {},
        );
        const measured = await beforeSendTransaction?.(
            { type: 'transaction', user },
            {},
        );
        expect(sent).toMatchObject({ message: 'No order for [email]' });
        expect(JSON.stringify([sent, measured])).not.toContain('noor');
        expect(JSON.stringify([sent, measured])).not.toContain('cus_invented');
    });

    it('take files away from a report', async () => {
        const hint = { attachments: [{ data: 'private', filename: 'a.txt' }] };
        await beforeSend?.({ type: undefined }, hint);
        expect(hint.attachments).toEqual([]);
    });
});

describe('the start', () => {
    const start = vi.fn();
    const begin = () => startReports({ program: 'medusa', start });

    beforeEach(() => {
        start.mockReset();
    });

    it('takes the address and the version of this place', () => {
        begin();
        expect(start).toHaveBeenCalledExactlyOnceWith(
            expect.objectContaining({ dsn: DSN, release: '0123abc' }),
        );
    });

    it('does not happen without an address', () => {
        vi.stubEnv('SENTRY_DSN', '');
        begin();
        expect(start).not.toHaveBeenCalled();
    });

    it.each(['local', 'test'])('does not happen in the mode %s', (mode) => {
        vi.stubEnv('SHOP_MODE', mode);
        begin();
        expect(start).not.toHaveBeenCalled();
    });
});
