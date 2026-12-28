import { JobState, OrderState } from '@minomarkt/shared/values/order';

export const LEASE_SECONDS = 120;

export const JobRefusal = {
    Changed: 'changed',
    CheckPrinter: 'check_printer',
    ContentChanged: 'content_changed',
    LeaseInvalid: 'lease_invalid',
    NotCancellable: 'not_cancellable',
    OtherPrinter: 'other_printer',
} as const;

export type JobRefusal = (typeof JobRefusal)[keyof typeof JobRefusal];

export const JOB_REFUSAL_TEXTS: Readonly<Record<JobRefusal, string>> = {
    [JobRefusal.Changed]: 'De printtaak is gewijzigd. Vernieuw de wachtrij.',
    [JobRefusal.CheckPrinter]:
        'Kijk eerst of de bon al uit de printer kwam. Print hem daarna pas opnieuw.',
    [JobRefusal.ContentChanged]:
        'De bestelling is gewijzigd. Maak een nieuwe printopdracht.',
    [JobRefusal.LeaseInvalid]:
        'Kijk of de bon eruit kwam en vernieuw de lijst.',
    [JobRefusal.NotCancellable]:
        'Deze taak kan niet veilig worden geannuleerd.',
    [JobRefusal.OtherPrinter]:
        'Opnieuw printen gaat met dezelfde printer en hetzelfde bonformaat.',
};

export const JOB_MESSAGES = {
    begun: 'Verzending naar printer gestart',
    cancelled: 'Geannuleerd',
    claimed: 'De printer heeft de bon opgehaald',
    made: 'Printtaak aangemaakt',
    done: 'De bestelling is afgerond zonder deze bon.',
    orderChanged:
        'Bestelling gewijzigd. Annuleer deze taak en maak een nieuwe afdrukopdracht.',
    orderGone: 'Bestelling niet beschikbaar voor afdrukken.',
    released: 'Vrijgegeven',
    releasedAgain: 'Handmatig opnieuw vrijgegeven',
    stationGone:
        'Deze printer is ontkoppeld. Annuleer deze taak en maak een nieuwe afdrukopdracht.',
    timeOver:
        'De printer was niet verbonden. Deze bon wordt niet vanzelf opnieuw geprint.',
    tryingAgain:
        'De bon kan nu niet worden gemaakt. We proberen het tien minuten opnieuw.',
    unreadable:
        'De bon van deze bestelling kan niet worden gemaakt. Er is niets afgedrukt.',
} as const;

export interface Job {
    readonly attempt: number;
    readonly fingerprint: string | null;
    readonly lease_hash: string | null;
    readonly lease_until: Date | null;
    readonly message: string;
    readonly printer_number: string;
    readonly state: JobState;
    readonly station_id: string | null;
}

export interface JobEvent {
    readonly attempt: number;
    readonly message: string;
    readonly state: JobState;
    readonly time: Date;
}

export type JobStep =
    | { readonly event: JobEvent | null; readonly job: Job; readonly ok: true }
    | { readonly ok: false; readonly refusal: JobRefusal };

const PRINTABLE: ReadonlySet<OrderState> = new Set([
    OrderState.Received,
    OrderState.Preparing,
    OrderState.Ready,
    OrderState.PickedUp,
    OrderState.NotPickedUp,
]);

export const DONE_STATES: readonly JobState[] = [
    JobState.Submitted,
    JobState.Cancelled,
];

export const ACTIVE_STATES: readonly JobState[] = Object.values(
    JobState,
).filter((state) => !DONE_STATES.includes(state));

export const NEEDS_ATTENTION: readonly JobState[] = [
    JobState.Failed,
    JobState.Uncertain,
];

const RELEASABLE: ReadonlySet<JobState> = new Set([
    JobState.Held,
    JobState.Failed,
    JobState.Uncertain,
]);

const CANCELLABLE: ReadonlySet<JobState> = new Set([
    JobState.Held,
    JobState.Queued,
    JobState.Failed,
    JobState.Cancelled,
]);

const RESULTS: ReadonlySet<JobState> = new Set([
    JobState.Submitted,
    JobState.Failed,
    JobState.Uncertain,
]);

const WAITS_FOR_RESULT: ReadonlySet<JobState> = new Set([
    JobState.Claimed,
    JobState.Submitting,
    JobState.Uncertain,
]);

export const IN_HAND: readonly JobState[] = [
    JobState.Claimed,
    JobState.Submitting,
];

export function mayPrint(state: OrderState): boolean {
    return PRINTABLE.has(state);
}

export function isActive({ state }: Pick<Job, 'state'>): boolean {
    return !DONE_STATES.includes(state);
}

function isInHand({ state }: Pick<Job, 'state'>): boolean {
    return IN_HAND.includes(state);
}

function refuse(refusal: JobRefusal): JobStep {
    return { ok: false, refusal };
}

function record(
    job: Job,
    state: JobState,
    time: Date,
    message: string,
    changes: Partial<Job> = {},
): JobStep {
    const next: Job = { ...job, ...changes, message, state };
    return {
        ok: true,
        event: { attempt: next.attempt, message, state, time },
        job: next,
    };
}

function leaseFrom(now: Date): Date {
    return new Date(now.getTime() + LEASE_SECONDS * 1000);
}

function isOver({ lease_until }: Job, now: Date): boolean {
    return lease_until === null || lease_until <= now;
}

function isOutdated(
    job: Job,
    wanted: { readonly fingerprint: string; readonly stationId: string },
): boolean {
    return (
        job.state === JobState.Queued &&
        (job.fingerprint !== wanted.fingerprint ||
            job.station_id !== wanted.stationId)
    );
}

export function release(
    job: Job,
    {
        confirmed,
        fingerprint,
        now,
        stationId,
    }: {
        readonly confirmed: boolean;
        readonly fingerprint: string;
        readonly now: Date;
        readonly stationId: string;
    },
): JobStep {
    if (
        (!RELEASABLE.has(job.state) &&
            !isOutdated(job, { fingerprint, stationId })) ||
        (job.state === JobState.Uncertain && !confirmed)
    ) {
        return refuse(JobRefusal.CheckPrinter);
    }
    const isRetry = job.attempt > 0;
    if (isRetry && stationId !== job.station_id) {
        return refuse(JobRefusal.OtherPrinter);
    }
    return record(
        job,
        JobState.Queued,
        now,
        isRetry ? JOB_MESSAGES.releasedAgain : JOB_MESSAGES.released,
        {
            fingerprint,
            lease_hash: null,
            lease_until: null,
            printer_number: '',
            station_id: stationId,
        },
    );
}

export function reject(
    job: Job,
    now: Date,
    message: string = JOB_MESSAGES.orderChanged,
): JobStep {
    return job.state === JobState.Queued || job.state === JobState.Claimed
        ? record(job, JobState.Failed, now, message, {
              lease_until: null,
          })
        : refuse(JobRefusal.Changed);
}

export function postpone(job: Job): JobStep {
    return job.state === JobState.Queued
        ? {
              ok: true,
              event: null,
              job: { ...job, message: JOB_MESSAGES.tryingAgain },
          }
        : refuse(JobRefusal.Changed);
}

export function claim(
    job: Job,
    {
        fingerprint,
        leaseHash,
        now,
    }: {
        readonly fingerprint: string;
        readonly leaseHash: string;
        readonly now: Date;
    },
): JobStep {
    if (
        job.state !== JobState.Queued ||
        (job.fingerprint !== null && job.fingerprint !== fingerprint)
    ) {
        return refuse(JobRefusal.ContentChanged);
    }
    return record(job, JobState.Claimed, now, JOB_MESSAGES.claimed, {
        attempt: job.attempt + 1,
        fingerprint,
        lease_hash: leaseHash,
        lease_until: leaseFrom(now),
    });
}

export function authorize(
    job: Job,
    lease: { readonly attempt: number; readonly leaseHash: string },
): JobRefusal | null {
    return job.lease_hash !== null &&
        job.lease_hash === lease.leaseHash &&
        job.attempt === lease.attempt
        ? null
        : JobRefusal.LeaseInvalid;
}

export function begin(job: Job, now: Date): JobStep {
    return job.state === JobState.Claimed && !isOver(job, now)
        ? record(job, JobState.Submitting, now, JOB_MESSAGES.begun, {
              lease_until: leaseFrom(now),
          })
        : refuse(JobRefusal.Changed);
}

export function extend(job: Job, now: Date): JobStep {
    return isInHand(job) && !isOver(job, now)
        ? {
              ok: true,
              event: null,
              job: { ...job, lease_until: leaseFrom(now) },
          }
        : refuse(JobRefusal.Changed);
}

export function finish(
    job: Job,
    {
        message,
        now,
        printerNumber,
        state,
    }: {
        readonly message: string;
        readonly now: Date;
        readonly printerNumber: string;
        readonly state: JobState;
    },
): JobStep {
    if (!RESULTS.has(state)) {
        return refuse(JobRefusal.Changed);
    }
    if (job.state === state && job.printer_number === printerNumber) {
        return { ok: true, event: null, job };
    }
    const wasNotSent =
        state === JobState.Submitted && job.state === JobState.Claimed;
    return WAITS_FOR_RESULT.has(job.state) && !wasNotSent
        ? record(job, state, now, message, {
              lease_until: null,
              printer_number: printerNumber,
          })
        : refuse(JobRefusal.Changed);
}

export function expire(job: Job, now: Date): JobStep {
    if (!isInHand(job) || !isOver(job, now)) {
        return { ok: true, event: null, job };
    }
    return record(
        job,
        job.state === JobState.Submitting
            ? JobState.Uncertain
            : JobState.Failed,
        now,
        JOB_MESSAGES.timeOver,
        { lease_until: null },
    );
}

export function cancel(
    job: Job,
    now: Date,
    message: string = JOB_MESSAGES.cancelled,
): JobStep {
    return CANCELLABLE.has(job.state)
        ? record(job, JobState.Cancelled, now, message)
        : refuse(JobRefusal.NotCancellable);
}
