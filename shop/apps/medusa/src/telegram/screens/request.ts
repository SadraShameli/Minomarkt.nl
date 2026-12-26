import type { MedusaContainer } from '@medusajs/framework/types';
import {
    ActionCode,
    ButtonKind,
    ScreenCode,
    writeButton,
} from '@minomarkt/emails/chat/buttons';
import { bold } from '@minomarkt/emails/chat/markup';
import { answerLines } from '@minomarkt/emails/chat/request';
import {
    ButtonText,
    shortMomentText,
    Sign,
} from '@minomarkt/emails/chat/texts';
import { DashboardPage, inDashboard } from '@minomarkt/emails/lib/addresses';
import { ProblemCode } from '@minomarkt/shared/problems';
import {
    type RequestForStaff,
    RequestForms,
} from '@minomarkt/shared/shapes/requests';
import type { NamedPerson } from '@minomarkt/shared/shapes/staff';
import { Channel, Role } from '@minomarkt/shared/values/people';
import {
    FormKind,
    RequestAction,
    RequestBox,
} from '@minomarkt/shared/values/requests';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { readProblem, throwProblem } from '../../lib/problem.ts';
import { TELEGRAM_MODULE } from '../../modules/telegram/index.ts';
import type { TelegramService } from '../../modules/telegram/service.ts';
import { readShopDetails } from '../../workflows/messages/shop-details.ts';
import {
    askToHandle,
    handleConfirmed,
} from '../../workflows/requests/handle-request.ts';
import {
    readAssignees,
    readRequest,
    readRequests,
    RequestQuestion,
    REQUESTS_PER_PAGE,
} from '../../workflows/requests/read-requests.ts';
import {
    ACTION_LABELS,
    RequestView,
} from '../../workflows/requests/request-views.ts';
import { openPersonal } from '../access.ts';
import { HOME_BUTTON, textScreen } from '../answer.ts';
import { resultScreen, showQuestion } from '../confirm.ts';
import type { ShopContext } from '../context.ts';
import { toScreen } from '../order-list.ts';
import type { Pressed, TelegramPart } from '../part.ts';
import {
    PAGE_SIZE,
    type PageOf,
    pageOf,
    type Screen,
    type ScreenButton,
} from '../screen.ts';
import { readArgument, saveArgument } from '../session-store.ts';

const BETWEEN = ' · ';
const PIECE = '.';
const LONGEST_PREVIEW = 40;
const LIST_SUBJECT = 'requests';
const DAYS = [7, 30, 90, null] as const;

type Days = (typeof DAYS)[number];

export interface RequestList {
    readonly days: Days;
    readonly view: RequestView;
}

export const FIRST_LIST: RequestList = { days: 7, view: RequestView.Inbox };

export const VIEW_NAMES = {
    [RequestView.Inbox]: 'Inbox',
    [RequestView.Doubtful]: 'Te controleren',
    [RequestView.Spam]: 'Spam',
    [RequestView.Trash]: 'Prullenbak',
    [RequestView.Unread]: 'Ongelezen',
    [RequestView.Closed]: 'Afgehandeld',
} as const satisfies Readonly<Record<RequestView, string>>;

const FOLDERS = [
    [RequestView.Inbox, RequestView.Doubtful, RequestView.Unread],
    [RequestView.Closed, RequestView.Spam, RequestView.Trash],
] as const;

export const BOX_VIEWS = {
    [RequestBox.Active]: RequestView.Inbox,
    [RequestBox.Doubtful]: RequestView.Doubtful,
    [RequestBox.Spam]: RequestView.Spam,
    [RequestBox.Trash]: RequestView.Trash,
} as const satisfies Readonly<Record<RequestBox, RequestView>>;

const WORK_ACTIONS: ReadonlySet<RequestAction> = new Set([
    RequestAction.Assign,
    RequestAction.Close,
    RequestAction.Reopen,
    RequestAction.Unassign,
]);

const Change = z.object({
    action: z.enum(RequestAction),
    assignTo: z.string().nullable(),
    id: z.string().min(1),
    revision: z.coerce.number().int().positive(),
});

type Change = z.infer<typeof Change>;

function listSubject({ days, view }: RequestList): string {
    return [view, days ?? 0].join(PIECE);
}

function readList(pieces: readonly string[]): RequestList | null {
    const [view, days] = pieces;
    const question = RequestQuestion.safeParse({
        days: days === '0' ? null : days,
        view,
    });
    return view !== undefined && days !== undefined && question.success
        ? { days: question.data.days, view: question.data.view }
        : null;
}

export function listOfDays(typed: string): RequestList {
    if (!/^\d{1,4}$/.test(typed)) {
        return FIRST_LIST;
    }
    const wanted = Number(typed);
    const days =
        wanted === 0
            ? null
            : (DAYS.find((most) => most !== null && most >= wanted) ?? null);
    return { ...FIRST_LIST, days };
}

function daysText(days: Days): string {
    return days === null ? 'Alle datums' : `${days} dagen`;
}

function shorten(text: string): string {
    const signs = [...text.replaceAll(/\s+/g, ' ')];
    return signs.length > LONGEST_PREVIEW
        ? `${signs.slice(0, LONGEST_PREVIEW - 1).join('')}…`
        : signs.join('');
}

async function readChosenForms(
    scope: MedusaContainer,
): Promise<readonly FormKind[]> {
    const chats = await scope
        .resolve<TelegramService>(TELEGRAM_MODULE)
        .listTelegramChats({ on: true }, { select: ['id', 'forms'], take: null });
    const chosen = new Set(chats.flatMap(({ forms }) => forms));
    return Object.values(FormKind).filter((form) => chosen.has(form));
}

async function readChosenRequest(
    scope: MedusaContainer,
    id: string,
): Promise<RequestForStaff> {
    const [forms, request] = await Promise.all([
        readChosenForms(scope),
        readRequest(scope, id),
    ]);
    return forms.includes(request.form)
        ? request
        : throwProblem(ProblemCode.NotFound, {});
}

type FoundPage = PageOf<RequestForStaff> & { readonly count: number };

async function readFormsPage(
    scope: MedusaContainer,
    forms: readonly FormKind[],
    { days, view }: RequestList,
    wanted: number,
): Promise<FoundPage> {
    const read = (form: FormKind, page: number) =>
        readRequests(scope, { days, form, page, view, words: '' });
    const starts = await Promise.all(
        forms.map(async (form) => ({ form, ...(await read(form, 1)) })),
    );
    const count = starts.reduce((sum, { total }) => sum + total, 0);
    const total = Math.max(1, Math.ceil(count / PAGE_SIZE));
    const page = Math.min(Math.max(1, wanted), total);
    const until = page * PAGE_SIZE;
    const found = await Promise.all(
        starts.map(async ({ form, requests, total: ofForm }) => {
            const pages = Math.ceil(
                Math.min(until, ofForm) / REQUESTS_PER_PAGE,
            );
            const more = await Promise.all(
                Array.from({ length: Math.max(0, pages - 1) }, (_, place) =>
                    read(form, place + 2),
                ),
            );
            return [...requests, ...more.flatMap((next) => next.requests)];
        }),
    );
    return {
        count,
        items: found
            .flat()
            .toSorted((one, other) => other.sentAt.localeCompare(one.sentAt))
            .slice(until - PAGE_SIZE, until),
        page,
        total,
    };
}

function statusTexts(
    { assignedTo, closedAt, read }: RequestForStaff,
    members: readonly NamedPerson[],
): string[] {
    const assignee = members.find(({ id }) => id === assignedTo?.id);
    const isFormer = assignedTo !== null && assignee === undefined;
    return [
        read ? 'Gelezen' : 'Ongelezen',
        closedAt === null ? 'Nog af te handelen' : 'Afgehandeld',
        isFormer
            ? 'Toegewezen aan een voormalig medewerker'
            : assignee
              ? `Toegewezen aan ${assignee.name}`
              : 'Niet toegewezen',
    ];
}

function requestLine(
    request: RequestForStaff,
    number: number,
    members: readonly NamedPerson[],
): string {
    const [first] = request.answers;
    return `${Sign.Form} ${[
        `${number}. ${RequestForms[request.form].title}`,
        shortMomentText(request.sentAt),
        ...statusTexts(request, members),
        ...(first ? [shorten(first.value)] : []),
    ].join(BETWEEN)}`;
}

function choice(text: string, list: RequestList, chosen: RequestList) {
    const subject = listSubject(list);
    return subject === listSubject(chosen)
        ? ({ isOff: true, text } as const)
        : toScreen(ScreenCode.Requests, text, subject);
}

export function requestsScreen(
    { count, items, page, total }: FoundPage,
    list: RequestList,
    {
        forms,
        members,
    }: {
        readonly forms: readonly FormKind[];
        readonly members: readonly NamedPerson[];
    },
): Screen {
    const { days, view } = list;
    const subject = listSubject(list);
    const numberOf = (place: number) => (page - 1) * PAGE_SIZE + place + 1;
    const empty =
        forms.length === 0
            ? 'Kies eerst formulieren in het dashboard onder ‘Instellingen’, tab Telegram.'
            : 'Er zijn geen inzendingen voor dit overzicht. Kies onderaan een andere periode of map.';
    return {
        back: [
            toScreen(
                ScreenCode.Requests,
                `${Sign.Refresh} ${ButtonText.Refresh}`,
                subject,
                page,
            ),
            HOME_BUTTON,
        ],
        isPrivate: true,
        isProtected: true,
        items: items.map(({ form, id }, place) =>
            toScreen(
                ScreenCode.Request,
                `${Sign.Form} ${numberOf(place)}. ${RequestForms[form].title}`,
                [id, subject].join(PIECE),
                page,
            ),
        ),
        pages: { code: ScreenCode.Requests, page, subject, total },
        rows: [
            DAYS.map((one) =>
                choice(daysText(one), { days: one, view }, list),
            ),
            ...FOLDERS.map((views) =>
                views.map((one) =>
                    choice(VIEW_NAMES[one], { days, view: one }, list),
                ),
            ),
        ],
        sections: [
            {
                lines:
                    items.length === 0
                        ? [`${Sign.Empty} ${empty}`]
                        : items.map((request, place) =>
                              requestLine(request, numberOf(place), members),
                          ),
            },
            ...(items.length === 0
                ? []
                : [
                      {
                          lines: [
                              'Tik op een inzending om de antwoorden te lezen. Kies onderaan een map of periode om de lijst te filteren.',
                          ],
                      },
                  ]),
        ],
        sign: Sign.Form,
        title: [
            'Formulieren',
            VIEW_NAMES[view],
            days === null ? 'Alle datums' : `laatste ${days} dagen`,
            count === 1 ? '1 inzending' : `${count} inzendingen`,
        ].join(BETWEEN),
    };
}

function changeButton(
    action: RequestAction,
    { id, revision }: RequestForStaff,
): ScreenButton {
    return action === RequestAction.Assign
        ? toScreen(ScreenCode.RequestPeople, ACTION_LABELS[action], id)
        : {
              data: writeButton({
                  code: ActionCode.RequestHandle,
                  kind: ButtonKind.Action,
                  subject: [id, action, revision].join(PIECE),
              }),
              text: ACTION_LABELS[action],
          };
}

function changeRows(request: RequestForStaff): ScreenButton[][] {
    const { possibleActions } = request;
    const isWork = (action: RequestAction) => WORK_ACTIONS.has(action);
    return [
        possibleActions.filter((action) => !isWork(action)),
        possibleActions.filter(isWork),
    ].map((actions) =>
        actions.map((action) => changeButton(action, request)),
    );
}

export function requestScreen(
    request: RequestForStaff,
    {
        dashboardLink,
        list,
        members,
        page,
        role,
    }: {
        readonly dashboardLink: string;
        readonly list: RequestList | null;
        readonly members: readonly NamedPerson[];
        readonly page: number;
        readonly role: Role;
    },
): Screen {
    const { answers, box, form, id, phone, sentAt } = request;
    const canChange = role === Role.Owner;
    const back = list ?? { days: null, view: BOX_VIEWS[box] };
    return {
        back: [
            toScreen(
                ScreenCode.Requests,
                '‹ Formulieren',
                listSubject(back),
                list === null ? 1 : page,
            ),
            toScreen(
                ScreenCode.Request,
                `${Sign.Refresh} ${ButtonText.Refresh}`,
                [id, listSubject(back)].join(PIECE),
                page,
            ),
            HOME_BUTTON,
        ],
        isPrivate: true,
        isProtected: true,
        rows: [
            [
                {
                    text: `${Sign.Link} ${ButtonText.OpenDashboard}`,
                    url: dashboardLink,
                },
            ],
            ...(canChange ? changeRows(request) : []),
        ],
        sections: [
            {
                lines: [
                    ...(phone === null
                        ? []
                        : [[`${Sign.Phone} `, bold(phone)] as const]),
                    `Ingediend op ${shortMomentText(sentAt)}`,
                ],
            },
            {
                lines: answers
                    .filter(({ value }) => value !== phone)
                    .flatMap(answerLines),
            },
            {
                lines: [
                    [
                        VIEW_NAMES[BOX_VIEWS[box]],
                        ...statusTexts(request, members),
                    ].join(BETWEEN),
                ],
            },
            ...(canChange
                ? [
                      {
                          lines: [
                              'Kies hieronder wat je met deze inzending wilt doen. Je krijgt eerst een bevestigingsvraag.',
                          ],
                      },
                  ]
                : []),
        ],
        sign: Sign.Form,
        title: RequestForms[form].title,
    };
}

function requestNotFound(): Screen {
    return {
        back: [
            toScreen(ScreenCode.Requests, '‹ Formulieren'),
            HOME_BUTTON,
        ],
        isPrivate: true,
        isProtected: false,
        sections: [
            {
                lines: [
                    `${Sign.Search} Deze inzending is niet beschikbaar. Ga terug naar Formulieren voor de actuele lijst.`,
                ],
            },
        ],
        sign: Sign.Form,
        title: 'Inzending niet gevonden',
    };
}

async function orNotFound(work: () => Promise<Screen>): Promise<Screen> {
    try {
        return await work();
    } catch (error) {
        if (readProblem(error)?.code !== ProblemCode.NotFound) {
            throw error;
        }
        return requestNotFound();
    }
}

export async function showRequests(
    { shop }: ShopContext,
    list: RequestList,
    page: number,
): Promise<Screen> {
    await openPersonal(shop, ScreenCode.Requests, LIST_SUBJECT);
    const [forms, members] = await Promise.all([
        readChosenForms(shop.scope),
        readAssignees(shop.scope),
    ]);
    const found = await readFormsPage(shop.scope, forms, list, page);
    return requestsScreen(found, list, { forms, members });
}

function showRequest(
    { shop }: ShopContext,
    { page, subject }: Pressed,
): Promise<Screen> {
    const [id = '', ...pieces] = subject.split(PIECE);
    return orNotFound(async () => {
        const request = await readChosenRequest(shop.scope, id);
        await openPersonal(shop, ScreenCode.Request, id);
        const [details, members] = await Promise.all([
            readShopDetails(),
            readAssignees(shop.scope),
        ]);
        return requestScreen(request, {
            dashboardLink: inDashboard(DashboardPage.Requests, details, id),
            list: readList(pieces),
            members,
            page,
            role: shop.person.role,
        });
    });
}

function showPeople(
    { shop: { scope } }: ShopContext,
    { page: wanted, subject: id }: Pressed,
): Promise<Screen> {
    return orNotFound(async () => {
        const { assignedTo, possibleActions, revision } =
            await readChosenRequest(scope, id);
        const people = possibleActions.includes(RequestAction.Assign)
            ? (await readAssignees(scope)).filter(
                  (person) => person.id !== assignedTo?.id,
              )
            : [];
        const { items, page, total } = pageOf(people, wanted);
        const buttons = await Promise.all(
            items.map(async ({ id: assignTo, name }) => ({
                data: writeButton({
                    code: ActionCode.RequestHandle,
                    kind: ButtonKind.Action,
                    subject: await saveArgument(
                        scope,
                        [id, RequestAction.Assign, revision, assignTo].join(
                            PIECE,
                        ),
                    ),
                }),
                text: name,
            })),
        );
        return {
            back: [toScreen(ScreenCode.Request, ButtonText.Back, id), HOME_BUTTON],
            isPrivate: true,
            isProtected: false,
            items: buttons,
            pages: {
                code: ScreenCode.RequestPeople,
                page,
                subject: id,
                total,
            },
            sections: [
                {
                    lines: [
                        people.length === 0
                            ? `${Sign.Empty} Je kunt deze inzending nu aan niemand anders toewijzen.`
                            : 'Aan wie wil je deze inzending toewijzen?',
                    ],
                },
            ],
            sign: Sign.Customer,
            title: 'Inzending toewijzen',
        };
    });
}

async function readChange(
    scope: MedusaContainer,
    subject: string,
): Promise<Change | null> {
    const value = await readArgument(scope, subject);
    const [id, action, revision, assignTo = null] = value?.split(PIECE) ?? [];
    return Change.safeParse({ action, assignTo, id, revision }).data ?? null;
}

async function askChange(
    { shop: { person, scope } }: ShopContext,
    { subject }: Pressed,
): Promise<Screen> {
    const change = await readChange(scope, subject);
    if (change === null) {
        return textScreen(
            'Deze knop is verlopen. Stuur /formulieren opnieuw.',
        );
    }
    const { action, assignTo, id, revision } = change;
    return orNotFound(async () => {
        await readChosenRequest(scope, id);
        return showQuestion(
            () =>
                askToHandle(scope, person, {
                    action,
                    assignTo,
                    isMany: false,
                    requests: [{ id, revision }],
                }),
            {
                action: StaffAction.RequestHandle,
                code: ActionCode.RequestHandle,
                look: { title: 'Wil je deze inzending wijzigen?' },
            },
        );
    });
}

async function changedText(
    scope: MedusaContainer,
    id: string,
): Promise<string> {
    try {
        const { history } = await readRequest(scope, id);
        const last = history.at(-1)?.text.toLowerCase();
        return last === undefined
            ? 'De inzending is bijgewerkt.'
            : `De inzending is bijgewerkt: ${last}.`;
    } catch (error) {
        if (readProblem(error)?.code !== ProblemCode.NotFound) {
            throw error;
        }
        return 'De inzending is definitief verwijderd.';
    }
}

const part: TelegramPart = {
    actions: [
        {
            action: StaffAction.RequestHandle,
            afterConfirming: {
                confirm: async (
                    { shop: { person, scope } },
                    confirmation,
                    subject,
                ) => {
                    await handleConfirmed(
                        scope,
                        person,
                        Channel.Telegram,
                        confirmation,
                        subject,
                    );
                    return resultScreen(
                        await changedText(scope, subject ?? ''),
                        toScreen(ScreenCode.Requests, '‹ Formulieren'),
                    );
                },
            },
            code: ActionCode.RequestHandle,
            start: askChange,
        },
    ],
    screens: [
        {
            code: ScreenCode.Requests,
            open: (context, { page, subject }) =>
                showRequests(
                    context,
                    readList(subject.split(PIECE)) ?? FIRST_LIST,
                    page,
                ),
            role: Role.Staff,
        },
        { code: ScreenCode.Request, open: showRequest, role: Role.Staff },
        { code: ScreenCode.RequestPeople, open: showPeople, role: Role.Owner },
    ],
};

export default part;
