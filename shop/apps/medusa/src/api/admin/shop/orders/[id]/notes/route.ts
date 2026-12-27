import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { Id } from '@minomarkt/shared/shapes/basics';
import type { OrderForStaff } from '@minomarkt/shared/shapes/order';
import { Channel } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { actorOf } from '~/modules/staff/access/log';
import { requireStaff } from '~/modules/staff/access/require-staff';
import { readBody } from '~/workflows/settings/input';
import {
    AddNoteBody,
    writeNote,
} from '~/workflows/staff-orders/add-note';
import { readOrder } from '~/workflows/staff-orders/read/read-order';

export async function POST(
    { auth_context: auth, body, params, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<OrderForStaff>,
): Promise<void> {
    const person = await requireStaff(scope, auth, StaffAction.OrderNote);
    const orderId = await writeNote(scope, readBody(Id, params.id), {
        ...readBody(AddNoteBody, body),
        actor: actorOf(person),
        channel: Channel.Dashboard,
    });
    response.json(await readOrder(scope, orderId));
}
