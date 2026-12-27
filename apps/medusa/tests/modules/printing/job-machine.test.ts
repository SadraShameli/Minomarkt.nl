import { JobState, OrderState } from '@minomarkt/shared/values/order';
import { describe, expect, it } from 'vitest';

import {
    authorize,
    begin,
    cancel,
    claim,
    expire,
    extend,
    finish,
    type Job,
    JobRefusal,
    type JobStep,
    LEASE_SECONDS,
    mayPrint,
    reject,
    release,
} from '~/modules/printing/job-machine';

const NOW = new Date('2027-01-09T16:00:00.000Z');
const SOON = new Date(NOW.getTime() + 60_000);
const STATES = Object.values(JobState);

function inState(state: JobState, changes: Partial<Job> = {}): Job {
    return {
        attempt: state === JobState.Held || state === JobState.Queued ? 0 : 1,
        fingerprint: 'content',
        lease_hash: 'lease',
        lease_until: SOON,
        message: '',
        printer_number: '',
        state,
        station_id: 'station',
        ...changes,
    };
}

function outcome(step: JobStep): string {
    return step.ok ? step.job.state : step.refusal;
}

const releaseIt = (job: Job, confirmed = false): JobStep =>
    release(job, {
        confirmed,
        fingerprint: 'content',
        now: NOW,
        stationId: 'station',
    });

const finishAs = (state: JobState) => (job: Job) =>
    finish(job, { message: 'Klaar', now: NOW, printerNumber: '7', state });

const { Changed, CheckPrinter, ContentChanged, NotCancellable } = JobRefusal;

const TABLE: readonly [string, (job: Job) => JobStep, readonly string[]][] = [
    [
        'release',
        releaseIt,
        [
            'queued',
            CheckPrinter,
            CheckPrinter,
            CheckPrinter,
            CheckPrinter,
            'queued',
            CheckPrinter,
            CheckPrinter,
        ],
    ],
    [
        'release after looking at the printer',
        (job) => releaseIt(job, true),
        [
            'queued',
            CheckPrinter,
            CheckPrinter,
            CheckPrinter,
            CheckPrinter,
            'queued',
            'queued',
            CheckPrinter,
        ],
    ],
    [
        'reject',
        (job) => reject(job, NOW),
        [
            Changed,
            'failed',
            'failed',
            Changed,
            Changed,
            Changed,
            Changed,
            Changed,
        ],
    ],
    [
        'claim',
        (job) =>
            claim(job, { fingerprint: 'content', leaseHash: 'new', now: NOW }),
        [
            ContentChanged,
            'claimed',
            ContentChanged,
            ContentChanged,
            ContentChanged,
            ContentChanged,
            ContentChanged,
            ContentChanged,
        ],
    ],
    [
        'begin',
        (job) => begin(job, NOW),
        [
            Changed,
            Changed,
            'submitting',
            Changed,
            Changed,
            Changed,
            Changed,
            Changed,
        ],
    ],
    [
        'extend',
        (job) => extend(job, NOW),
        [
            Changed,
            Changed,
            'claimed',
            'submitting',
            Changed,
            Changed,
            Changed,
            Changed,
        ],
    ],
    [
        'finish as sent',
        finishAs(JobState.Submitted),
        [
            Changed,
            Changed,
            Changed,
            'submitted',
            Changed,
            Changed,
            'submitted',
            Changed,
        ],
    ],
    [
        'finish as failed',
        finishAs(JobState.Failed),
        [
            Changed,
            Changed,
            'failed',
            'failed',
            Changed,
            Changed,
            'failed',
            Changed,
        ],
    ],
    [
        'finish as uncertain',
        finishAs(JobState.Uncertain),
        [
            Changed,
            Changed,
            'uncertain',
            'uncertain',
            Changed,
            Changed,
            'uncertain',
            Changed,
        ],
    ],
    [
        'cancel',
        (job) => cancel(job, NOW),
        [
            'cancelled',
            'cancelled',
            NotCancellable,
            NotCancellable,
            NotCancellable,
            'cancelled',
            NotCancellable,
            'cancelled',
        ],
    ],
];

describe.each(TABLE)('%s', (_name, step, outcomes) => {
    it.each(STATES.map((state, place) => [state, outcomes[place]] as const))(
        'from %s gives %s',
        (state, expected) => {
            expect(outcome(step(inState(state)))).toBe(expected);
        },
    );
});

describe('the time of a lease', () => {
    const atTheEnd = inState(JobState.Claimed, { lease_until: NOW });

    it('is over at second 120', () => {
        const last = new Date(NOW.getTime() - 1);
        expect(outcome(begin(atTheEnd, last))).toBe(JobState.Submitting);
        expect(outcome(begin(atTheEnd, NOW))).toBe(Changed);
        expect(outcome(extend(atTheEnd, NOW))).toBe(Changed);
        expect(expire(atTheEnd, last)).toMatchObject({ event: null });
    });

    it('ends surely not printed before sending, uncertain after it', () => {
        const sending = { ...atTheEnd, state: JobState.Submitting };
        expect(outcome(expire(atTheEnd, NOW))).toBe(JobState.Failed);
        expect(outcome(expire(sending, NOW))).toBe(JobState.Uncertain);
    });

    it('starts again with every sign of life', () => {
        const step = extend(inState(JobState.Submitting), NOW);
        expect(step.ok && step.job.lease_until).toEqual(
            new Date(NOW.getTime() + LEASE_SECONDS * 1000),
        );
    });
});

describe('a job', () => {
    it('goes to the same printer when it is tried again', () => {
        const step = release(inState(JobState.Failed), {
            confirmed: false,
            fingerprint: 'content',
            now: NOW,
            stationId: 'other',
        });
        expect(outcome(step)).toBe(JobRefusal.OtherPrinter);
    });

    it.each([JobState.Failed, JobState.Uncertain])(
        'that was %s gets the content of now, and is given out with it',
        (state) => {
            const step = release(inState(state), {
                confirmed: true,
                fingerprint: 'newer',
                now: NOW,
                stationId: 'station',
            });
            const given = claim(step.ok ? step.job : inState(state), {
                fingerprint: 'newer',
                leaseHash: 'new',
                now: NOW,
            });
            expect(outcome(given)).toBe(JobState.Claimed);
        },
    );

    it.each([
        ['another content', { fingerprint: 'newer', stationId: 'station' }],
        ['another station', { fingerprint: 'content', stationId: 'other' }],
    ])('that still waits is released again for %s', (_name, wanted) => {
        const step = release(inState(JobState.Queued), {
            confirmed: false,
            now: NOW,
            ...wanted,
        });
        expect(step).toMatchObject({
            job: {
                fingerprint: wanted.fingerprint,
                state: JobState.Queued,
                station_id: wanted.stationId,
            },
            ok: true,
        });
    });

    it('is not given out with another content', () => {
        const step = claim(inState(JobState.Queued), {
            fingerprint: 'newer',
            leaseHash: 'new',
            now: NOW,
        });
        expect(outcome(step)).toBe(ContentChanged);
    });

    it('hears the same result twice and writes it once', () => {
        const sent = inState(JobState.Submitted, { printer_number: '7' });
        expect(finishAs(JobState.Submitted)(sent)).toEqual({
            event: null,
            job: sent,
            ok: true,
        });
    });

    it('only listens to the attempt and code that have it', () => {
        const job = inState(JobState.Uncertain);
        const own = { attempt: 1, leaseHash: 'lease' };
        expect(authorize(job, own)).toBeNull();
        expect(authorize(job, { ...own, attempt: 2 })).toBe(
            JobRefusal.LeaseInvalid,
        );
        expect(authorize(job, { ...own, leaseHash: 'other' })).toBe(
            JobRefusal.LeaseInvalid,
        );
        expect(authorize({ ...job, lease_hash: null }, own)).toBe(
            JobRefusal.LeaseInvalid,
        );
    });

    it('is only for an order that was received and stands', () => {
        expect(Object.values(OrderState).filter(mayPrint)).toEqual([
            OrderState.Received,
            OrderState.Preparing,
            OrderState.Ready,
            OrderState.PickedUp,
            OrderState.NotPickedUp,
        ]);
    });
});
