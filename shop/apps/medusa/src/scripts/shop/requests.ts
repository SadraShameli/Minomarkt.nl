import { shortMomentText } from '@minomarkt/emails/chat/texts';
import { Id } from '@minomarkt/shared/shapes/basics';
import {
    type RequestForStaff,
    RequestForms,
} from '@minomarkt/shared/shapes/requests';
import { Channel } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { logView } from '../../modules/staff/access/log.ts';
import {
    BOX_VIEWS,
    listOfDays,
    VIEW_NAMES,
} from '../../telegram/screens/request.ts';
import {
    readRequest,
    readRequests,
    RequestQuestion,
} from '../../workflows/requests/read-requests.ts';
import { SIGNUP_LABELS } from '../../workflows/requests/request-views.ts';
import {
    actorFrom,
    type CommandContext,
    defineCommand,
    defineWork,
    type Row,
} from '../shop-runner/define-command.ts';

const LIST_SCREEN = 'requests';
const ONE_SCREEN = 'request';

const RecentInput = z.strictObject({
    days: z
        .string()
        .regex(/^\d{1,4}$/)
        .default(''),
});

const ShowInput = z.strictObject({ id: Id });

function signupText({ signup }: RequestForStaff): string | null {
    return signup === null ? null : SIGNUP_LABELS[signup];
}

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

function noteView(
    context: CommandContext,
    screen: string,
    subject: string,
): Promise<void> {
    return logView(context.scope, {
        channel: Channel.System,
        person: actorFrom(context),
        screen,
        subject,
    });
}

export default defineCommand({
    summary: 'Aanvragen',
    works: {
        recent: defineWork({
            action: StaffAction.PersonView,
            changes: false,
            input: RecentInput,
            run: async (context, { days }) => {
                const { requests } = await readRequests(
                    context.scope,
                    RequestQuestion.parse({
                        ...listOfDays(days),
                        page: context.page,
                    }),
                );
                await noteView(context, LIST_SCREEN, LIST_SCREEN);
                return { rows: requests.map(rowOf) };
            },
            summary:
                'Toont de inbox van de formulieren, 20 per pagina: [days=7, 30 of 90, 0 is alles]',
        }),
        show: defineWork({
            action: StaffAction.PersonView,
            changes: false,
            input: ShowInput,
            run: async (context, { id }) => {
                const request = await readRequest(context.scope, id);
                await noteView(context, ONE_SCREEN, request.id);
                return { lines: linesOf(request) };
            },
            summary: 'Toont één inzending met alle antwoorden: id=',
        }),
    },
});
