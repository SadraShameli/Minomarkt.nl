import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { dayOf, timeOf } from '@minomarkt/shared/dates';
import { Channel } from '@minomarkt/shared/values/people';
import {
    ReportFileType,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import { json2csv } from 'json-2-csv';

import { actorOf } from '../../../../../modules/staff/access/log.ts';
import {
    ACTION_NAMES,
    RESULT_NAMES,
} from '../../../../../modules/staff/access/log-texts.ts';
import { requireStaff } from '../../../../../modules/staff/access/require-staff.ts';
import {
    type LogLine,
    noteLogRead,
    readLog,
} from '../../../../../modules/staff/log-overview.ts';
import { readLogQuestion } from '../read-filters.ts';

const MOST_LINES = 50_000;

function rowOf({
    action,
    channel,
    details,
    order,
    person,
    result,
    subject,
    time,
}: LogLine) {
    const moment = new Date(time);
    return {
        Dag: dayOf(moment),
        Tijd: timeOf(moment),
        Persoon: person?.name ?? '',
        Kanaal: channel,
        Actie: Object.hasOwn(ACTION_NAMES, action)
            ? ACTION_NAMES[action as keyof typeof ACTION_NAMES]
            : action,
        Uitkomst: RESULT_NAMES[result],
        Bestelling: order?.number ?? '',
        Onderwerp: subject ?? '',
        Details: JSON.stringify(details),
    };
}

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
            json2csv(lines.map(rowOf), {
                delimiter: { field: ';' },
                excelBOM: true,
                preventCsvInjection: true,
            }),
        );
}
