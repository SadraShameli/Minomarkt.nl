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
import { AskedPerson } from '../../../../../workflows/customers/privacy-question.ts';
import {
    type DataPreview,
    previewPersonData,
} from '../../../../../workflows/customers/read/data-preview.ts';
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
const SEARCHED = 'customers';

const AsksForData = z.object({ contact: z.unknown().refine(Boolean) });

const AsksForPerson = z.object({ person: z.unknown().refine(Boolean) });

export async function POST(
    { auth_context: auth, body, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<DataPreview | FoundPeople | PersonPage>,
): Promise<void> {
    const staff = await requireStaff(scope, auth);
    response.set('cache-control', 'no-store');
    if (AsksForData.safeParse(body).success) {
        const preview = await previewPersonData(
            scope,
            readBody(AskedPerson, body),
        );
        const [order] = preview.orders;
        if (order || preview.parts.length > 0) {
            await logView(scope, {
                channel: Channel.Dashboard,
                person: actorOf(staff),
                screen: SCREEN,
                subject: order?.id ?? SCREEN,
            });
        }
        response.json(preview);
        return;
    }
    if (!AsksForPerson.safeParse(body).success) {
        const question = readBody(SearchPeople, body);
        await logView(scope, {
            channel: Channel.Dashboard,
            person: actorOf(staff),
            screen: SCREEN,
            subject: SEARCHED,
        });
        response.json(await searchPeople(scope, question));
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
