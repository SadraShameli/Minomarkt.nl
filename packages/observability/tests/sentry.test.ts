import type { getClient } from '@sentry/bun';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { makeReportOptions } from '../src/report-options.ts';
import { startReports } from '../src/sentry.ts';

type TraceClient = NonNullable<ReturnType<typeof getClient>>;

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
    const options = makeReportOptions({
        commit: '0123abc',
        dsn: DSN,
        program: 'medusa',
    });
    const { beforeSend, beforeSendSpan } = options;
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
        const measured = beforeSendSpan?.({
            attributes: { 'user.email': user.email, 'user.id': user.id },
            is_segment: true,
            name: `GET /afmelden/${user.email}`,
            span_id: 'invented',
            start_timestamp: 1,
            status: 'ok',
            trace_id: 'invented',
        });
        expect(sent).toMatchObject({ message: 'No order for [email]' });
        expect(JSON.stringify([sent, measured])).not.toContain('noor');
        expect(JSON.stringify([sent, measured])).not.toContain('cus_invented');
    });

    it('leave the address out of the head of a trace', () => {
        const trace = { trace_id: 'invented', transaction: 'GET /noor' };
        const client = {
            on: (_hook: string, clean: (head: object) => void) => clean(trace),
        } as unknown as TraceClient;
        const integrations = Array.isArray(options.integrations)
            ? options.integrations
            : [];
        for (const integration of integrations) {
            integration.setup?.(client);
        }
        expect(trace).toEqual({ trace_id: 'invented' });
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
