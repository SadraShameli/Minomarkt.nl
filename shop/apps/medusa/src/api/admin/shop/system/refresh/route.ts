import { randomUUID } from 'node:crypto';

import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { Channel } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';
import * as z from 'zod';

import {
    askConfirmation,
    useConfirmation,
} from '../../../../../modules/staff/access/confirm.ts';
import { actorOf } from '../../../../../modules/staff/access/log.ts';
import { requireStaff } from '../../../../../modules/staff/access/require-staff.ts';
import { readBody } from '../../../../../workflows/settings/input.ts';
import {
    type Refreshed,
    refreshSite,
} from '../../../../../workflows/system/refresh-site.ts';

const Body = z.strictObject({
    confirmation: z.string().min(1).max(200).optional(),
});

const LINES = [
    'De site maakt elke pagina opnieuw bij het eerste bezoek. Dat bezoek duurt iets langer.',
    'Niemand wordt uitgelogd en winkelwagens blijven staan.',
];

export async function POST(
    { auth_context: auth, body, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<Refreshed>,
): Promise<void> {
    const action = StaffAction.SystemRefresh;
    const channel = Channel.Dashboard;
    const person = await requireStaff(scope, auth, action);
    const { confirmation } = readBody(Body, body);
    if (confirmation === undefined) {
        await askConfirmation(scope, person, action, {}, LINES, {
            subject: null,
        });
        return;
    }
    await useConfirmation(scope, person, confirmation, { action, channel });
    const { result } = await refreshSite(scope).run({
        input: { actor: actorOf(person), channel, key: randomUUID() },
    });
    response.json(result);
}
