import { randomUUID } from 'node:crypto';

import { Channel } from '@minomarkt/shared/values/people';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';

import { writeLog } from '../../modules/staff/access/log.ts';
import { actorFrom, type CommandContext } from './define-command.ts';

export async function logWork<Answer>(
    context: CommandContext,
    subject: string,
    work: () => Promise<Answer>,
    resultOf: (answer: Answer) => ActionResult = () => ActionResult.Done,
): Promise<Answer> {
    const person = actorFrom(context);
    let result: ActionResult = ActionResult.Failed;
    try {
        const answer = await work();
        result = resultOf(answer);
        return answer;
    } finally {
        await writeLog(context.scope, {
            action: StaffAction.JobRun,
            channel: Channel.System,
            details: {},
            key: randomUUID(),
            person,
            result,
            subject,
        });
    }
}
