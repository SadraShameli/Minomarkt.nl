import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { Id } from '@minomarkt/shared/shapes/basics';
import { Channel } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { sendFile } from '~/api/send-file';
import { actorOf } from '~/modules/staff/access/log';
import { requireStaff } from '~/modules/staff/access/require-staff';
import {
    downloadReceipt,
    ReceiptQuestion,
} from '~/workflows/documents/render-document';
import { readBody } from '~/workflows/settings/input';

export async function GET(
    { auth_context: auth, params, query, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse,
): Promise<void> {
    const person = await requireStaff(scope, auth, StaffAction.ReceiptDownload);
    sendFile(
        response,
        await downloadReceipt(
            scope,
            { actor: actorOf(person), channel: Channel.Dashboard },
            readBody(Id, params.id),
            readBody(ReceiptQuestion, query),
        ),
    );
}
