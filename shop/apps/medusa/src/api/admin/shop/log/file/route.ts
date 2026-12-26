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
import { json2csv } from 'json-2-csv';

import { actorOf } from '../../../../../modules/staff/access/log.ts';
import { requireStaff } from '../../../../../modules/staff/access/require-staff.ts';
import {
    noteLogRead,
    readLog,
} from '../../../../../modules/staff/log-overview.ts';
import { logRow } from '../../../../../modules/staff/log-row.ts';
import { readLogQuestion } from '../read-filters.ts';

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
        .send(
            json2csv(lines.map(logRow), {
                delimiter: { field: ';' },
                excelBOM: true,
                preventCsvInjection: true,
            }),
        );
}
