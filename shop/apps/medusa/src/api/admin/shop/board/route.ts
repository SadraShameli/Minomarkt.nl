import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';

import { requireStaff } from '../../../../modules/staff/access/require-staff.ts';
import { readBody } from '../../../../workflows/settings/input.ts';
import {
    type Board,
    BoardQuestion,
    readBoard,
} from '../../../../workflows/staff-orders/read/board.ts';

export async function GET(
    { auth_context: auth, query, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<Board>,
): Promise<void> {
    await requireStaff(scope, auth);
    response.json(await readBoard(scope, readBody(BoardQuestion, query)));
}
