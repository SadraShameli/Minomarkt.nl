import { shortDayText, shortMomentText } from '@minomarkt/emails/chat/texts';
import { amountText } from '@minomarkt/emails/lib/dutch';
import {
    ORDER_STATE_NAMES,
    POINTS_BOOKING_NAMES,
} from '@minomarkt/emails/lib/names';
import { fullName } from '@minomarkt/emails/lib/values';
import { dayOf } from '@minomarkt/shared/dates';
import { Id } from '@minomarkt/shared/shapes/basics';
import { ActorKind, Channel } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { logView } from '../../modules/staff/access/log.ts';
import type { FoundPerson } from '../../workflows/customers/read/find-people.ts';
import {
    openPerson,
    OpenPerson,
    type PersonPage,
    SearchPeople,
    searchPeople,
} from '../../workflows/customers/read/people-question.ts';
import type { PersonOrder } from '../../workflows/customers/read/person-orders.ts';
import type { PointsLine } from '../../workflows/customers/read/points-history.ts';
import {
    actorFrom,
    type CommandContext,
    defineCommand,
    defineWork,
    type Row,
    WITHOUT_WORD,
} from '../shop-runner/define-command.ts';

const SCREEN = 'customers';
const BETWEEN = ', ';

const CustomersInput = z
    .strictObject({
        id: Id.optional(),
        words: z
            .array(z.string())
            .transform((words) => words.join(' '))
            .pipe(SearchPeople.shape.words)
            .optional(),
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

function noteView(context: CommandContext, subject: string): Promise<void> {
    return logView(context.scope, {
        channel: Channel.System,
        person: actorFrom(context),
        screen: SCREEN,
        subject,
    });
}

export default defineCommand({
    summary: 'Klanten',
    works: {
        [WITHOUT_WORD]: defineWork({
            action: StaffAction.PersonView,
            changes: false,
            input: CustomersInput,
            run: async (context, { id, words = '' }) => {
                if (id === undefined) {
                    await noteView(context, SCREEN);
                    const { people } = await searchPeople(context.scope, {
                        words,
                    });
                    return { rows: people.map(rowOf) };
                }
                const { page, scope } = context;
                const opened = await openPerson(
                    scope,
                    OpenPerson.parse({
                        ordersPage: page,
                        person: id,
                        pointsPage: page,
                    }),
                );
                await noteView(context, idOf(opened.person) ?? id);
                return { lines: linesOf(opened) };
            },
            summary:
                'Zoekt klanten op naam, e-mailadres of telefoonnummer, hoogstens 24, of toont één klant: <woorden> of id=',
        }),
    },
});
