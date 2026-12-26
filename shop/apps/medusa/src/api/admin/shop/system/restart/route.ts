import { randomUUID } from 'node:crypto';

import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import type { MedusaContainer } from '@medusajs/framework/types';
import { dayOf, timeOf } from '@minomarkt/shared/dates';
import { Channel } from '@minomarkt/shared/values/people';
import {
    SettingGroup,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import * as z from 'zod';

import { PICKUP_MODULE } from '../../../../../modules/pickup/index.ts';
import type { PickupService } from '../../../../../modules/pickup/service.ts';
import { openHoursOf } from '../../../../../modules/pickup/times.ts';
import {
    askConfirmation,
    useConfirmation,
} from '../../../../../modules/staff/access/confirm.ts';
import { actorOf } from '../../../../../modules/staff/access/log.ts';
import { requireStaff } from '../../../../../modules/staff/access/require-staff.ts';
import { readSettings } from '../../../../../modules/system/settings/read.ts';
import { readBody } from '../../../../../workflows/settings/input.ts';
import {
    readRestart,
    restart,
    type RestartProgress,
} from '../../../../../workflows/system/restart.ts';

const Body = z.strictObject({
    confirmation: z.string().min(1).max(200).optional(),
});

const LINES = [
    'De onderdelen van de winkel starten na elkaar opnieuw. Dat duurt een paar minuten.',
    'De site en dit scherm zijn elk even niet bereikbaar.',
];
const OPEN_NOW =
    'Let op: je bent nu open. Klanten kunnen even niet bestellen. Doe dit liever na sluitingstijd.';

async function isOpenNow(scope: MedusaContainer): Promise<boolean> {
    const now = new Date();
    const day = dayOf(now);
    const [hours, otherDays] = await Promise.all([
        readSettings(SettingGroup.Hours),
        scope
            .resolve<PickupService>(PICKUP_MODULE)
            .listPickupDays({ day }),
    ]);
    const open = openHoursOf(day, { hours, otherDays });
    const time = timeOf(now);
    return open !== null && open.opens <= time && time < open.closes;
}

export async function GET(
    { auth_context: auth, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<{ readonly restart: RestartProgress | null }>,
): Promise<void> {
    await requireStaff(scope, auth, StaffAction.SystemRestart);
    response
        .set('cache-control', 'no-store')
        .json({ restart: await readRestart() });
}

export async function POST(
    { auth_context: auth, body, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<{ readonly programs: readonly string[] }>,
): Promise<void> {
    const action = StaffAction.SystemRestart;
    const channel = Channel.Dashboard;
    const person = await requireStaff(scope, auth, action);
    const { confirmation } = readBody(Body, body);
    if (confirmation === undefined) {
        const lines = (await isOpenNow(scope)) ? [OPEN_NOW, ...LINES] : LINES;
        await askConfirmation(scope, person, action, {}, lines, {
            subject: null,
        });
        return;
    }
    await useConfirmation(scope, person, confirmation, { action, channel });
    const { result } = await restart(scope).run({
        input: { actor: actorOf(person), channel, key: randomUUID() },
    });
    response.json(result);
}
