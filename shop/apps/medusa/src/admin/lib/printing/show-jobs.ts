import { JobState } from '@minomarkt/shared/values/order';

import {
    DONE_STATES,
    isActive,
} from '../../../modules/printing/job-machine.ts';
import type { PrintJobView } from '../../../workflows/printing/read/board-shape.ts';

export const JobFilter = {
    Queue: 'queue',
    Attention: 'attention',
    History: 'history',
    All: 'all',
} as const;

export type JobFilter = (typeof JobFilter)[keyof typeof JobFilter];

const ONLINE_FOR_MS = 45_000;
const MINUTE_MS = 60_000;
const MINUTES_PER_HOUR = 60;
const HOURS_PER_DAY = 24;

export function needsAttention({
    state,
}: Pick<PrintJobView, 'state'>): boolean {
    return state === JobState.Failed || state === JobState.Uncertain;
}

const FITS: Readonly<
    Record<JobFilter, (job: Pick<PrintJobView, 'state'>) => boolean>
> = {
    [JobFilter.Queue]: isActive,
    [JobFilter.Attention]: needsAttention,
    [JobFilter.History]: ({ state }) => DONE_STATES.includes(state),
    [JobFilter.All]: () => true,
};

function pickupEnd({ order }: PrintJobView): string {
    return order?.pickup?.endsAt ?? '9';
}

export function showJobs(
    jobs: readonly PrintJobView[],
    filter: JobFilter,
    words: string,
): PrintJobView[] {
    const wanted = words.trim().toLocaleLowerCase('nl-NL');
    return jobs
        .filter(
            (job) =>
                FITS[filter](job) &&
                [job.order?.number, job.order?.customerName, job.id]
                    .join(' ')
                    .toLocaleLowerCase('nl-NL')
                    .includes(wanted),
        )
        .toSorted((one, other) =>
            filter === JobFilter.History
                ? other.changedAt.localeCompare(one.changedAt)
                : pickupEnd(one).localeCompare(pickupEnd(other)) ||
                  (one.order?.placedAt ?? one.madeAt).localeCompare(
                      other.order?.placedAt ?? other.madeAt,
                  ),
        );
}

export function isOnline(lastSeenAt: string | null, now: Date): boolean {
    return (
        lastSeenAt !== null &&
        now.getTime() - new Date(lastSeenAt).getTime() <= ONLINE_FOR_MS
    );
}

export function ageText(moment: string, now: Date): string {
    const minutes = Math.max(
        0,
        Math.floor((now.getTime() - new Date(moment).getTime()) / MINUTE_MS),
    );
    const hours = Math.floor(minutes / MINUTES_PER_HOUR);
    const days = Math.floor(hours / HOURS_PER_DAY);
    const [unit, value] =
        days > 0
            ? (['day', days] as const)
            : hours > 0
              ? (['hour', hours] as const)
              : (['minute', minutes] as const);
    return new Intl.NumberFormat('nl-NL', {
        style: 'unit',
        unit,
        unitDisplay: 'long',
    }).format(value);
}
