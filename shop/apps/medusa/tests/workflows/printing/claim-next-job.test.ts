import type { MedusaContainer } from '@medusajs/framework/types';
import { JobState, PaperLayout } from '@minomarkt/shared/values/order';
import { subMinutes } from 'date-fns';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
    type Job,
    JOB_MESSAGES,
} from '../../../src/modules/printing/job-machine.ts';
import type { JobChange } from '../../../src/modules/printing/service.ts';
import { claimNextJob } from '../../../src/workflows/printing/connector/claim.ts';

const { printing } = vi.hoisted(() => ({
    printing: {
        changeJob: vi.fn(),
        listQueuedJobs: vi.fn(),
        noteStationSeen: vi.fn(),
    },
}));

vi.mock('@sentry/bun', () => ({ captureException: vi.fn() }));
vi.mock('../../../src/workflows/printing/print-content.ts', () => ({
    readPrintContent: async () => {
        throw new Error('Invented fault');
    },
}));
vi.mock('../../../src/workflows/printing/print-receipt.ts', () => ({
    catchUpPrinting: vi.fn(),
}));
vi.mock('../../../src/workflows/printing/print-settings.ts', () => ({
    printingOf: () => printing,
}));

const STATION = {
    id: 'kitchen',
    name: 'Keuken',
    paper: PaperLayout.Thermal,
};

const QUEUED: Job = {
    attempt: 0,
    fingerprint: 'content',
    leaseHash: null,
    leaseUntil: null,
    message: '',
    printerNumber: '',
    state: JobState.Queued,
    stationId: STATION.id,
};

async function claimWith(
    message: string,
    minutes: number,
): Promise<JobChange['step'] | null> {
    printing.listQueuedJobs.mockResolvedValue([
        {
            id: 'job_1',
            message,
            order_id: 'order_1',
            updated_at: subMinutes(new Date(), minutes),
        },
    ]);
    await expect(
        claimNextJob({} as MedusaContainer, STATION),
    ).rejects.toThrow('No waiting receipt can be read.');
    const [call] = printing.changeJob.mock.calls as [string, JobChange][];
    return call?.[1].step ?? null;
}

beforeEach(() => {
    vi.resetAllMocks();
});

describe('a receipt that cannot be made', () => {
    it('keeps waiting at the first fault, however long it waited', async () => {
        const step = await claimWith(JOB_MESSAGES.released, 600);
        expect(step?.(QUEUED)).toMatchObject({
            event: null,
            job: { message: JOB_MESSAGES.tryingAgain, state: JobState.Queued },
        });
    });

    it('is tried again for ten minutes', async () => {
        expect(await claimWith(JOB_MESSAGES.tryingAgain, 9)).toBeNull();
    });

    it('then says so, instead of waiting for ever', async () => {
        const step = await claimWith(JOB_MESSAGES.tryingAgain, 11);
        expect(step?.(QUEUED)).toMatchObject({
            job: { message: JOB_MESSAGES.unreadable, state: JobState.Failed },
            ok: true,
        });
    });
});
