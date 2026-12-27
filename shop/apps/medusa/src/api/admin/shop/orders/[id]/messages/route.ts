import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { Id } from '@minomarkt/shared/shapes/basics';
import { Channel } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { actorOf } from '~/modules/staff/access/log';
import { requireStaff } from '~/modules/staff/access/require-staff';
import { readOrderMessages } from '~/workflows/order-messages/read-order-messages';
import { sendOrderMessage } from '~/workflows/order-messages/send-order-message';
import {
    type OrderMessagesView,
    SendOrderMessageBody,
} from '~/workflows/order-messages/shapes';
import { readBody } from '~/workflows/settings/input';

export async function GET(
    { auth_context: auth, params, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<OrderMessagesView>,
): Promise<void> {
    await requireStaff(scope, auth);
    response.json(await readOrderMessages(scope, readBody(Id, params.id)));
}

export async function POST(
    { auth_context: auth, body, params, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<OrderMessagesView>,
): Promise<void> {
    const person = await requireStaff(scope, auth, StaffAction.OrderMail);
    const orderId = readBody(Id, params.id);
    await sendOrderMessage(scope, {
        ...readBody(SendOrderMessageBody, body),
        actor: actorOf(person),
        channel: Channel.Dashboard,
        orderId,
    });
    response.json(await readOrderMessages(scope, orderId));
}
