import { randomUUID } from 'node:crypto';

import { Channel } from '@minomarkt/shared/values/people';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';

import {
    type JobAnswer,
    JobOutcome,
    runJobOnce,
} from '../../lib/jobs/run-job.ts';
import { writeLog } from '../../modules/staff/access/log.ts';
import {
    actorFrom,
    type CommandAnswer,
    type CommandContext,
} from './define-command.ts';

const RESULTS: Readonly<Record<JobOutcome, ActionResult>> = {
    [JobOutcome.AlreadyRan]: ActionResult.Refused,
    [JobOutcome.Done]: ActionResult.Done,
    [JobOutcome.Failed]: ActionResult.Failed,
    [JobOutcome.Unknown]: ActionResult.Refused,
};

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

export async function startJob(
    context: CommandContext,
    name: string,
): Promise<CommandAnswer> {
    return { lines: linesOf(name, await runAndLog(context, name)) };
}
