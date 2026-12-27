import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { Channel } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { actorOf } from '~/modules/staff/access/log';
import { requireStaff } from '~/modules/staff/access/require-staff';
import {
    printAgain,
    PrintAgainInput,
} from '~/workflows/printing/print-receipt';
import { readBody } from '~/workflows/settings/input';

const PrintAgainBody = PrintAgainInput.pick({
    orderId: true,
    requestId: true,
});

export async function POST(
    { auth_context: auth, body, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<{ readonly id: string }>,
): Promise<void> {
    const person = await requireStaff(scope, auth, StaffAction.PrintAgain);
    const asked = readBody(PrintAgainBody, body);
    response.json(
        await printAgain(scope, {
            ...asked,
            actor: actorOf(person),
            channel: Channel.Dashboard,
            key: asked.requestId,
        }),
    );
}
