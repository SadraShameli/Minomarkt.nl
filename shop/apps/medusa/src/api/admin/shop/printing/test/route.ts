import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';

import { requireStaff } from '../../../../../modules/staff/access/require-staff.ts';
import {
    FileQuestion,
    renderTest,
} from '../../../../../workflows/documents/render-document.ts';
import { readBody } from '../../../../../workflows/settings/input.ts';
import { sendFile } from '../../../../send-file.ts';

export async function GET(
    { auth_context: auth, query, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse,
): Promise<void> {
    await requireStaff(scope, auth);
    sendFile(response, await renderTest(readBody(FileQuestion, query)));
}
