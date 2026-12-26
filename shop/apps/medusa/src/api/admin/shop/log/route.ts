import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { Channel } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { actorOf } from '../../../../modules/staff/access/log.ts';
import { requireStaff } from '../../../../modules/staff/access/require-staff.ts';
import {
    type LogOverview,
    noteLogRead,
    readLog,
} from '../../../../modules/staff/log-overview.ts';
import { readLogQuestion } from './read-filters.ts';

const LINES_PER_PAGE = 50;

export async function GET(
    { auth_context: auth, query, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<LogOverview & { readonly perPage: number }>,
): Promise<void> {
    const person = await requireStaff(scope, auth, StaffAction.LogView);
    const { filters, page } = readLogQuestion(query);
    const overview = await readLog(scope, filters, {
        page,
        perPage: LINES_PER_PAGE,
    });
    const reader = { channel: Channel.Dashboard, person: actorOf(person) };
    await noteLogRead(scope, reader, filters);
    response.json({ ...overview, perPage: LINES_PER_PAGE });
}
