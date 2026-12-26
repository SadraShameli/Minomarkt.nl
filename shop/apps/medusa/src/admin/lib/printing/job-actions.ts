import type { PrintingSettings } from '@minomarkt/shared/settings/printing';
import { JobState } from '@minomarkt/shared/values/order';

import { mayPrint } from '../../../modules/printing/job-machine.ts';
import type { PrintJobView } from '../../../workflows/printing/read/board-shape.ts';

export const JobAction = {
    Release: 'release',
    Retry: 'retry',
    Cancel: 'cancel',
    PrintAgain: 'print_again',
} as const;

export type JobAction = (typeof JobAction)[keyof typeof JobAction];

export const WhyNot = {
    NoStation: 'no_station',
    OrderNotPrintable: 'order_not_printable',
} as const;

export type WhyNot = (typeof WhyNot)[keyof typeof WhyNot];

export interface JobButton {
    readonly action: JobAction;
    readonly whyNot: WhyNot | null;
}

const ACTIONS: Readonly<Record<JobState, readonly JobAction[]>> = {
    [JobState.Held]: [JobAction.Release, JobAction.Cancel],
    [JobState.Queued]: [JobAction.Cancel],
    [JobState.Claimed]: [],
    [JobState.Submitting]: [],
    [JobState.Submitted]: [JobAction.PrintAgain],
    [JobState.Failed]: [JobAction.Retry, JobAction.Cancel],
    [JobState.Uncertain]: [JobAction.Retry],
    [JobState.Cancelled]: [JobAction.PrintAgain],
};

const NEEDS_DEFAULT_STATION: readonly JobAction[] = [
    JobAction.Release,
    JobAction.PrintAgain,
];

function whyNot(
    action: JobAction,
    { order }: Pick<PrintJobView, 'order'>,
    { stationId }: Pick<PrintingSettings, 'stationId'>,
): WhyNot | null {
    if (action === JobAction.Cancel) {
        return null;
    }
    if (order === null || !mayPrint(order.state)) {
        return WhyNot.OrderNotPrintable;
    }
    return NEEDS_DEFAULT_STATION.includes(action) && stationId === null
        ? WhyNot.NoStation
        : null;
}

export function buttonsOf(
    job: Pick<PrintJobView, 'order' | 'state'>,
    settings: Pick<PrintingSettings, 'stationId'>,
): JobButton[] {
    return ACTIONS[job.state].map((action) => ({
        action,
        whyNot: whyNot(action, job, settings),
    }));
}
