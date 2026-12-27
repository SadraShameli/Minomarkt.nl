import { randomUUID } from 'node:crypto';

import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { updateUsersWorkflow } from '@medusajs/medusa/core-flows';
import { LONGEST_NAME } from '@minomarkt/shared/shapes/basics';
import { Channel } from '@minomarkt/shared/values/people';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import {
    actorOf,
    writeLog,
} from '../../../../modules/staff/access/log.ts';
import { requireStaff } from '../../../../modules/staff/access/require-staff.ts';
import { readBody } from '../../../../workflows/settings/input.ts';

const NamePart = z.string().trim().max(LONGEST_NAME).nullish();
const OwnName = z.strictObject({ first_name: NamePart, last_name: NamePart });

export async function POST(
    { auth_context: auth, body, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse,
): Promise<void> {
    const person = await requireStaff(scope, auth);
    const names = readBody(OwnName, body);
    const { result } = await updateUsersWorkflow(scope).run({
        input: { updates: [{ ...names, id: auth.actor_id }] },
    });
    await writeLog(scope, {
        action: StaffAction.StaffChange,
        channel: Channel.Dashboard,
        details: { fields: Object.keys(names), work: 'own_name' },
        key: randomUUID(),
        person: actorOf(person),
        result: ActionResult.Done,
        subject: person.id,
    });
    response.json({ user: result[0] });
}
