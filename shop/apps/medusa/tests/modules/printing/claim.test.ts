import { JobState } from '@minomarkt/shared/values/order';
import { describe, expect, it } from 'vitest';

import {
    claimFor,
    columnsOf,
    jobOf,
    type StoredJob,
} from '../../../src/modules/printing/claim.ts';

const NOW = new Date('2027-01-09T16:00:00.000Z');

const QUEUED: StoredJob = {
    attempt: 0,
    fingerprint: 'content',
    lease_hash: null,
    lease_until: null,
    message: 'Printtaak aangemaakt',
    printer_number: null,
    state: JobState.Queued,
    station_id: 'kitchen',
};

const REQUEST = {
    fingerprint: 'content',
    jobId: 'job',
    leaseHash: 'lease',
    now: NOW,
    stationId: 'kitchen',
};

describe('giving out a job', () => {
    it('gives the queued job of this station', () => {
        expect(claimFor(REQUEST, [], QUEUED)).toMatchObject({
            job: {
                attempt: 1,
                leaseHash: 'lease',
                state: JobState.Claimed,
            },
            ok: true,
        });
    });

    it.each([JobState.Claimed, JobState.Submitting])(
        'gives nothing while another is %s',
        (state) => {
            expect(claimFor(REQUEST, [{ state }], QUEUED)).toBeNull();
        },
    );

    it('gives nothing of another station, or that is gone', () => {
        const elsewhere = { ...QUEUED, station_id: 'bar' };
        const taken = { ...QUEUED, state: JobState.Claimed };
        expect(claimFor(REQUEST, [], elsewhere)).toBeNull();
        expect(claimFor(REQUEST, [], taken)).toBeNull();
        expect(claimFor(REQUEST, [], undefined)).toBeNull();
    });

    it('stops a job of which the order changed', () => {
        const changed = { ...REQUEST, fingerprint: 'newer' };
        expect(claimFor(changed, [], QUEUED)).toMatchObject({
            job: { attempt: 0, state: JobState.Failed },
            ok: true,
        });
    });

    it('stores and reads the same job', () => {
        const job = jobOf(QUEUED);
        expect(jobOf(columnsOf(job))).toEqual(job);
    });
});
