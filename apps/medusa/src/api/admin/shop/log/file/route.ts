import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { dayOf } from '@minomarkt/shared/dates';
import { Channel } from '@minomarkt/shared/values/people';
import {
    ReportFileType,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';

import { readLogQuestion } from '~/api/admin/shop/log/read-filters';
import { BYTE_ORDER_MARK, csvOf } from '~/lib/csv';
import { actorOf } from '~/modules/staff/access/log';
import { requireStaff } from '~/modules/staff/access/require-staff';
import { noteLogRead, readLog } from '~/modules/staff/log-overview';
import { logRow } from '~/modules/staff/log-row';

const MOST_LINES = 50_000;

export async function GET(
    { auth_context: auth, query, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse,
): Promise<void> {
    const person = await requireStaff(scope, auth, StaffAction.LogView);
    const { filters } = readLogQuestion(query);
    const { lines } = await readLog(scope, filters, {
        page: 1,
        perPage: MOST_LINES,
    });
    const reader = { channel: Channel.Dashboard, person: actorOf(person) };
    await noteLogRead(scope, reader, filters, ReportFileType.Csv);
    response
        .set({
            'cache-control': 'no-store',
            'content-disposition': `attachment; filename="logboek-${dayOf(new Date())}.csv"`,
            'content-type': 'text/csv; charset=utf-8',
        })
        .send(`${BYTE_ORDER_MARK}${csvOf(lines.map(logRow), ';')}`);
}
