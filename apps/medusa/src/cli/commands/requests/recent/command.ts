import { shortMomentText } from '@minomarkt/shared/format';
import { RequestForms } from '@minomarkt/shared/request-forms';
import type { RequestForStaff } from '@minomarkt/shared/shapes/requests';
import { Channel } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';
import { defineCommand } from 'citty';
import { z } from 'zod';

import { signupText } from '~/cli/commands/requests/signup-text';
import { FORMAT_ARGS, type Row, ui } from '~/cli/ui';
import { Page, PAGE_ARGS, PERSON_ARGS, showPersonal } from '~/cli/work';
import { actorOf, logView } from '~/modules/staff/access/log';
import { listOfDays } from '~/telegram/screens/request';
import {
    readRequests,
    RequestQuestion,
} from '~/workflows/requests/read-requests';

const SCREEN = 'requests';

const RecentInput = z.object({
    days: z
        .string()
        .regex(/^\d{1,4}$/)
        .default(''),
    page: Page,
});

function rowOf(request: RequestForStaff): Row {
    const { assignedTo, closedAt, email, form, id, name, phone, read, sentAt } =
        request;
    return {
        id,
        formulier: RequestForms[form].title,
        ingestuurd: shortMomentText(sentAt),
        naam: name || null,
        'e-mailadres': email,
        telefoon: phone,
        gelezen: read,
        afgehandeld: closedAt !== null,
        'toegewezen aan': assignedTo?.name ?? null,
        nieuwsbrief: signupText(request),
    };
}

export const command = defineCommand({
    args: {
        ...FORMAT_ARGS,
        ...PAGE_ARGS,
        ...PERSON_ARGS,
        days: { description: '7, 30 or 90 days, 0 is all', type: 'string' },
    },
    meta: {
        description: 'Show the inbox of the forms, 20 per page',
        name: 'recent',
    },
    run: ({ args }) =>
        showPersonal(args, {
            action: StaffAction.PersonView,
            input: RecentInput,
            run: async ({ person, scope }, { days, page }) => {
                const { requests } = await readRequests(
                    scope,
                    RequestQuestion.parse({ ...listOfDays(days), page }),
                );
                await logView(scope, {
                    channel: Channel.System,
                    person: actorOf(person),
                    screen: SCREEN,
                    subject: SCREEN,
                });
                ui.rows(requests.map(rowOf), args.format);
            },
        }),
});
