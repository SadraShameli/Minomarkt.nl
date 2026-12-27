import type { MedusaContainer } from '@medusajs/framework/types';
import { ScreenCode } from '@minomarkt/emails/chat/buttons';
import { bold, code, type Line } from '@minomarkt/emails/chat/markup';
import {
    ButtonText,
    shortMomentText,
    Sign,
} from '@minomarkt/emails/chat/texts';
import { DashboardPage, inDashboard } from '@minomarkt/emails/lib/addresses';
import { Channel, Role } from '@minomarkt/shared/values/people';
import { ActionResult } from '@minomarkt/shared/values/staff-actions';

import { actorOf } from '~/modules/staff/access/log';
import { ACTION_NAMES, RESULT_NAMES } from '~/modules/staff/access/log-texts';
import { STAFF_MODULE } from '~/modules/staff/index';
import {
    LogFilters,
    type LogLine,
    type LogOverview,
    noteLogRead,
    readLog,
} from '~/modules/staff/log-overview';
import type { StaffService } from '~/modules/staff/service';
import { readShopDetails } from '~/workflows/messages/shop-details';

import { withNotice } from '../answer.ts';
import type { ShopContext } from '../context.ts';
import { toScreen, wordsOf } from '../order-list.ts';
import type { TelegramPart } from '../part.ts';
import { PAGE_SIZE, type Screen } from '../screen.ts';
import { shortenName } from '../screens/availability-item.ts';

const BETWEEN = ' · ';
const PIECE = '.';
const ORDER = /^bestelling\s+#?(\d{1,9})$/i;
const PERSON = /^medewerker\s+(.+)$/i;
const FILTER_BUTTONS = [ActionResult.Refused, ActionResult.Failed] as const;

const RESULT_SIGNS = {
    [ActionResult.Done]: Sign.Success,
    [ActionResult.Refused]: Sign.Locked,
    [ActionResult.Cancelled]: Sign.Cancelled,
    [ActionResult.Expired]: Sign.Time,
    [ActionResult.Failed]: Sign.Warning,
} as const satisfies Readonly<Record<ActionResult, Sign>>;

const FilterName = {
    Order: 'order',
    Person: 'person',
    Result: 'result',
} as const;

type FilterName = (typeof FilterName)[keyof typeof FilterName];

export interface LogView {
    readonly filter: string | null;
    readonly page: number;
    readonly subject: string;
}

interface Member {
    readonly id: string;
    readonly name: string;
}

function subjectOf(name: FilterName, value: string): string {
    return [name, value].join(PIECE);
}

function readFilters(subject: string): LogFilters {
    const [name = '', value] = subject.split(PIECE);
    return LogFilters.safeParse(value ? { [name]: value } : {}).data ?? {};
}

function actionName(action: string): string {
    return (
        new Map<string, string>(Object.entries(ACTION_NAMES)).get(action) ??
        action
    );
}

function logLines({ action, order, person, result, time }: LogLine): Line[] {
    return [
        [
            `${RESULT_SIGNS[result]} `,
            bold(shortMomentText(time)),
            `${BETWEEN}${RESULT_NAMES[result]}${BETWEEN}${
                person?.name ?? 'Onbekend'
            }`,
        ],
        [
            actionName(action),
            ...(order === null ? [] : [BETWEEN, code(`#${order.number}`)]),
        ],
    ];
}

function resultButton(result: ActionResult, subject: string) {
    const own = subjectOf(FilterName.Result, result);
    const text = `${RESULT_SIGNS[result]} ${RESULT_NAMES[result]}`;
    return own === subject
        ? ({ isOff: true, text } as const)
        : toScreen(ScreenCode.Log, text, own);
}

function logScreen(
    { lines, total }: LogOverview,
    { filter, page, subject }: LogView,
    dashboardLink: string,
): Screen {
    return {
        back: [
            toScreen(ScreenCode.Admin, ButtonText.Back),
            toScreen(
                ScreenCode.Log,
                `${Sign.Refresh} ${ButtonText.Refresh}`,
                subject,
                page,
            ),
        ],
        isPrivate: true,
        isProtected: true,
        pages: {
            code: ScreenCode.Log,
            page,
            subject,
            total: Math.max(1, Math.ceil(total / PAGE_SIZE)),
        },
        rows: [
            [
                subject === ''
                    ? { isOff: true, text: 'Alles' }
                    : toScreen(ScreenCode.Log, 'Alles'),
                ...FILTER_BUTTONS.map((result) =>
                    resultButton(result, subject),
                ),
            ],
            [
                {
                    text: `${Sign.Link} Volledig log in het dashboard`,
                    url: dashboardLink,
                },
            ],
        ],
        sections: [
            {
                lines:
                    lines.length > 0
                        ? lines.flatMap(logLines)
                        : [
                              filter === null
                                  ? `${Sign.Empty} Er zijn geen beheeracties gevonden.`
                                  : `${Sign.Empty} Er staan geen acties onder het filter ‘${filter}’.`,
                          ],
            },
            {
                lines: [
                    [
                        code('/log bestelling 1652'),
                        BETWEEN,
                        code('/log medewerker Naam'),
                    ],
                ],
            },
        ],
        sign: Sign.Log,
        title: [
            'Beheerlog',
            ...(filter === null ? [] : [filter]),
            total === 1 ? '1 actie' : `${total} acties`,
        ].join(BETWEEN),
    };
}

async function readMembers(
    scope: MedusaContainer,
    filters: { readonly id?: string } = {},
): Promise<Member[]> {
    const members = await scope
        .resolve<StaffService>(STAFF_MODULE)
        .listStaffMembers(filters, { select: ['id', 'name'], take: null });
    return members.toSorted((one, other) =>
        one.name.localeCompare(other.name, 'nl'),
    );
}

async function nameFilter(
    scope: MedusaContainer,
    { order, person, result }: LogFilters,
): Promise<string | null> {
    if (person !== undefined) {
        const [member] = await readMembers(scope, { id: person });
        return member?.name ?? 'Onbekende medewerker';
    }
    if (order !== undefined) {
        return `#${order}`;
    }
    return result === undefined ? null : RESULT_NAMES[result];
}

async function showLog(
    { shop: { person, scope } }: ShopContext,
    subject: string,
    page: number,
): Promise<Screen> {
    const filters = readFilters(subject);
    const [overview, filter, details] = await Promise.all([
        readLog(scope, filters, { page, perPage: PAGE_SIZE }),
        nameFilter(scope, filters),
        readShopDetails(),
    ]);
    await noteLogRead(
        scope,
        { channel: Channel.Telegram, person: actorOf(person) },
        filters,
    );
    return logScreen(
        overview,
        { filter, page, subject },
        inDashboard(DashboardPage.Log, details),
    );
}

function chooseMember(members: readonly Member[]): Screen {
    return {
        back: [toScreen(ScreenCode.Log, '‹ Beheerlog')],
        isPrivate: true,
        isProtected: false,
        items: members
            .slice(0, PAGE_SIZE)
            .map(({ id, name }) =>
                toScreen(
                    ScreenCode.Log,
                    `${Sign.Customer} ${name}`,
                    subjectOf(FilterName.Person, id),
                ),
            ),
        sections: [
            {
                lines: [
                    members.length === 0
                        ? `${Sign.Search} Geen medewerker gevonden met deze naam.`
                        : 'Meer medewerkers hebben deze naam. Wie bedoel je?',
                ],
            },
        ],
        sign: Sign.Log,
        title: 'Beheerlog',
    };
}

async function open(context: ShopContext): Promise<Screen> {
    const words = wordsOf(context).trim();
    const name = PERSON.exec(words)?.[1]?.toLowerCase();
    if (name !== undefined) {
        const members = (await readMembers(context.shop.scope)).filter(
            (member) => member.name.toLowerCase().includes(name),
        );
        const exact = members.filter(
            (member) => member.name.toLowerCase() === name,
        );
        const [only, ...others] = exact.length > 0 ? exact : members;
        return only && others.length === 0
            ? showLog(context, subjectOf(FilterName.Person, only.id), 1)
            : chooseMember(members);
    }
    const order = ORDER.exec(words)?.[1];
    if (order !== undefined) {
        return showLog(context, subjectOf(FilterName.Order, order), 1);
    }
    const result = Object.values(ActionResult).find(
        (one) => RESULT_NAMES[one].toLowerCase() === words.toLowerCase(),
    );
    return result === undefined
        ? withNotice(
              await showLog(context, '', 1),
              words === ''
                  ? null
                  : `Ik ken het filter ‘${shortenName(words)}’ niet. Je ziet alle acties.`,
          )
        : showLog(context, subjectOf(FilterName.Result, result), 1);
}

const part: TelegramPart = {
    command: { name: 'log', open, screen: ScreenCode.Log },
    screens: [
        {
            code: ScreenCode.Log,
            open: (context, { page, subject }) =>
                showLog(context, subject, page),
            role: Role.Owner,
        },
    ],
};

export default part;
