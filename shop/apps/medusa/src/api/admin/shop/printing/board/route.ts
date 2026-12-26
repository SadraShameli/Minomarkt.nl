import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { Id } from '@minomarkt/shared/shapes/basics';
import { z } from 'zod';

import { requireStaff } from '../../../../../modules/staff/access/require-staff.ts';
import { catchUpPrinting } from '../../../../../workflows/printing/print-receipt.ts';
import type { PrintBoard } from '../../../../../workflows/printing/read/board-shape.ts';
import { readPrinting } from '../../../../../workflows/printing/read/printing.ts';
import { readBody } from '../../../../../workflows/settings/input.ts';

const Question = z.object({ order: Id.optional() });

export async function GET(
    { auth_context: auth, query, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<PrintBoard>,
): Promise<void> {
    await requireStaff(scope, auth);
    const { order } = readBody(Question, query);
    await catchUpPrinting(scope);
    response.setHeader('Cache-Control', 'no-store, private');
    response.json(await readPrinting(scope, order));
}
