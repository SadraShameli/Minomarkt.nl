import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { Channel } from '@minomarkt/shared/values/people';

import { actorOf, logView } from '../../../../modules/staff/access/log.ts';
import { requireStaff } from '../../../../modules/staff/access/require-staff.ts';
import {
    type FoundRequests,
    readRequests,
    RequestQuestion,
} from '../../../../workflows/requests/read-requests.ts';
import { readBody } from '../../../../workflows/settings/input.ts';

const SCREEN = 'requests';

export async function GET(
    { auth_context: auth, query, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<FoundRequests>,
): Promise<void> {
    const person = await requireStaff(scope, auth);
    const found = await readRequests(scope, readBody(RequestQuestion, query));
    await logView(scope, {
        channel: Channel.Dashboard,
        person: actorOf(person),
        screen: SCREEN,
        subject: SCREEN,
    });
    response.json(found);
}
