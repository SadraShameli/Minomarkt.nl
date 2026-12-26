import { randomUUID } from 'node:crypto';

import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { dayOf, timeOf } from '@minomarkt/shared/dates';
import {
    SettingGroup,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';

import { openHoursOf } from '../../../../../modules/pickup/times.ts';
import { requireStaff } from '../../../../../modules/staff/access/require-staff.ts';
import { readSettings } from '../../../../../modules/system/settings/read.ts';
import {
    readRestart,
    restart,
    type RestartProgress,
} from '../../../../../workflows/system/restart.ts';
import { isConfirmed } from '../is-confirmed.ts';

const LINE =
    'De programma’s van de winkel starten één voor één opnieuw. Dat duurt een paar minuten.';
const OPEN_LINE =
    'De winkel is nu open. Klanten kunnen even een foutmelding zien.';

async function isOpenNow(): Promise<boolean> {
    const now = new Date();
    const hours = await readSettings(SettingGroup.Hours);
    const open = openHoursOf(dayOf(now), { hours, otherDays: [] });
    const time = timeOf(now);
    return open !== null && time >= open.opens && time < open.closes;
}

export async function GET(
    { auth_context: auth, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<RestartProgress>,
): Promise<void> {
    await requireStaff(scope, auth, StaffAction.SystemRestart);
    response.set('cache-control', 'no-store').json(await readRestart());
}

export async function POST(
    { auth_context: auth, body, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<RestartProgress>,
): Promise<void> {
    const action = StaffAction.SystemRestart;
    const person = await requireStaff(scope, auth, action);
    const lines = (await isOpenNow()) ? [LINE, OPEN_LINE] : [LINE];
    if (!(await isConfirmed({ action, body, lines, person, scope }))) {
        return;
    }
    await restart(scope).run({ input: { key: randomUUID(), person } });
    response.json(await readRestart());
}
