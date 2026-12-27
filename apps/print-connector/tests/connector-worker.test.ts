import { JobState } from '@minomarkt/shared/values/order';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { ConnectorClient } from '../src/connector-client.ts';
import { ConnectorError } from '../src/connector-error.ts';
import { ConnectorWorker } from '../src/connector-worker.ts';
import type { PrintJournal } from '../src/print-journal.ts';
import { JOB } from './samples.ts';

const HEARTBEAT_MS = 20_000;

vi.mock('node:timers/promises', () => ({
    setTimeout: (ms: number, _: unknown, about?: { signal: AbortSignal }) =>
        ms === HEARTBEAT_MS
            ? new Promise((_resolve, reject) => {
                  about?.signal.addEventListener('abort', () => {
                      reject(new Error('stopped'));
                  });
              })
            : Promise.resolve(),
}));

const client = {
    begin: vi.fn<ConnectorClient['begin']>(),
    claim: vi.fn<ConnectorClient['claim']>(),
    heartbeat: vi.fn<ConnectorClient['heartbeat']>(),
    report: vi.fn<ConnectorClient['report']>(),
};
const journal = {
    begin: vi.fn<PrintJournal['begin']>(),
    record: vi.fn<PrintJournal['record']>(),
};
const printer = {
    preflight: vi.fn(() => Promise.resolve()),
    prepare: vi.fn(async () => ({ bytes: Buffer.from('bon'), job: JOB })),
    submit: vi.fn(async () => ({ message: 'Verzonden', printerJobId: '7' })),
};

function work(): Promise<void> {
    return new ConnectorWorker(
        client as unknown as ConnectorClient,
        printer,
        journal as unknown as PrintJournal,
    ).run(new AbortController().signal, true);
}

beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, 'error').mockReturnValue();
    vi.spyOn(console, 'info').mockReturnValue();
    client.claim.mockResolvedValue(JOB);
});

describe('a claimed receipt', () => {
    it('is printed once and reported', async () => {
        await work();
        expect(printer.submit).toHaveBeenCalledOnce();
        expect(journal.record.mock.calls).toEqual([
            [JOB, JobState.Submitting],
            [JOB, JobState.Submitted, '7'],
        ]);
        expect(client.report).toHaveBeenCalledExactlyOnceWith(JOB, {
            message: 'Verzonden',
            printerJobId: '7',
            status: JobState.Submitted,
        });
    });

    it('is not printed when this attempt stands in the journal', async () => {
        journal.begin.mockImplementationOnce(() => {
            throw new ConnectorError('Staat er al', true);
        });
        await work();
        expect(printer.prepare).not.toHaveBeenCalled();
        expect(client.report).toHaveBeenCalledExactlyOnceWith(
            JOB,
            expect.objectContaining({ status: JobState.Uncertain }),
        );
    });

    it('failed when it broke before it was sent', async () => {
        printer.prepare.mockRejectedValueOnce(new Error('broken'));
        await work();
        expect(printer.submit).not.toHaveBeenCalled();
        expect(client.report).toHaveBeenCalledExactlyOnceWith(
            JOB,
            expect.objectContaining({ status: JobState.Failed }),
        );
    });

    it('is uncertain when it broke while it was sent', async () => {
        printer.submit.mockRejectedValueOnce(new Error('broken'));
        await work();
        expect(client.report).toHaveBeenCalledExactlyOnceWith(
            JOB,
            expect.objectContaining({ status: JobState.Uncertain }),
        );
    });

    it('is reported at most three times, and never printed again', async () => {
        client.report.mockRejectedValue(new Error('no connection'));
        await work();
        expect(client.report).toHaveBeenCalledTimes(3);
        expect(printer.submit).toHaveBeenCalledOnce();
        client.report.mockReset();
    });
});

describe('a printer that is off', () => {
    it('is told to the shop, and no receipt is claimed', async () => {
        printer.preflight.mockRejectedValueOnce(
            new ConnectorError('De printer reageert niet.'),
        );
        await work();
        expect(client.claim).not.toHaveBeenCalled();
        expect(client.heartbeat).toHaveBeenCalledExactlyOnceWith(
            'De printer reageert niet.',
        );
    });
});
