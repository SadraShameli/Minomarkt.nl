import type { MedusaContainer } from '@medusajs/framework/types';
import { Channel } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';
import { defineCommand } from 'citty';
import { z } from 'zod';

import { FORMAT_ARGS, ui } from '~/cli/ui';
import { Page, PAGE_ARGS, PERSON_ARGS, showPersonal } from '~/cli/work';
import { actorOf } from '~/modules/staff/access/log';
import { STAFF_MODULE } from '~/modules/staff/index';
import { LogFilters, noteLogRead, readLog } from '~/modules/staff/log-overview';
import { logRow } from '~/modules/staff/log-row';
import type { StaffService } from '~/modules/staff/service';

const LINES_PER_PAGE = '50';
const MOST_LINES = 1000;

const LogInput = z.object({
    by: z.email().optional(),
    limit: z.coerce.number().int().min(1).max(MOST_LINES),
    order: LogFilters.shape.order,
    page: Page,
    result: LogFilters.shape.result,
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
        throw new Error('Er is geen medewerker met het adres achter --by.');
    }
    return found.id;
}

export const command = defineCommand({
    args: {
        ...FORMAT_ARGS,
        ...PAGE_ARGS,
        ...PERSON_ARGS,
        by: {
            description: 'Only what this staff member did',
            type: 'string',
            valueHint: 'email',
        },
        limit: {
            default: LINES_PER_PAGE,
            description: `Lines per page, ${MOST_LINES} at most`,
            type: 'string',
        },
        order: { description: 'Only this order number', type: 'string' },
        result: { description: 'Only this result', type: 'string' },
    },
    meta: { description: 'Show the action log, newest first', name: 'log' },
    run: ({ args }) =>
        showPersonal(args, {
            action: StaffAction.LogView,
            input: LogInput,
            run: async ({ person, scope }, { by, limit, page, ...own }) => {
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
                    { channel: Channel.System, person: actorOf(person) },
                    filters,
                );
                ui.rows(lines.map(logRow), args.format);
            },
        }),
});
