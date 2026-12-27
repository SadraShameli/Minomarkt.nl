import { ActionCode, ScreenCode } from '@minomarkt/emails/chat/buttons';
import { italic, type Line } from '@minomarkt/emails/chat/markup';
import { ButtonText, Sign } from '@minomarkt/emails/chat/texts';
import { DashboardPage, inDashboard } from '@minomarkt/emails/lib/addresses';
import { fromPerson } from '@minomarkt/emails/lib/dutch';
import { fullName } from '@minomarkt/emails/lib/values';
import type { OrderForStaff } from '@minomarkt/shared/shapes/order';
import {
    HistoryKind,
    JobState,
    OrderState,
} from '@minomarkt/shared/values/order';
import {
    ORDER_STEPS,
    TO_BE_PICKED_UP,
} from '@minomarkt/shared/values/order-steps';
import { Role } from '@minomarkt/shared/values/people';

import { mayPrint } from '~/modules/printing/job-machine';
import { openPersonal } from '~/telegram/access';
import { orMissing } from '~/telegram/answer';
import { toTimes } from '~/telegram/ask-new-time';
import { isFinished } from '~/telegram/card';
import { timingLines } from '~/telegram/card-lines';
import type { ShopContext } from '~/telegram/context';
import { type ListPlace, listPlaceOn, toOrder } from '~/telegram/list-place';
import { toAction, toScreen } from '~/telegram/order-list';
import type { Pressed, TelegramPart } from '~/telegram/part';
import type { Screen, ScreenButton } from '~/telegram/screen';
import { readShopDetails } from '~/workflows/messages/shop-details';
import { readOrder } from '~/workflows/staff-orders/read/read-order';

import { orderNotFound } from './order';
import { printButton, receiptButton } from './receipt';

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
        TO_BE_PICKED_UP.includes(state);
    return [
        ...(canCancel
            ? [
                  toAction(
                      ActionCode.OrderCancel,
                      `${Sign.Cancelled} Bestelling annuleren…`,
                      number,
                  ),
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
        ...(name === '' ? [] : [fromPerson(name)]),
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
    return orMissing(
        async () => {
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
        },
        () => orderNotFound(number),
    );
}

const part: TelegramPart = {
    screens: [{ code: ScreenCode.OrderMore, open: showMore, role: Role.Staff }],
};

export default part;
