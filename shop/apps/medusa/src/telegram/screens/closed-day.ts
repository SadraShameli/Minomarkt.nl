import {
    ActionCode,
    ButtonKind,
    ScreenCode,
    writeButton,
} from '@minomarkt/emails/chat/buttons';
import {
    ButtonText,
    shortDayText,
    Sign,
} from '@minomarkt/emails/chat/texts';
import { dayOf } from '@minomarkt/shared/dates';
import { ProblemCode } from '@minomarkt/shared/problems';
import { Day } from '@minomarkt/shared/shapes/basics';
import type { PickupDay } from '@minomarkt/shared/shapes/pickup';
import { Channel, Role } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { throwProblem } from '../../lib/problem.ts';
import { hasRole } from '../../modules/staff/access/require-staff.ts';
import {
    askToReopen,
    carryOutReopening,
    type DayForStaff,
    readDayForStaff,
} from '../../workflows/staff-orders/confirm-day.ts';
import { readPickupDay } from '../../workflows/staff-orders/read/pickup-days.ts';
import type { OrderToTell } from '../../workflows/staff-orders/read/to-tell.ts';
import { openPersonal, requireLowestRole } from '../access.ts';
import { orQuestion, resultScreen } from '../confirm.ts';
import type { ShopContext } from '../context.ts';
import { type ListPlace, subjectIn } from '../list-place.ts';
import { orderListLine, toScreen } from '../order-list.ts';
import type { Pressed, TelegramPart } from '../part.ts';
import { pageOf, type Screen, type ScreenButton } from '../screen.ts';

const PER_PAGE = 3;
const BETWEEN = ' · ';

export interface Viewer {
    readonly isOwner: boolean;
    readonly today: Day;
}

export function viewerOf({ shop: { person } }: ShopContext): Viewer {
    return { isOwner: hasRole(person, Role.Owner), today: dayOf(new Date()) };
}

export function pressedDay({ subject }: Pressed): Day {
    const day = Day.safeParse(subject);
    return day.success ? day.data : throwProblem(ProblemCode.NotFound, {});
}

export function closingText({
    person,
    reason,
}: NonNullable<PickupDay['closing']>): string {
    return [
        'gesloten',
        ...(reason === '' ? [] : [reason]),
        ...(person === null ? [] : [`door ${person.name}`]),
    ].join(BETWEEN);
}

function toTellLine({ isMoved, isTold, order }: OrderToTell): string {
    return [
        orderListLine(order),
        ...(isMoved ? ['al verzet'] : []),
        ...(isTold ? ['klant weet het'] : []),
    ].join(BETWEEN);
}

function orderRow(
    { order }: OrderToTell,
    isOwner: boolean,
    place: ListPlace,
): ScreenButton[] {
    const { number } = order;
    return [
        toScreen(
            ScreenCode.Order,
            `#${number}`,
            subjectIn(number, place),
            place.page,
        ),
        toScreen(ScreenCode.OrderMore, 'Contact', number),
        ...(isOwner
            ? [toScreen(ScreenCode.FreeTimes, 'Verzetten', number)]
            : []),
    ];
}

export function closedDayScreen(
    { day: { closing, day }, toTell }: DayForStaff,
    { isOwner, today }: Viewer,
    wanted: number,
): Screen {
    const back = toScreen(ScreenCode.PickupDay, ButtonText.Back, day);
    if (closing === null) {
        return {
            back: [back],
            isPrivate: true,
            isProtected: true,
            sections: [
                {
                    lines: [
                        'Er is geen actieve sluiting voor deze afhaaldag.',
                    ],
                },
            ],
            sign: Sign.Calendar,
            title: 'Betrokken bestellingen',
        };
    }
    const { items, page, total } = pageOf(toTell, wanted, PER_PAGE);
    return {
        back: [
            back,
            toScreen(
                ScreenCode.ClosedDayOrders,
                `${Sign.Refresh} ${ButtonText.Refresh}`,
                day,
                page,
            ),
            ...(isOwner && day >= today
                ? [
                      {
                          data: writeButton({
                              code: ActionCode.PickupReopen,
                              kind: ButtonKind.Action,
                              subject: day,
                          }),
                          text: 'Heropenen…',
                      },
                  ]
                : []),
        ],
        isPrivate: true,
        isProtected: true,
        pages: {
            code: ScreenCode.ClosedDayOrders,
            page,
            subject: day,
            total,
        },
        rows: items.map((one) =>
            orderRow(one, isOwner, {
                code: ScreenCode.ClosedDayOrders,
                page,
                subject: day,
            }),
        ),
        sections: [
            { lines: [closingText(closing)] },
            {
                heading: `Betrokken bestellingen (${toTell.length})`,
                lines:
                    toTell.length === 0
                        ? [
                              `${Sign.Empty} Er staan geen actieve bestellingen op deze dag.`,
                          ]
                        : [
                              'De klant krijgt hierover geen bericht van de winkel. Geef een gewijzigde afhaaltijd zelf door aan de klant.',
                              ...items.map(toTellLine),
                          ],
            },
        ],
        sign: Sign.Calendar,
        title: `Afhalen gesloten op ${shortDayText(day)}`,
    };
}

async function show(
    context: ShopContext,
    pressed: Pressed,
): Promise<Screen> {
    const day = pressedDay(pressed);
    const { shop } = context;
    await openPersonal(shop, ScreenCode.ClosedDayOrders, day);
    return closedDayScreen(
        await readDayForStaff(shop.scope, day),
        viewerOf(context),
        pressed.page,
    );
}

async function startReopening(
    { shop }: ShopContext,
    pressed: Pressed,
): Promise<Screen> {
    await requireLowestRole(shop, Role.Owner, ActionCode.PickupReopen);
    const day = pressedDay(pressed);
    const { person, scope } = shop;
    return orQuestion(
        {
            action: StaffAction.PickupReopen,
            code: ActionCode.PickupReopen,
            look: {
                no: '‹ Nee, terug',
                title: `Sluiting op ${shortDayText(day)} opheffen?`,
                yes: 'Ja, heropen deze dag',
            },
        },
        () => askToReopen(scope, { channel: Channel.Telegram, person }, day),
    );
}

async function reopen(
    { shop: { person, scope } }: ShopContext,
    content: unknown,
): Promise<Screen> {
    const { day } = await carryOutReopening(
        scope,
        { channel: Channel.Telegram, person },
        content,
    );
    const { closes, opens } = await readPickupDay(scope, day);
    return resultScreen(
        `${Sign.Success} De sluiting op ${shortDayText(day)} is opgeheven. ${
            opens === null || closes === null
                ? 'Volgens de gewone uren is afhalen op deze dag ook dicht.'
                : `Klanten kunnen weer afhalen van ${opens} tot ${closes}.`
        }`,
        toScreen(ScreenCode.PickupDay, 'Afhaaltijden', day),
    );
}

const part: TelegramPart = {
    actions: [
        {
            afterConfirming: {
                action: StaffAction.PickupReopen,
                carryOut: reopen,
            },
            code: ActionCode.PickupReopen,
            start: startReopening,
        },
    ],
    screens: [
        { code: ScreenCode.ClosedDayOrders, open: show, role: Role.Staff },
    ],
};

export default part;
