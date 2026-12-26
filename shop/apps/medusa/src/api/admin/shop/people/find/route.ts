import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { Channel } from '@minomarkt/shared/values/people';
import { z } from 'zod';

import {
    actorOf,
    logView,
} from '../../../../../modules/staff/access/log.ts';
import { requireStaff } from '../../../../../modules/staff/access/require-staff.ts';
import {
    type FoundPeople,
    OpenPerson,
    openPerson,
    type PersonPage,
    SearchPeople,
    searchPeople,
} from '../../../../../workflows/customers/read/people-question.ts';
import { readBody } from '../../../../../workflows/settings/input.ts';

const SCREEN = 'people-find';

const AsksForPerson = z.object({ person: z.unknown().refine(Boolean) });

export async function POST(
    { auth_context: auth, body, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<FoundPeople | PersonPage>,
): Promise<void> {
    const staff = await requireStaff(scope, auth);
    response.set('cache-control', 'no-store');
    if (!AsksForPerson.safeParse(body).success) {
        response.json(await searchPeople(scope, readBody(SearchPeople, body)));
        return;
    }
    const page = await openPerson(scope, readBody(OpenPerson, body));
    const { customerId, guestKey } = page.person;
    await logView(scope, {
        channel: Channel.Dashboard,
        person: actorOf(staff),
        screen: SCREEN,
        subject: customerId ?? guestKey ?? SCREEN,
    });
    response.json(page);
}
