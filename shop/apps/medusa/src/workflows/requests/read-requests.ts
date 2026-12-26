import type { InferTypeOf, MedusaContainer } from '@medusajs/framework/types';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { RequestForStaff } from '@minomarkt/shared/shapes/requests';
import type { NamedPerson } from '@minomarkt/shared/shapes/staff';
import {
    FormKind,
    RequestAction,
    RequestBox,
    type SignupState,
} from '@minomarkt/shared/values/requests';
import { subDays } from 'date-fns';
import { z } from 'zod';

import { throwProblem } from '../../lib/problem.ts';
import { PEOPLE_MODULE } from '../../modules/people/index.ts';
import type { PeopleService } from '../../modules/people/service.ts';
import { REQUESTS_MODULE } from '../../modules/requests/index.ts';
import type { FormRequestEvent } from '../../modules/requests/models/form-request-event.ts';
import type {
    BoxCount,
    RequestsService,
} from '../../modules/requests/service.ts';
import { STAFF_MODULE } from '../../modules/staff/index.ts';
import type { StaffService } from '../../modules/staff/service.ts';
import { RequestNote } from './request-notes.ts';
import {
    countsAsUnread,
    possibleActions,
    RequestView,
    VIEW_CONTENT,
} from './request-views.ts';
import { type RequestRow, showRequest } from './show-request.ts';

export const REQUESTS_PER_PAGE = 20;

const PERIODS = [7, 30, 90] as const;
const LONGEST_WORDS = 200;
const FEWEST_DIGITS = 4;
const PHONE_CHARACTERS = /^\+?[\d\s()./-]+$/;
const COUNTRY_OR_ZERO = /^(?:\+31|0031)0?|^0/;
const NO_ACCESS = 'geen toegang meer';

export const RequestQuestion = z.object({
    days: z.coerce
        .number()
        .pipe(z.literal(PERIODS))
        .nullable()
        .default(null),
    form: z.enum(FormKind).nullable().default(null),
    page: z.coerce.number().int().positive().default(1),
    view: z.enum(RequestView).default(RequestView.Inbox),
    words: z.string().trim().max(LONGEST_WORDS).default(''),
});

export type RequestQuestion = z.infer<typeof RequestQuestion>;

export interface FoundRequests {
    readonly numbers: Readonly<Record<RequestView, number>>;
    readonly requests: readonly RequestForStaff[];
    readonly total: number;
    readonly unread: number;
}

type EventRow = Pick<
    InferTypeOf<typeof FormRequestEvent>,
    'action' | 'id' | 'person' | 'time'
>;

type RowWithEvents = RequestRow & { readonly events: readonly EventRow[] };

interface Member extends NamedPerson {
    readonly hasAccess: boolean;
}

const HISTORY_TEXTS: Readonly<Record<RequestAction | RequestNote, string>> = {
    [RequestAction.Read]: 'Gelezen',
    [RequestAction.Unread]: 'Op ongelezen gezet',
    [RequestAction.Spam]: 'Naar Spam verplaatst',
    [RequestAction.Trash]: 'Naar de prullenbak verplaatst',
    [RequestAction.Restore]: 'Terug naar de inbox',
    [RequestAction.Delete]: 'Definitief verwijderd',
    [RequestAction.Assign]: 'Toegewezen',
    [RequestAction.Unassign]: 'Toewijzing gewist',
    [RequestAction.Close]: 'Afgehandeld',
    [RequestAction.Reopen]: 'Heropend',
    [RequestNote.Received]: 'Ingestuurd',
    [RequestNote.FoundReal]:
        'Opnieuw ingestuurd met een geldige controle: naar de inbox verplaatst',
    [RequestNote.ReceiptSkipped]:
        'De afzender kreeg geen bevestiging per e-mail: de limiet is bereikt',
    [RequestNote.ShopMailSkipped]:
        'De winkel kreeg geen e-mail: de limiet is bereikt',
};

const KnownAction = z.enum(RequestAction);
const KnownText = z.enum({ ...RequestAction, ...RequestNote });

function phoneDigitsOf(words: string): string | null {
    if (!PHONE_CHARACTERS.test(words)) {
        return null;
    }
    const digits = words
        .replace('(0)', '')
        .replaceAll(/[^\d+]/g, '')
        .replace(COUNTRY_OR_ZERO, '')
        .replaceAll(/\D/g, '');
    return digits.length >= FEWEST_DIGITS ? digits : null;
}

function numbersOf(counts: readonly BoxCount[]) {
    const add = (box: RequestBox, count: 'closed' | 'total' | 'unread') =>
        counts
            .filter((row) => row.box === box)
            .reduce((sum, row) => sum + row[count], 0);
    return {
        numbers: {
            [RequestView.Inbox]: add(RequestBox.Active, 'total'),
            [RequestView.Unread]: add(RequestBox.Active, 'unread'),
            [RequestView.Closed]: add(RequestBox.Active, 'closed'),
            [RequestView.Doubtful]: add(RequestBox.Doubtful, 'total'),
            [RequestView.Spam]: add(RequestBox.Spam, 'total'),
            [RequestView.Trash]: add(RequestBox.Trash, 'total'),
        },
        unread: counts
            .filter(({ box, form }) => countsAsUnread(form, box))
            .reduce(
                (sum, { box, total, unread }) =>
                    sum + (box === RequestBox.Doubtful ? total : unread),
                0,
            ),
    };
}

async function readMembers(
    scope: MedusaContainer,
    rows: readonly RowWithEvents[],
): Promise<ReadonlyMap<string, Member>> {
    const ids = rows
        .flatMap(({ assigned_to: assignedTo, events }) => [
            assignedTo,
            ...events.map(({ person }) => person),
        ])
        .filter((id) => id !== null);
    if (ids.length === 0) {
        return new Map();
    }
    const wanted = [...new Set(ids)];
    const members = await scope
        .resolve<StaffService>(STAFF_MODULE)
        .listStaffMembers({ id: wanted }, { take: wanted.length });
    return new Map(
        members.map(({ id, name, on, removed_at: removedAt }) => [
            id,
            { hasAccess: on && removedAt === null, id, name },
        ]),
    );
}

async function readSignups(
    scope: MedusaContainer,
    rows: readonly RowWithEvents[],
): Promise<ReadonlyMap<string | null, SignupState>> {
    const ids = rows
        .filter(({ form }) => form === FormKind.Newsletter)
        .map(({ id }) => id);
    if (ids.length === 0) {
        return new Map();
    }
    const signups = await scope
        .resolve<PeopleService>(PEOPLE_MODULE)
        .listNewsletterSignups({ request_id: ids }, { take: ids.length });
    return new Map(
        signups.map(({ request_id: requestId, state }) => [requestId, state]),
    );
}

function named(
    members: ReadonlyMap<string, Member>,
    id: string | null,
): NamedPerson | null {
    if (id === null) {
        return null;
    }
    const member = members.get(id);
    return { id, name: member?.name ?? NO_ACCESS };
}

function assigneeOf(
    members: ReadonlyMap<string, Member>,
    id: string | null,
): NamedPerson | null {
    const member = id === null ? undefined : members.get(id);
    return member && !member.hasAccess
        ? { id: member.id, name: `${member.name} (${NO_ACCESS})` }
        : named(members, id);
}

function historyOf(
    members: ReadonlyMap<string, Member>,
    events: readonly EventRow[],
): RequestForStaff['history'] {
    return events
        .toSorted((one, other) => one.time.getTime() - other.time.getTime())
        .map(({ action, person, time }) => {
            const known = KnownText.safeParse(action);
            return {
                action: KnownAction.safeParse(action).data ?? null,
                at: time.toISOString(),
                person: named(members, person),
                text: known.success ? HISTORY_TEXTS[known.data] : action,
            };
        });
}

async function showForStaff(
    scope: MedusaContainer,
    rows: readonly RowWithEvents[],
): Promise<RequestForStaff[]> {
    const [members, signups] = await Promise.all([
        readMembers(scope, rows),
        readSignups(scope, rows),
    ]);
    return rows.map((row) => ({
        ...showRequest(row),
        assignedTo: assigneeOf(members, row.assigned_to),
        closedAt: row.closed_at?.toISOString() ?? null,
        history: historyOf(members, row.events),
        possibleActions: possibleActions(row),
        read: row.read,
        revision: row.revision,
        signup: signups.get(row.id) ?? null,
    }));
}

export async function readRequests(
    scope: MedusaContainer,
    { days, form, page, view, words }: RequestQuestion,
): Promise<FoundRequests> {
    const requests = scope.resolve<RequestsService>(REQUESTS_MODULE);
    const [{ ids, total }, counts] = await Promise.all([
        requests.searchRequests(
            {
                ...VIEW_CONTENT[view],
                form,
                phoneDigits: phoneDigitsOf(words),
                since: days === null ? null : subDays(new Date(), days),
                words,
            },
            {
                skip: (page - 1) * REQUESTS_PER_PAGE,
                take: REQUESTS_PER_PAGE,
            },
        ),
        requests.countBoxes(),
    ]);
    const rows =
        ids.length === 0
            ? []
            : await requests.listFormRequests(
                  { id: [...ids] },
                  { relations: ['events'], take: ids.length },
              );
    const inOrder = ids.flatMap((id) => rows.filter((row) => row.id === id));
    return {
        ...numbersOf(counts),
        requests: await showForStaff(scope, inOrder),
        total,
    };
}

export async function readAssignees(
    scope: MedusaContainer,
): Promise<NamedPerson[]> {
    const members = await scope
        .resolve<StaffService>(STAFF_MODULE)
        .listStaffMembers(
            { on: true, removed_at: null },
            { order: { name: 'ASC' }, select: ['id', 'name'] },
        );
    return members.map(({ id, name }) => ({ id, name }));
}

export async function readRequest(
    scope: MedusaContainer,
    id: string,
): Promise<RequestForStaff> {
    const rows = await scope
        .resolve<RequestsService>(REQUESTS_MODULE)
        .listFormRequests({ id }, { relations: ['events'], take: 1 });
    const [request] = await showForStaff(scope, rows);
    return request ?? throwProblem(ProblemCode.NotFound, {});
}
