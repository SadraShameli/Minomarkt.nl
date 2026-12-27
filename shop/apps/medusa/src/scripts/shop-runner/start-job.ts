import { ActionResult } from '@minomarkt/shared/values/staff-actions';

import { type JobAnswer, JobOutcome, runJobOnce } from '~/lib/jobs/run-job';

import type { CommandAnswer, CommandContext } from './define-command.ts';
import { logWork } from './log-work.ts';

const RESULTS: Readonly<Record<JobOutcome, ActionResult>> = {
    [JobOutcome.AlreadyRan]: ActionResult.Refused,
    [JobOutcome.Done]: ActionResult.Done,
    [JobOutcome.Failed]: ActionResult.Failed,
    [JobOutcome.Unknown]: ActionResult.Refused,
};

function linesOf(name: string, answer: JobAnswer): string[] {
    switch (answer.outcome) {
        case JobOutcome.Done: {
            return [
                `${name} is klaar.`,
                ...(answer.result === null
                    ? []
                    : [JSON.stringify(answer.result)]),
            ];
        }
        case JobOutcome.AlreadyRan: {
            throw new Error(
                `${name} is voor deze beurt al gelukt of is nu bezig. Er is niets gestart.`,
            );
        }
        case JobOutcome.Failed: {
            throw new Error(`${name} is mislukt: ${answer.error}`);
        }
        case JobOutcome.Unknown: {
            throw new Error(`De taak "${name}" bestaat niet.`);
        }
    }
}

export async function startJob(
    context: CommandContext,
    name: string,
): Promise<CommandAnswer> {
    const answer = await logWork(
        context,
        name,
        () => runJobOnce(context.scope, name),
        ({ outcome }) => RESULTS[outcome],
    );
    return { lines: linesOf(name, answer) };
}
