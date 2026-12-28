import type { MedusaContainer } from '@medusajs/framework/types';
import { dayOf } from '@minomarkt/shared/dates';
import type { Day } from '@minomarkt/shared/shapes/basics';
import { ReportKind } from '@minomarkt/shared/values/message-kinds';
import { addHours } from 'date-fns';

import { doEach } from '~/lib/do-each';
import { isTriedAgain } from '~/lib/jobs/dutch-clock';
import { defineJob, type JobResult } from '~/lib/jobs/run-job';
import { SYSTEM_MODULE } from '~/modules/system/index';
import type { SystemService } from '~/modules/system/service';
import { readOwnerFiguresWithFaults } from '~/workflows/reports/read/owner-figures';
import { ClosedKind } from '~/workflows/reports/read/period';
import { sendReport } from '~/workflows/reports/send-report';

import morningReport from './morning-report';

const THURSDAY = 4;
const DAY_OF_MONTH = '04';
const HOURS_AFTER_MORNING = 1;

interface OwnerReport {
    readonly closed: ClosedKind;
    readonly kind: ReportKind;
}

export function reportsOf(today: Day): OwnerReport[] {
    return [
        { closed: ClosedKind.Day, kind: ReportKind.GoogleDay },
        ...(new Date(today).getUTCDay() === THURSDAY
            ? [{ closed: ClosedKind.Week, kind: ReportKind.GoogleWeek }]
            : []),
        ...(today.endsWith(`-${DAY_OF_MONTH}`)
            ? [{ closed: ClosedKind.Month, kind: ReportKind.GoogleMonth }]
            : []),
    ];
}

async function isMorningJustSent(
    scope: MedusaContainer,
    today: Day,
    now: Date,
): Promise<boolean> {
    const [run] = await scope
        .resolve<SystemService>(SYSTEM_MODULE)
        .listJobRuns(
            { job: morningReport.config.name, turn: today },
            { take: 1 },
        );
    const finishedAt = run?.finished_at ?? null;
    if (
        run === undefined ||
        finishedAt === null ||
        now > addHours(finishedAt, HOURS_AFTER_MORNING)
    ) {
        return false;
    }
    return (
        run.complete || !isTriedAgain(morningReport.times, today, finishedAt)
    );
}

export async function sendOwnerFigures(
    scope: MedusaContainer,
): Promise<JobResult> {
    const now = new Date();
    const today = dayOf(now);
    if (!(await isMorningJustSent(scope, today, now))) {
        return {};
    }
    const failed = new Set<string>();
    let chats = 0;
    await doEach(reportsOf(today), async ({ closed, kind }) => {
        chats += await sendReport(scope, {
            day: today,
            kind,
            read: async () => {
                const figures = await readOwnerFiguresWithFaults(
                    scope,
                    closed,
                    now,
                );
                for (const source of figures.failed) {
                    failed.add(source);
                }
                return figures.view;
            },
        });
    });
    return { chats, failed: [...failed] };
}

const googleFigures = defineJob({
    name: 'google-figures',
    times: '*/5 * * * *',
    work: sendOwnerFigures,
});

export default googleFigures;

export const config = googleFigures.config;
