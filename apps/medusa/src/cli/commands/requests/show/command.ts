import { shortMomentText } from '@minomarkt/shared/format';
import { RequestForms } from '@minomarkt/shared/request-forms';
import { Id } from '@minomarkt/shared/shapes/basics';
import type { RequestForStaff } from '@minomarkt/shared/shapes/requests';
import { Channel } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';
import { defineCommand } from 'citty';
import { z } from 'zod';

import { signupText } from '~/cli/commands/requests/signup-text';
import { FORMAT_ARGS, ui } from '~/cli/ui';
import { PERSON_ARGS, showPersonal } from '~/cli/work';
import { actorOf, logView } from '~/modules/staff/access/log';
import { BOX_VIEWS, VIEW_NAMES } from '~/telegram/screens/request';
import { readRequest } from '~/workflows/requests/read-requests';

const SCREEN = 'request';

function linesOf(request: RequestForStaff): string[] {
    const signup = signupText(request);
    return [
        RequestForms[request.form].title,
        `Ingestuurd: ${shortMomentText(request.sentAt)}`,
        `Map: ${VIEW_NAMES[BOX_VIEWS[request.box]]}`,
        `Gelezen: ${request.read ? 'ja' : 'nee'}`,
        request.closedAt === null
            ? 'Nog af te handelen'
            : `Afgehandeld: ${shortMomentText(request.closedAt)}`,
        `Toegewezen aan: ${request.assignedTo?.name ?? 'niemand'}`,
        ...(request.page === '' ? [] : [`Pagina: ${request.page}`]),
        ...(signup === null ? [] : [`Nieuwsbrief: ${signup}`]),
        '',
        ...request.answers.map(({ label, value }) => `${label}: ${value}`),
        '',
        'Geschiedenis',
        ...request.history.map(
            ({ at, person, text }) =>
                `${shortMomentText(at)}: ${text}${person ? ` door ${person.name}` : ''}`,
        ),
    ];
}

export const command = defineCommand({
    args: {
        ...FORMAT_ARGS,
        ...PERSON_ARGS,
        id: {
            description: 'Id of the request',
            required: true,
            type: 'string',
        },
    },
    meta: { description: 'Show one request with its answers', name: 'show' },
    run: ({ args }) =>
        showPersonal(args, {
            action: StaffAction.PersonView,
            input: z.object({ id: Id }),
            run: async ({ person, scope }, { id }) => {
                const request = await readRequest(scope, id);
                await logView(scope, {
                    channel: Channel.System,
                    person: actorOf(person),
                    screen: SCREEN,
                    subject: request.id,
                });
                ui.lines(linesOf(request), args.format);
            },
        }),
});
