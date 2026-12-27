import { ErrorsSettings } from '@minomarkt/shared/settings/errors';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { makeReportOptions, ReportSide } from '../src/report-options.ts';
import { sendsPersonalData, startReports } from '../src/sentry.ts';

const DSN = 'https://invented@errors.example.test/1';

let settings: ErrorsSettings | null;

function makeOptions(side: ReportSide = ReportSide.Server) {
    return makeReportOptions({
        commit: '0123abc',
        program: 'medusa',
        readSettings: () => settings ?? ErrorsSettings.parse({}),
        side,
    });
}

function sampleShare(side: ReportSide): number | boolean | undefined {
    return makeOptions(side).tracesSampler?.({
        attributes: {},
        inheritOrSampleWith: (share) => share,
        name: 'invented',
    });
}

beforeEach(() => {
    vi.useFakeTimers();
    vi.stubEnv('SHOP_MODE', 'live');
    settings = ErrorsSettings.parse({
        browserDsn: `${DSN}2`,
        browserTraces: 0.1,
        serverDsn: DSN,
        serverTraces: 0.2,
    });
});

afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
});

describe('the options', () => {
    it('take the address and share of their own side', () => {
        expect(makeOptions(ReportSide.Server).dsn).toBe(DSN);
        expect(makeOptions(ReportSide.Browser).dsn).toBe(`${DSN}2`);
        expect(sampleShare(ReportSide.Server)).toBe(0.2);
        expect(sampleShare(ReportSide.Browser)).toBe(0.1);
    });

    it('send nothing from the moment the owner switches it off', async () => {
        const { beforeSend } = makeOptions();
        const report = { message: 'invented', type: undefined };
        expect(await beforeSend?.(report, {})).not.toBeNull();
        settings = ErrorsSettings.parse({ ...settings, enabled: false });
        expect(await beforeSend?.(report, {})).toBeNull();
        expect(sampleShare(ReportSide.Server)).toBe(0);
    });

    it('name a user in an error report, never in a measurement', async () => {
        settings = ErrorsSettings.parse({
            ...settings,
            sendPersonalData: true,
        });
        const user = {
            email: 'noor@example.test',
            id: 'cus_invented',
            ip_address: '192.0.2.1',
            username: 'Noor',
        };
        const { beforeSend, beforeSendTransaction, traceLifecycle } =
            makeOptions();
        expect(traceLifecycle).toBe('static');
        const sent = await beforeSend?.({ type: undefined, user }, {});
        expect(sent?.user).toEqual({
            email: 'noor@example.test',
            id: 'cus_invented',
        });
        const measured = await beforeSendTransaction?.(
            { type: 'transaction', user },
            {},
        );
        expect(measured?.user).toBeUndefined();
    });

    it('take files away from a report', async () => {
        const hint = { attachments: [{ data: 'private', filename: 'a.txt' }] };
        await makeOptions().beforeSend?.({ type: undefined }, hint);
        expect(hint.attachments).toEqual([]);
    });
});

describe('the start', () => {
    const start = vi.fn();
    const begin = () =>
        startReports({
            program: 'medusa',
            read: () => Promise.resolve(settings),
            redisAddress: 'redis://127.0.0.1:1',
            start,
        });

    beforeEach(() => {
        start.mockReset();
    });

    it('happens once', async () => {
        await begin();
        await vi.advanceTimersByTimeAsync(30_000);
        expect(start).toHaveBeenCalledTimes(1);
    });

    it.each([
        ['without settings', null],
        ['without an address', ErrorsSettings.parse({})],
        [
            'when it is off',
            ErrorsSettings.parse({ enabled: false, serverDsn: DSN }),
        ],
    ])('does not happen %s', async (_, given) => {
        settings = given;
        await begin();
        expect(start).not.toHaveBeenCalled();
    });

    it('waits for the first address', async () => {
        const later = settings;
        settings = null;
        await begin();
        settings = later;
        await vi.advanceTimersByTimeAsync(10_000);
        expect(start).toHaveBeenCalledTimes(1);
    });

    it('sends personal data only while the owner has it on', async () => {
        await begin();
        expect(sendsPersonalData()).toBe(false);
        settings = ErrorsSettings.parse({
            ...settings,
            sendPersonalData: true,
        });
        await vi.advanceTimersByTimeAsync(10_000);
        expect(sendsPersonalData()).toBe(true);
        settings = ErrorsSettings.parse({ ...settings, enabled: false });
        await vi.advanceTimersByTimeAsync(10_000);
        expect(sendsPersonalData()).toBe(false);
    });

    it('never sends personal data outside the live shop', async () => {
        vi.stubEnv('SHOP_MODE', 'test');
        settings = ErrorsSettings.parse({
            ...settings,
            sendPersonalData: true,
        });
        await begin();
        expect(sendsPersonalData()).toBe(false);
    });

    it('breaks nothing when Redis is away', async () => {
        const tell = vi.spyOn(console, 'error').mockReturnValue(undefined);
        await startReports({
            program: 'medusa',
            read: () => Promise.reject(new Error('private words')),
            redisAddress: 'redis://127.0.0.1:1',
            start,
        });
        await vi.advanceTimersByTimeAsync(30_000);
        expect(start).not.toHaveBeenCalled();
        expect(tell).toHaveBeenCalledTimes(1);
        expect(JSON.stringify(tell.mock.calls)).not.toContain('private');
    });

    it('sends nothing in the mode local', async () => {
        vi.stubEnv('SHOP_MODE', 'local');
        await begin();
        expect(start).not.toHaveBeenCalled();
    });
});
