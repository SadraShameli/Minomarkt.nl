import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';

import { requireStaff } from '~/modules/staff/access/require-staff';
import {
    FileQuestion,
    renderTest,
} from '~/workflows/documents/render-document';
import { readBody } from '~/workflows/settings/input';
import { sendFile } from '~/api/send-file';

export async function GET(
    { auth_context: auth, query, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse,
): Promise<void> {
    await requireStaff(scope, auth);
    sendFile(response, await renderTest(readBody(FileQuestion, query)));
}
