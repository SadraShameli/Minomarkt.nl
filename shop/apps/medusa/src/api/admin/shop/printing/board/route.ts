import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';

import { requireStaff } from '../../../../../modules/staff/access/require-staff.ts';
import { catchUpPrinting } from '../../../../../workflows/printing/print-receipt.ts';
import type { PrintBoard } from '../../../../../workflows/printing/read/board-shape.ts';
import { readPrinting } from '../../../../../workflows/printing/read/printing.ts';

export async function GET(
    { auth_context: auth, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<PrintBoard>,
): Promise<void> {
    await requireStaff(scope, auth);
    await catchUpPrinting(scope);
    response.setHeader('Cache-Control', 'no-store, private');
    response.json(await readPrinting(scope));
}
