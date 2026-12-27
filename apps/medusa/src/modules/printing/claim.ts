import { JobState } from '@minomarkt/shared/values/order';

import {
    claim,
    IN_HAND,
    type Job,
    type JobStep,
    reject,
} from './job-machine.ts';

export type StoredJob = Omit<Job, 'message' | 'printer_number'> & {
    readonly message: string | null;
    readonly printer_number: string | null;
};

export interface ClaimRequest {
    readonly fingerprint: string;
    readonly jobId: string;
    readonly leaseHash: string;
    readonly now: Date;
    readonly stationId: string;
}

export function jobOf(row: StoredJob): Job {
    return {
        attempt: row.attempt,
        fingerprint: row.fingerprint,
        lease_hash: row.lease_hash,
        lease_until: row.lease_until,
        message: row.message ?? '',
        printer_number: row.printer_number ?? '',
        state: row.state,
        station_id: row.station_id,
    };
}

export function claimFor(
    { fingerprint, leaseHash, now, stationId }: ClaimRequest,
    jobsOfStation: readonly Pick<StoredJob, 'state'>[],
    row: StoredJob | undefined,
): JobStep | null {
    const isBusy = jobsOfStation.some(({ state }) => IN_HAND.includes(state));
    if (
        isBusy ||
        row?.station_id !== stationId ||
        row.state !== JobState.Queued
    ) {
        return null;
    }
    const job = jobOf(row);
    return job.fingerprint !== null && job.fingerprint !== fingerprint
        ? reject(job, now)
        : claim(job, { fingerprint, leaseHash, now });
}
