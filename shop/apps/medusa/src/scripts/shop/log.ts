import type { MedusaContainer } from '@medusajs/framework/types';
import { Channel } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { STAFF_MODULE } from '../../modules/staff/index.ts';
import {
    LogFilters,
    noteLogRead,
    readLog,
} from '../../modules/staff/log-overview.ts';
import { logRow } from '../../modules/staff/log-row.ts';
import type { StaffService } from '../../modules/staff/service.ts';
import {
    actorFrom,
    defineCommand,
    defineWork,
    WITHOUT_WORD,
} from '../shop-runner/define-command.ts';

const LINES_PER_PAGE = 50;
const MOST_LINES = 1000;

const LogInput = LogFilters.pick({ order: true, result: true }).extend({
    by: z.email().optional(),
    limit: z.coerce
        .number()
        .int()
        .min(1)
        .max(MOST_LINES)
        .default(LINES_PER_PAGE),
});

async function findStaffId(
    scope: MedusaContainer,
    email: string,
): Promise<string> {
    const members = await scope
        .resolve<StaffService>(STAFF_MODULE)
        .listStaffMembers(
            {},
            {
                order: { created_at: 'DESC' },
                select: ['email', 'id'],
                take: null,
            },
        );
    const wanted = email.toLowerCase();
    const found = members.find((one) => one.email.toLowerCase() === wanted);
    if (!found) {
        throw new Error('Er is geen medewerker met het adres achter "by=".');
    }
    return found.id;
}

export default defineCommand({
    summary: 'Logboek',
    works: {
        [WITHOUT_WORD]: defineWork({
            action: StaffAction.LogView,
            changes: false,
            input: LogInput,
            run: async (context, { by, limit, ...own }) => {
                const { page, scope } = context;
                const filters: LogFilters = {
                    ...own,
                    ...(by !== undefined && {
                        person: await findStaffId(scope, by),
                    }),
                };
                const { lines } = await readLog(scope, filters, {
                    page,
                    perPage: limit,
                });
                await noteLogRead(
                    scope,
                    { channel: Channel.System, person: actorFrom(context) },
                    filters,
                );
                return { rows: lines.map(logRow) };
            },
            summary:
                'Toont het logboek, nieuwste eerst: [result=] [by=<e-mailadres>] [order=] [limit=]',
        }),
    },
});
