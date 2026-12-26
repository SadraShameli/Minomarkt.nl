import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';

import { requireStaff } from '../../../../../modules/staff/access/require-staff.ts';
import { readBody } from '../../../../../workflows/settings/input.ts';
import {
    findOrders,
    type FoundOrders,
    OrderQuestion,
} from '../../../../../workflows/staff-orders/read/find-orders.ts';

export async function GET(
    { auth_context: auth, query, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<FoundOrders>,
): Promise<void> {
    await requireStaff(scope, auth);
    response.json(await findOrders(scope, readBody(OrderQuestion, query)));
}
