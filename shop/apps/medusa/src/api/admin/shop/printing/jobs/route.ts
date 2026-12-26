import { randomUUID } from 'node:crypto';

import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { Channel } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { actorOf } from '../../../../../modules/staff/access/log.ts';
import { requireStaff } from '../../../../../modules/staff/access/require-staff.ts';
import {
    printAgain,
    PrintAgainInput,
} from '../../../../../workflows/printing/print-receipt.ts';
import { readBody } from '../../../../../workflows/settings/input.ts';

const PrintAgainBody = PrintAgainInput.pick({
    orderId: true,
    requestId: true,
});

export async function POST(
    { auth_context: auth, body, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<{ readonly id: string }>,
): Promise<void> {
    const person = await requireStaff(scope, auth, StaffAction.PrintAgain);
    response.json(
        await printAgain(scope, {
            ...readBody(PrintAgainBody, body),
            actor: actorOf(person),
            channel: Channel.Dashboard,
            key: randomUUID(),
        }),
    );
}
