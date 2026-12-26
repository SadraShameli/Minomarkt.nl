import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { Id } from '@minomarkt/shared/shapes/basics';
import { Buyer } from '@minomarkt/shared/shapes/receipt';
import { Channel } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { actorOf } from '../../../../../../modules/staff/access/log.ts';
import { requireStaff } from '../../../../../../modules/staff/access/require-staff.ts';
import { makeInvoice } from '../../../../../../workflows/documents/make-invoice.ts';
import { readBody } from '../../../../../../workflows/settings/input.ts';

const Body = z.object({ buyer: Buyer });

export async function POST(
    { auth_context: auth, body, params, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<{ readonly id: string; readonly number: string }>,
): Promise<void> {
    const person = await requireStaff(scope, auth, StaffAction.ReceiptDownload);
    response.json(
        await makeInvoice(
            scope,
            { actor: actorOf(person), channel: Channel.Dashboard },
            readBody(Id, params.id),
            readBody(Body, body).buyer,
        ),
    );
}
