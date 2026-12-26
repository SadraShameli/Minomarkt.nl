import {
    ActionCode,
    ButtonKind,
    ScreenCode,
    writeButton,
} from '@minomarkt/emails/chat/buttons';
import {
    bold,
    code,
    italic,
    type Line,
    type Section,
} from '@minomarkt/emails/chat/markup';
import {
    ButtonText,
    shortDayText,
    shortMomentText,
    Sign,
    STATE_SIGNS,
} from '@minomarkt/emails/chat/texts';
import { amountText } from '@minomarkt/emails/lib/dutch';
import {
    ORDER_STATE_NAMES,
    POINTS_BOOKING_NAMES,
} from '@minomarkt/emails/lib/names';
import { fullName } from '@minomarkt/emails/lib/values';
import { dayOf } from '@minomarkt/shared/dates';
import { ProblemCode } from '@minomarkt/shared/problems';
import { ActorKind, Role } from '@minomarkt/shared/values/people';

import { readProblem } from '../../lib/problem.ts';
import {
    findPeople,
    type FoundPerson,
} from '../../workflows/customers/read/find-people.ts';
import {
    type OpenedPerson,
    readPerson,
} from '../../workflows/customers/read/person.ts';
import {
    PERSON_ORDERS_PER_PAGE,
    type PersonOrder,
    readPersonOrders,
} from '../../workflows/customers/read/person-orders.ts';
import {
    POINTS_PER_PAGE,
    type PointsLine,
    readPointsHistory,
} from '../../workflows/customers/read/points-history.ts';
import { openPersonal } from '../access.ts';
import { HOME_BUTTON, textScreen } from '../answer.ts';
import type { ShopContext } from '../context.ts';
import {
    type ListPlace,
    readPlace,
    subjectIn,
    toList,
} from '../list-place.ts';
import { countText, toScreen } from '../order-list.ts';
import { readPage } from '../pages.ts';
import type { Pressed, TelegramPart } from '../part.ts';
import {
    pageOf,
    type PageOf,
    type Screen,
    type ScreenButton,
} from '../screen.ts';
import { readArgument, saveArgument } from '../session-store.ts';

const BETWEEN = ' · ';
const RECENT_POINTS = 3;
const LONGEST_NAME = 48;
const WORDS_MARK = '~';
const SCREEN_SUBJECT = 'customers';
const NO_POINTS: PointsLine[] = [];

function shorten(text: string): string {
    const signs = [...text];
    return signs.length > LONGEST_NAME
        ? `${signs.slice(0, LONGEST_NAME - 1).join('')}…`
        : text;
}

function join(...parts: readonly (string | null)[]): string {
    return parts.filter((part) => part).join(BETWEEN);
}

function idOf({
    customerId,
    guestKey,
    kind,
}: Pick<FoundPerson, 'customerId' | 'guestKey' | 'kind'>): string {
    return (kind === ActorKind.Customer ? customerId : guestKey) ?? '';
}

function nameOf({ contact }: Pick<FoundPerson, 'contact'>): string {
    return shorten(fullName(contact) || contact.email || 'Zonder naam');
}

function sinceText(since: string | null): string | null {
    return since === null
        ? null
        : `klant sinds ${shortDayText(dayOf(new Date(since)))}`;
}

function personLine(person: FoundPerson, isSearch: boolean): string {
    const { contact, customerSince, kind, orders } = person;
    return `${Sign.Customer} ${
        isSearch
            ? join(
                  fullName(contact),
                  contact.email,
                  contact.phone,
                  countText(orders),
                  kind === ActorKind.Guest ? 'gast' : null,
              )
            : join(nameOf(person), sinceText(customerSince))
    }`;
}

export function peopleScreen(
    people: readonly FoundPerson[],
    words: string,
    { page: wanted, subject }: Pressed,
): Screen {
    const { items, page, total } = pageOf(people, wanted);
    const isSearch = words !== '';
    const empty: Line[] = isSearch
        ? [
              `${Sign.Search} Geen klant gevonden voor deze zoekterm.`,
              'Probeer een deel van de naam, het e-mailadres of het telefoonnummer.',
          ]
        : [`${Sign.Empty} Er zijn nog geen klantaccounts.`];
    const help: Section = {
        lines: [
            [
                'Zoek op naam, e-mail of telefoonnummer, ook voor gastbestellingen. Stuur bijvoorbeeld ',
                code('/klant jan'),
                '.',
            ],
        ],
    };
    return {
        back: [
            ...(isSearch
                ? [toScreen(ScreenCode.Customer, 'Klantaccounts')]
                : []),
            HOME_BUTTON,
        ],
        isPrivate: true,
        isProtected: true,
        items: items.map((person) =>
            toScreen(
                ScreenCode.Customer,
                `${Sign.Customer} ${nameOf(person)}`,
                subjectIn(idOf(person), {
                    code: ScreenCode.Customer,
                    page,
                    subject,
                }),
                page,
            ),
        ),
        pages: { code: ScreenCode.Customer, page, subject, total },
        sections: [
            {
                lines:
                    items.length === 0
                        ? empty
                        : items.map((person) => personLine(person, isSearch)),
            },
            ...(isSearch ? [] : [help]),
        ],
        sign: Sign.Customer,
        title: isSearch
            ? `“${shorten(words)}” · ${people.length} ${
                  people.length === 1 ? 'klant' : 'klanten'
              }`
            : 'Klanten & punten',
    };
}

function pointsText(points: number): string {
    return Math.abs(points) === 1 ? `${points} punt` : `${points} punten`;
}

function entryLine({ at, kind, order, points }: PointsLine): Line {
    return [
        italic(
            join(
                `${points > 0 ? '+' : ''}${points}`,
                POINTS_BOOKING_NAMES[kind],
                shortMomentText(at),
                order === null ? null : `#${order.number}`,
            ),
        ),
    ];
}

function expiryLines({
    expiryIsUnknown,
    points: { nextExpiry },
}: OpenedPerson): Line[] {
    if (expiryIsUnknown) {
        return [
            `${Sign.Warning} Ik kon niet bepalen wanneer punten vervallen.`,
        ];
    }
    return nextExpiry === null
        ? []
        : [
              `${Sign.Time} ${pointsText(nextExpiry.points)} ${
                  nextExpiry.points === 1 ? 'vervalt' : 'vervallen'
              } op ${shortDayText(nextExpiry.day)}.`,
          ];
}

function pointsSection(
    person: OpenedPerson,
    entries: readonly PointsLine[],
): Section {
    const { balance, pending } = person.points;
    return {
        heading: 'Mino Punten',
        lines: [
            [`${Sign.Points} `, bold(pointsText(balance))],
            ...(pending > 0
                ? [
                      `${Sign.Open} ${pointsText(pending)} staan nog open bij lopende bestellingen.`,
                  ]
                : []),
            ...expiryLines(person),
            ...entries.slice(0, RECENT_POINTS).map(entryLine),
        ],
    };
}

export function correctButton(customerId: string): ScreenButton {
    return {
        data: writeButton({
            code: ActionCode.PointsCorrect,
            kind: ButtonKind.Action,
            subject: customerId,
        }),
        text: `${Sign.Points} Punten corrigeren…`,
    };
}

export function customerButton(id: string): ScreenButton {
    return toScreen(ScreenCode.Customer, '‹ Naar klant', id);
}

export function personScreen(
    person: OpenedPerson,
    entries: readonly PointsLine[],
    role: Role,
    place: ListPlace | null = null,
): Screen {
    const id = idOf(person);
    const { contact, customerId, customerSince, kind, lastOrderAt, orders } =
        person;
    const hasAccount = kind === ActorKind.Customer;
    const buttons = [
        ...(orders > 0
            ? [
                  toScreen(
                      ScreenCode.CustomerOrders,
                      `${Sign.Cart} Bestelgeschiedenis`,
                      id,
                  ),
              ]
            : []),
        ...(hasAccount
            ? [
                  toScreen(
                      ScreenCode.CustomerPoints,
                      `${Sign.Points} Puntengeschiedenis`,
                      id,
                  ),
              ]
            : []),
        ...(hasAccount && role === Role.Owner ? [correctButton(id)] : []),
    ];
    return {
        back: [
            place === null
                ? toScreen(ScreenCode.Customer, '‹ Klantaccounts')
                : toList(place),
            toScreen(
                ScreenCode.Customer,
                `${Sign.Refresh} ${ButtonText.Refresh}`,
                subjectIn(id, place),
                place?.page,
            ),
            HOME_BUTTON,
        ],
        isPrivate: true,
        isProtected: true,
        rows: buttons.length === 0 ? [] : [buttons],
        sections: [
            {
                lines: [
                    join(contact.email, contact.phone),
                    hasAccount
                        ? [
                              'Klantnummer ',
                              code(customerId ?? ''),
                              customerSince === null
                                  ? ''
                                  : `${BETWEEN}${sinceText(customerSince)}`,
                          ]
                        : 'Gast, zonder account',
                    `${Sign.Cart} ${countText(orders)}`,
                    ...(lastOrderAt === null
                        ? []
                        : [
                              `Laatste bestelling op ${shortMomentText(lastOrderAt)}`,
                          ]),
                ].filter((line) => line !== ''),
            },
            ...(hasAccount ? [pointsSection(person, entries)] : []),
        ],
        sign: Sign.Customer,
        title: nameOf(person),
    };
}

export function customerNotFound(): Screen {
    return {
        back: [
            toScreen(ScreenCode.Customer, '‹ Klantaccounts'),
            HOME_BUTTON,
        ],
        isPrivate: true,
        isProtected: false,
        sections: [
            {
                lines: [
                    'Ik kan deze klant niet vinden. Zoek op naam, e-mailadres of telefoonnummer.',
                ],
            },
        ],
        sign: Sign.Search,
        title: 'Klant niet gevonden',
    };
}

async function orNotFound(work: () => Promise<Screen>): Promise<Screen> {
    try {
        return await work();
    } catch (error) {
        if (readProblem(error)?.code !== ProblemCode.NotFound) {
            throw error;
        }
        return customerNotFound();
    }
}

export async function showPeople(
    { shop }: ShopContext,
    words: string,
    pressed: Pressed,
): Promise<Screen> {
    await openPersonal(shop, ScreenCode.Customer, SCREEN_SUBJECT);
    return peopleScreen(await findPeople(shop.scope, words), words, pressed);
}

export async function showNewSearch(
    context: ShopContext,
    words: string,
): Promise<Screen> {
    const subject =
        words === '' ? '' : await saveArgument(context.shop.scope, words);
    return showPeople(context, words, { page: 1, subject });
}

export function showPerson(
    { shop }: ShopContext,
    id: string,
    place: ListPlace | null = null,
): Promise<Screen> {
    return orNotFound(async () => {
        await openPersonal(shop, ScreenCode.Customer, id);
        const person = await readPerson(shop.scope, id);
        const { entries } =
            person.kind === ActorKind.Customer && person.customerId !== null
                ? await readPointsHistory(shop.scope, person.customerId)
                : { entries: NO_POINTS };
        return personScreen(person, entries, shop.person.role, place);
    });
}

function orderLine({
    number,
    placedAt,
    state,
    totalCents,
}: PersonOrder): string {
    return `${STATE_SIGNS[state]} ${join(
        `#${number}`,
        `Besteld op ${shortMomentText(placedAt)}`,
        ORDER_STATE_NAMES[state],
        amountText(totalCents),
    )}`;
}

export function historyScreen(
    { count, items, page, total }: PageOf<PersonOrder> & { count: number },
    id: string,
): Screen {
    return {
        back: [customerButton(id), HOME_BUTTON],
        isPrivate: true,
        isProtected: true,
        items: items.map(({ number, state }) =>
            toScreen(
                ScreenCode.Order,
                `${STATE_SIGNS[state]} ${number}`,
                subjectIn(number, {
                    code: ScreenCode.CustomerOrders,
                    page,
                    subject: id,
                }),
                page,
            ),
        ),
        pages: { code: ScreenCode.CustomerOrders, page, subject: id, total },
        sections: [
            {
                heading: countText(count),
                lines:
                    items.length === 0
                        ? [`${Sign.Empty} Geen bestellingen gevonden.`]
                        : items.map(orderLine),
            },
        ],
        sign: Sign.Cart,
        title: 'Bestelgeschiedenis',
    };
}

async function showOrders(
    { shop }: ShopContext,
    { page, subject }: Pressed,
): Promise<Screen> {
    await openPersonal(shop, ScreenCode.CustomerOrders, subject);
    const found = await readPage(page, PERSON_ORDERS_PER_PAGE, async (turn) => {
        const { orders, total } = await readPersonOrders(
            shop.scope,
            subject,
            turn,
        );
        return { items: orders, total };
    });
    return historyScreen(found, subject);
}

function showPoints(
    { shop }: ShopContext,
    { page: wanted, subject }: Pressed,
): Promise<Screen> {
    return orNotFound(async () => {
        await openPersonal(shop, ScreenCode.CustomerPoints, subject);
        const [person, { items, page, total }] = await Promise.all([
            readPerson(shop.scope, subject),
            readPage(wanted, POINTS_PER_PAGE, async (turn) => {
                const history = await readPointsHistory(
                    shop.scope,
                    subject,
                    turn,
                );
                return { items: history.entries, total: history.total };
            }),
        ]);
        return {
            back: [customerButton(subject), HOME_BUTTON],
            isPrivate: true,
            isProtected: true,
            pages: { code: ScreenCode.CustomerPoints, page, subject, total },
            sections: [
                {
                    heading: nameOf(person),
                    lines: [
                        ...(items.length === 0
                            ? [`${Sign.Empty} Geen puntenboekingen gevonden.`]
                            : items.map(entryLine)),
                        ...expiryLines(person),
                    ],
                },
            ],
            sign: Sign.Points,
            title: 'Puntengeschiedenis',
        };
    });
}

async function showAsked(
    context: ShopContext,
    pressed: Pressed,
): Promise<Screen> {
    const { subject } = pressed;
    if (subject === '') {
        return showPeople(context, '', pressed);
    }
    if (!subject.startsWith(WORDS_MARK)) {
        const { id, place } = readPlace(pressed);
        return showPerson(context, id, place);
    }
    const words = await readArgument(context.shop.scope, subject);
    return words === null
        ? textScreen('Deze zoekopdracht is verlopen. Stuur /klant opnieuw.')
        : showPeople(context, words, pressed);
}

const part: TelegramPart = {
    screens: [
        { code: ScreenCode.Customer, open: showAsked, role: Role.Staff },
        { code: ScreenCode.CustomerOrders, open: showOrders, role: Role.Staff },
        { code: ScreenCode.CustomerPoints, open: showPoints, role: Role.Staff },
    ],
};

export default part;
