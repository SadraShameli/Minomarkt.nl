import {
    ORDER_STATE_NAMES,
    POINTS_BOOKING_NAMES,
} from '@minomarkt/emails/lib/names';
import { fullName } from '@minomarkt/emails/lib/values';
import { amountText } from '@minomarkt/shared/amounts';
import { dayOf } from '@minomarkt/shared/dates';
import { shortDayText, shortMomentText } from '@minomarkt/shared/format';
import { Id } from '@minomarkt/shared/shapes/basics';
import { ActorKind, Channel } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';
import { defineCommand } from 'citty';
import { z } from 'zod';

import { FORMAT_ARGS, type Row, ui } from '~/cli/ui';
import {
    Page,
    PAGE_ARGS,
    PERSON_ARGS,
    showPersonal,
    type StaffContext,
} from '~/cli/work';
import { actorOf, logView } from '~/modules/staff/access/log';
import type { FoundPerson } from '~/workflows/customers/read/find-people';
import {
    OpenPerson,
    openPerson,
    type PersonPage,
    SearchPeople,
    searchPeople,
} from '~/workflows/customers/read/people-question';
import type { PersonOrder } from '~/workflows/customers/read/person-orders';
import type { PointsLine } from '~/workflows/customers/read/points-history';

const SCREEN = 'customers';
const BETWEEN = ', ';

const CustomersInput = z
    .object({
        id: Id.optional(),
        page: Page,
        words: SearchPeople.shape.words.optional(),
    })
    .refine(({ id, words }) => (id === undefined) !== (words === undefined), {
        path: ['id'],
    });

function idOf({ customerId, guestKey }: FoundPerson): string | null {
    return customerId ?? guestKey;
}

function dayText(moment: string | null): string | null {
    return moment === null ? null : dayOf(new Date(moment));
}

function rowOf(person: FoundPerson): Row {
    const { contact, kind, lastOrderAt, orders, pickedUpOrders } = person;
    return {
        naam: fullName(contact) || null,
        'e-mailadres': contact.email,
        telefoon: contact.phone || null,
        account: kind === ActorKind.Customer,
        bestellingen: orders,
        opgehaald: pickedUpOrders,
        'laatste bestelling': dayText(lastOrderAt),
        id: idOf(person),
    };
}

function join(...parts: readonly (string | null)[]): string {
    return parts.filter((part) => part !== null).join(BETWEEN);
}

function numberText(order: PointsLine['order']): string | null {
    return order === null ? null : `#${order.number}`;
}

function pointsLine({ at, kind, order, points, reason }: PointsLine): string {
    return join(
        `${points > 0 ? '+' : ''}${points}`,
        POINTS_BOOKING_NAMES[kind],
        shortMomentText(at),
        numberText(order),
        reason || null,
    );
}

function orderLine(order: PersonOrder): string {
    return join(
        numberText(order),
        shortMomentText(order.placedAt),
        ORDER_STATE_NAMES[order.state],
        amountText(order.totalCents),
    );
}

function expiryText({ expiryIsUnknown, points }: PersonPage['person']): string {
    if (expiryIsUnknown) {
        return 'onbekend';
    }
    return points.nextExpiry === null
        ? 'niets'
        : `${points.nextExpiry.points} op ${shortDayText(points.nextExpiry.day)}`;
}

function pointsLines({ person, points }: PersonPage): string[] {
    if (points === null) {
        return [];
    }
    const { balance, held, pending } = person.points;
    return [
        '',
        `Mino Punten: ${balance}`,
        `Gereserveerd: ${held}`,
        `Nog open bij lopende bestellingen: ${pending}`,
        `Vervalt als eerste: ${expiryText(person)}`,
        ...points.entries.map(pointsLine),
    ];
}

function linesOf(page: PersonPage): string[] {
    const { orders, person } = page;
    const { blockedAddress, contact, customerSince, lastOrderAt } = person;
    return [
        `Naam: ${fullName(contact) || '-'}`,
        `E-mailadres: ${contact.email ?? '-'}`,
        `Telefoon: ${contact.phone || '-'}`,
        person.kind === ActorKind.Customer
            ? `Klantnummer: ${person.customerId ?? '-'}`
            : 'Gast, zonder account',
        ...(customerSince === null
            ? []
            : [`Klant sinds: ${dayText(customerSince)}`]),
        ...(blockedAddress === null
            ? []
            : [
                  `E-mailadres geblokkeerd op ${shortMomentText(blockedAddress.at)}`,
              ]),
        `Bestellingen: ${person.orders}, opgehaald: ${person.pickedUpOrders}`,
        `Laatste bestelling: ${dayText(lastOrderAt) ?? '-'}`,
        ...pointsLines(page),
        ...(orders.orders.length === 0
            ? []
            : ['', 'Bestelgeschiedenis', ...orders.orders.map(orderLine)]),
    ];
}

function noteView(
    { person, scope }: StaffContext,
    subject: string,
): Promise<void> {
    return logView(scope, {
        channel: Channel.System,
        person: actorOf(person),
        screen: SCREEN,
        subject,
    });
}

export const command = defineCommand({
    args: {
        ...FORMAT_ARGS,
        ...PAGE_ARGS,
        ...PERSON_ARGS,
        id: { description: 'Show this one customer', type: 'string' },
        words: {
            description: 'Name, email address or phone number, instead of --id',
            required: false,
            type: 'positional',
            valueHint: 'words...',
        },
    },
    meta: {
        description: 'Find customers, 24 at most, or show one',
        name: 'customers',
    },
    run: ({ args }) =>
        showPersonal(args, {
            action: StaffAction.PersonView,
            input: CustomersInput,
            run: async (context, { id, page, words = '' }) => {
                const { scope } = context;
                if (id === undefined) {
                    await noteView(context, SCREEN);
                    const { people } = await searchPeople(scope, { words });
                    ui.rows(people.map(rowOf), args.format);
                    return;
                }
                const opened = await openPerson(
                    scope,
                    OpenPerson.parse({
                        ordersPage: page,
                        person: id,
                        pointsPage: page,
                    }),
                );
                await noteView(context, idOf(opened.person) ?? id);
                ui.lines(linesOf(opened), args.format);
            },
        }),
});
