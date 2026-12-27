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

async function claimAfter(minutes: number): Promise<void> {
    printing.listQueuedJobs.mockResolvedValue([
        {
            id: 'job_1',
            order_id: 'order_1',
            updated_at: subMinutes(new Date(), minutes),
        },
    ]);
    await expect(
        claimNextJob({} as MedusaContainer, STATION),
    ).rejects.toThrow('No waiting receipt can be read.');
}

beforeEach(() => {
    vi.resetAllMocks();
});

describe('a receipt that cannot be made', () => {
    it('is tried again for ten minutes', async () => {
        await claimAfter(9);
        expect(printing.changeJob).not.toHaveBeenCalled();
    });

    it('then says so, instead of waiting for ever', async () => {
        await claimAfter(11);
        const [id, { step }] = printing.changeJob.mock.calls[0] as [
            string,
            JobChange,
        ];
        expect(id).toBe('job_1');
        expect(step(QUEUED)).toMatchObject({
            job: { message: JOB_MESSAGES.unreadable, state: JobState.Failed },
            ok: true,
        });
    });
});
