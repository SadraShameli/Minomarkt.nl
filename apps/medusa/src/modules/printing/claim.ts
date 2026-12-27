import { JobState } from '@minomarkt/shared/values/order';

import {
    claim,
    IN_HAND,
    type Job,
    type JobEvent,
    type JobStep,
    reject,
} from './job-machine.ts';

export interface StoredJob {
    readonly attempt: number;
    readonly fingerprint: string | null;
    readonly lease_hash: string | null;
    readonly lease_until: Date | null;
    readonly message: string | null;
    readonly printer_number: string | null;
    readonly state: JobState;
    readonly station_id: string | null;
}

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
        leaseHash: row.lease_hash,
        leaseUntil: row.lease_until,
        message: row.message ?? '',
        printerNumber: row.printer_number ?? '',
        state: row.state,
        stationId: row.station_id,
    };
}

export function columnsOf(job: Job): StoredJob {
    return {
        attempt: job.attempt,
        fingerprint: job.fingerprint,
        lease_hash: job.leaseHash,
        lease_until: job.leaseUntil,
        message: job.message,
        printer_number: job.printerNumber,
        state: job.state,
        station_id: job.stationId,
    };
}

export function eventColumns(event: JobEvent, person: string | null) {
    const { attempt, message, state, time } = event;
    return { attempt, message, person, state, time };
}

export function claimFor(
    { fingerprint, leaseHash, now, stationId }: ClaimRequest,
    jobsOfStation: readonly Pick<StoredJob, 'state'>[],
    row: StoredJob | undefined,
): JobStep | null {
    const isBusy = jobsOfStation.some(({ state }) => IN_HAND.includes(state));
    if (
        isBusy ||
        row === undefined ||
        row.station_id !== stationId ||
        row.state !== JobState.Queued
    ) {
        return null;
    }
    const job = jobOf(row);
    return job.fingerprint !== null && job.fingerprint !== fingerprint
        ? reject(job, now)
        : claim(job, { fingerprint, leaseHash, now });
}
