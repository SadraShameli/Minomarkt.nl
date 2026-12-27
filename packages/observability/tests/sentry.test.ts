import { ReportReceiver } from '@minomarkt/tests/fakes/reports/receiver';
import {
    captureException,
    flush,
    getClient,
    getCurrentScope,
} from '@sentry/bun';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { startReports } from '../src/sentry.ts';

const OUTSIDE = 'https://invented@errors.example.test/1';

beforeEach(() => {
    vi.stubEnv('SENTRY_DSN', OUTSIDE);
    vi.stubEnv('SENTRY_RELEASE', '20270109-0123abc');
    vi.stubEnv('SHOP_MODE', 'live');
    getCurrentScope().setClient(undefined);
});

afterEach(() => {
    getCurrentScope().setClient(undefined);
    vi.unstubAllEnvs();
});

describe('a program without Next.js', () => {
    it('takes the address and the version of this place', () => {
        startReports('medusa');
        expect(getClient()?.getOptions()).toMatchObject({
            dsn: OUTSIDE,
            release: '20270109-0123abc',
        });
    });

    it('knows the addresses of the site and of its own program', () => {
        startReports('medusa', ['price-lists']);
        const report = getClient()
            ?.getOptions()
            .beforeSend?.(
                {
                    transaction: 'GET /afrekenen/price-lists/noor/:id',
                    type: undefined,
                },
                {},
            );
        expect(report).toMatchObject({
            transaction: 'GET /afrekenen/price-lists/*/:id',
        });
    });

    it('counts no visits', () => {
        startReports('medusa');
        expect(getClient()?.getIntegrationByName('Http')).toMatchObject({
            serverRequestOptions: { sessions: false },
        });
        expect(
            getClient()?.getIntegrationByName('ProcessSession'),
        ).toBeUndefined();
    });

    it('reports nothing without an address', () => {
        vi.stubEnv('SENTRY_DSN', '');
        startReports('medusa');
        expect(getClient()).toBeUndefined();
    });

    it.each(['local', 'test'])('reports nothing outside in %s', (mode) => {
        vi.stubEnv('SHOP_MODE', mode);
        startReports('medusa');
        expect(getClient()).toBeUndefined();
    });

    it('says in a report which program and version it is', async () => {
        const receiver = await ReportReceiver.started();
        vi.stubEnv('SENTRY_DSN', receiver.dsn);
        vi.stubEnv('SHOP_MODE', 'local');
        startReports('worker');
        captureException(new Error('The disk is full'));
        await flush(5000);
        const [error] = await receiver.errorsUntil(1);
        await receiver.stop();
        expect(error).toMatchObject({
            exception: { values: [{ value: 'The disk is full' }] },
            release: '20270109-0123abc',
            tags: { program: 'worker' },
            user: {},
        });
    });
});
