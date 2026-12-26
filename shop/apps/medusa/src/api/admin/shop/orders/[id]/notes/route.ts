import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { Id } from '@minomarkt/shared/shapes/basics';
import type { OrderForStaff } from '@minomarkt/shared/shapes/order';
import { Channel } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { actorOf } from '../../../../../../modules/staff/access/log.ts';
import { requireStaff } from '../../../../../../modules/staff/access/require-staff.ts';
import { readBody } from '../../../../../../workflows/settings/input.ts';
import {
    addNote,
    AddNoteBody,
} from '../../../../../../workflows/staff-orders/add-note.ts';
import { readOrder } from '../../../../../../workflows/staff-orders/read/read-order.ts';

export async function POST(
    { auth_context: auth, body, params, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<OrderForStaff>,
): Promise<void> {
    const person = await requireStaff(scope, auth, StaffAction.OrderNote);
    const orderId = readBody(Id, params.id);
    await addNote(scope).run({
        input: {
            ...readBody(AddNoteBody, body),
            actor: actorOf(person),
            channel: Channel.Dashboard,
            orderId,
        },
    });
    response.json(await readOrder(scope, orderId));
}
