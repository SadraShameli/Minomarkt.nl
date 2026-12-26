import {
    ActionCode,
    ButtonKind,
    ScreenCode,
    writeButton,
} from '@minomarkt/emails/chat/buttons';
import { italic, type Line } from '@minomarkt/emails/chat/markup';
import { ButtonText, Sign } from '@minomarkt/emails/chat/texts';
import {
    DashboardPage,
    inDashboard,
} from '@minomarkt/emails/lib/addresses';
import { fullName } from '@minomarkt/emails/lib/values';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { OrderForStaff } from '@minomarkt/shared/shapes/order';
import {
    HistoryKind,
    JobState,
    OrderState,
} from '@minomarkt/shared/values/order';
import { ORDER_STEPS } from '@minomarkt/shared/values/order-steps';
import { Role } from '@minomarkt/shared/values/people';

import { readProblem } from '../../lib/problem.ts';
import { mayPrint } from '../../modules/printing/job-machine.ts';
import { readShopDetails } from '../../workflows/messages/shop-details.ts';
import { NOT_PICKED_UP_YET } from '../../workflows/orders/move-order.ts';
import { readOrder } from '../../workflows/staff-orders/read/read-order.ts';
import { openPersonal } from '../access.ts';
import { toTimes } from '../ask-new-time.ts';
import { isFinished } from '../card.ts';
import { timingLines } from '../card-lines.ts';
import type { ShopContext } from '../context.ts';
import { type ListPlace, listPlaceOn, toOrder } from '../list-place.ts';
import { toScreen } from '../order-list.ts';
import type { Pressed, TelegramPart } from '../part.ts';
import type { Screen, ScreenButton } from '../screen.ts';
import { orderNotFound } from './order.ts';
import { printButton, receiptButton } from './receipt.ts';

const ONLY_FOR_YOU = 'Dit scherm is alleen voor jou zichtbaar.';

function contactButtons(
    order: OrderForStaff,
    orderPage: string,
): ScreenButton[] {
    const { phone } = order.contact;
    return [
        ...(isFinished(order) || phone === ''
            ? []
            : [
                  {
                      copy: phone,
                      text: `${Sign.Copy} Kopieer telefoonnummer`,
                  },
              ]),
        { text: `${Sign.Link} ${ButtonText.OpenDashboard}`, url: orderPage },
    ];
}

function changeButtons(
    { number, pickup, state }: OrderForStaff,
    role: Role,
): ScreenButton[] {
    const canCancel = ORDER_STEPS[state].includes(OrderState.CancelRequested);
    const canMove =
        role === Role.Owner &&
        pickup !== null &&
        NOT_PICKED_UP_YET.includes(state);
    return [
        ...(canCancel
            ? [
                  {
                      data: writeButton({
                          code: ActionCode.OrderCancel,
                          kind: ButtonKind.Action,
                          subject: number,
                      }),
                      text: `${Sign.Cancelled} Bestelling annuleren…`,
                  },
              ]
            : []),
        ...(canMove
            ? [
                  toTimes(
                      number,
                      pickup.day,
                      `${Sign.Time} Afhaaltijd verzetten…`,
                  ),
              ]
            : []),
    ];
}

function receiptButtons({
    history,
    number,
    receivedAt,
    state,
}: OrderForStaff): ScreenButton[] {
    if (receivedAt === null) {
        return [];
    }
    const isUncertain =
        history.find((entry) => entry.kind === HistoryKind.Print)?.state ===
        JobState.Uncertain;
    return [
        receiptButton(number, `${Sign.Printer} Bon bekijken`),
        ...(mayPrint(state) && !isUncertain
            ? [printButton(number, 'Bon opnieuw afdrukken')]
            : []),
    ];
}

export function orderMoreScreen(
    order: OrderForStaff,
    role: Role,
    orderPage: string,
    place: ListPlace | null = null,
): Screen {
    const { contact, id, number } = order;
    const name = isFinished(order) ? '' : fullName(contact);
    const lines: Line[] = [
        ...timingLines(order),
        ...(name === '' ? [] : [name]),
        [italic(ONLY_FOR_YOU)],
    ];
    return {
        back: [toOrder(number, '‹ Terug naar bestelling', place)],
        isPrivate: true,
        isProtected: true,
        rows: [
            contactButtons(order, orderPage),
            changeButtons(order, role),
            receiptButtons(order),
            [
                toScreen(
                    ScreenCode.Notes,
                    `${Sign.Notes} Notities bekijken`,
                    number,
                ),
                toScreen(
                    ScreenCode.Customer,
                    `${Sign.Customer} Klant & historie`,
                    id,
                ),
            ],
        ],
        sections: [{ lines }],
        sign: Sign.More,
        title: `Opties voor bestelling #${number}`,
    };
}

async function showMore(
    context: ShopContext,
    { subject: number }: Pressed,
): Promise<Screen> {
    const { shop } = context;
    const { person, scope } = shop;
    try {
        const order = await readOrder(scope, number);
        await openPersonal(shop, ScreenCode.OrderMore, order.id);
        return orderMoreScreen(
            order,
            person.role,
            inDashboard(
                DashboardPage.Orders,
                await readShopDetails(),
                order.id,
            ),
            listPlaceOn(context),
        );
    } catch (error) {
        if (readProblem(error)?.code !== ProblemCode.NotFound) {
            throw error;
        }
        return orderNotFound(number);
    }
}

const part: TelegramPart = {
    screens: [
        { code: ScreenCode.OrderMore, open: showMore, role: Role.Staff },
    ],
};

export default part;
