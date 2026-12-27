import { randomUUID } from 'node:crypto';

import { Channel } from '@minomarkt/shared/values/people';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';

import type { StaffContext } from '~/cli/work';
import { actorOf, writeLog } from '~/modules/staff/access/log';

export async function logWork<Answer>(
    { person, scope }: StaffContext,
    subject: string,
    work: () => Promise<Answer>,
    resultOf: (answer: Answer) => ActionResult = () => ActionResult.Done,
): Promise<Answer> {
    let result: ActionResult = ActionResult.Failed;
    try {
        const answer = await work();
        result = resultOf(answer);
        return answer;
    } finally {
        await writeLog(scope, {
            action: StaffAction.JobRun,
            channel: Channel.System,
            details: {},
            key: randomUUID(),
            person: actorOf(person),
            result,
            subject,
        });
    }
}
