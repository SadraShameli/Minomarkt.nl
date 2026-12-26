import { randomUUID } from 'node:crypto';

import { dayOf, timeOf } from '@minomarkt/shared/dates';
import { Channel } from '@minomarkt/shared/values/people';
import {
    ActionResult,
    SettingGroup,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { nextTurn } from '../../lib/jobs/dutch-clock.ts';
import {
    type Job,
    type JobAnswer,
    JobOutcome,
    loadJobs,
    runJobOnce,
} from '../../lib/jobs/run-job.ts';
import { writeLog } from '../../modules/staff/access/log.ts';
import { readSettings } from '../../modules/system/settings/read.ts';
import { readJobs } from '../../workflows/messages/message-overview.ts';
import {
    actorFrom,
    type CommandContext,
    defineCommand,
    defineWork,
    NoInput,
} from '../shop-runner/define-command.ts';

const RESULTS: Readonly<Record<JobOutcome, ActionResult>> = {
    [JobOutcome.AlreadyRan]: ActionResult.Refused,
    [JobOutcome.Done]: ActionResult.Done,
    [JobOutcome.Failed]: ActionResult.Failed,
    [JobOutcome.Unknown]: ActionResult.Refused,
};

const JobName = z.strictObject({ name: z.string().min(1) });

function momentText(moment: Date | null | undefined): string | null {
    return moment ? `${dayOf(moment)} ${timeOf(moment)}` : null;
}

async function findJob(name: string): Promise<Job> {
    const jobs = await loadJobs();
    const job = jobs.find(({ config }) => config.name === name);
    if (!job) {
        const names = jobs.map(({ config }) => config.name);
        throw new Error(
            `De taak "${name}" bestaat niet. Kies uit: ${names.join(', ')}.`,
        );
    }
    return job;
}

function linesOf(name: string, answer: JobAnswer): string[] {
    switch (answer.outcome) {
        case JobOutcome.Done:
            return [
                `${name} is klaar.`,
                ...(answer.result === null
                    ? []
                    : [JSON.stringify(answer.result)]),
            ];
        case JobOutcome.AlreadyRan:
            throw new Error(
                `${name} is voor deze beurt al gelukt of is nu bezig. Er is niets gestart.`,
            );
        case JobOutcome.Failed:
            throw new Error(`${name} is mislukt: ${answer.error}`);
        case JobOutcome.Unknown:
            throw new Error(`De taak "${name}" bestaat niet.`);
    }
}

async function runAndLog(
    context: CommandContext,
    name: string,
): Promise<JobAnswer> {
    const { scope } = context;
    const person = actorFrom(context);
    let result: ActionResult = ActionResult.Failed;
    try {
        const answer = await runJobOnce(scope, name);
        result = RESULTS[answer.outcome];
        return answer;
    } finally {
        await writeLog(scope, {
            action: StaffAction.JobRun,
            channel: Channel.System,
            details: {},
            key: randomUUID(),
            person,
            result,
            subject: name,
        });
    }
}

export default defineCommand({
    summary: 'Taken',
    works: {
        list: defineWork({
            changes: false,
            input: NoInput,
            run: async ({ scope }) => {
                const [jobs, { jobsStopped }] = await Promise.all([
                    readJobs(scope),
                    readSettings(SettingGroup.Running, { fresh: true }),
                ]);
                const now = new Date();
                return {
                    rows: jobs.map(({ lastGoodRun, lastRun, name, times }) => ({
                        taak: name,
                        tijden: times,
                        'laatste keer': momentText(lastRun?.started_at),
                        'laatste keer goed': momentText(
                            lastGoodRun?.started_at,
                        ),
                        fout: lastRun?.error ?? null,
                        'volgende keer': jobsStopped
                            ? 'gestopt'
                            : momentText(nextTurn(times, now)),
                    })),
                };
            },
            summary: 'Toont elke taak met de laatste en de volgende keer',
        }),
        run: defineWork({
            action: StaffAction.JobRun,
            changes: true,
            input: JobName,
            run: async (context, { name }) => {
                await findJob(name);
                return { lines: linesOf(name, await runAndLog(context, name)) };
            },
            summary:
                'Start één taak één keer, ook als alle taken gestopt zijn: name=',
            test: async (_context, { name }) => {
                const { times } = await findJob(name);
                return {
                    lines: [
                        `${name} (${times}) zou nu één keer starten, ook als alle taken gestopt zijn.`,
                    ],
                };
            },
        }),
    },
});
