import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { ActionInput } from '@minomarkt/shared/shapes/answers';
import { Id } from '@minomarkt/shared/shapes/basics';
import type { MessageState } from '@minomarkt/shared/values/message-kinds';
import { Channel } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { actorOf } from '../../../../../../modules/staff/access/log.ts';
import { requireStaff } from '../../../../../../modules/staff/access/require-staff.ts';
import { retryMessage } from '../../../../../../workflows/messages/retry-message.ts';
import { readInput } from '../../../../../read-input.ts';

export async function POST(
    { auth_context: auth, body, params, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<{ state: MessageState }>,
): Promise<void> {
    const person = await requireStaff(scope, auth, StaffAction.MessageRetry);
    const { key } = readInput(ActionInput, body);
    const { result } = await retryMessage(scope).run({
        input: {
            actor: actorOf(person),
            channel: Channel.Dashboard,
            key,
            messageId: readInput(Id, params.id),
        },
    });
    response.json(result);
}
