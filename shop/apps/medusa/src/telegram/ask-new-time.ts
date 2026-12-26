import { ActionCode, ScreenCode } from '@minomarkt/emails/chat/buttons';
import {
    ButtonText,
    shortDayText,
    Sign,
} from '@minomarkt/emails/chat/texts';
import { momentOf } from '@minomarkt/shared/dates';
import type { ClockTime, Day } from '@minomarkt/shared/shapes/basics';
import type { OrderInShort } from '@minomarkt/shared/shapes/order';
import { PickupTimeState } from '@minomarkt/shared/values/order';
import { Channel, Role } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { NOT_PICKED_UP_YET } from '../workflows/orders/move-order.ts';
import { askToMove } from '../workflows/staff-orders/move-with-question.ts';
import { findRecord } from '../workflows/staff-orders/read/find-record.ts';
import { readInShort } from '../workflows/staff-orders/read/order-in-short.ts';
import { readPickupDay } from '../workflows/staff-orders/read/pickup-days.ts';
import { requireLowestRole } from './access.ts';
import { HOME_BUTTON } from './answer.ts';
import { orQuestion, resultScreen } from './confirm.ts';
import type { ShopContext } from './context.ts';
import { toScreen } from './order-list.ts';
import type { Screen, ScreenButton } from './screen.ts';

const PICK_OTHER = 'Kies een andere tijd';

type MovableOrder = Pick<OrderInShort, 'id' | 'number' | 'pickup' | 'state'>;

export function toTimes(number: string, day: Day, text: string): ScreenButton {
    return toScreen(ScreenCode.FreeTimes, text, `${number}.${day}`);
}

export function cannotMove(number: string): Screen {
    return {
        back: [
            toScreen(ScreenCode.Order, ButtonText.Back, number),
            HOME_BUTTON,
        ],
        isPrivate: true,
        isProtected: true,
        sections: [
            {
                lines: [
                    `${Sign.Warning} Deze bestelling kan niet worden verzet.`,
                ],
            },
        ],
        sign: Sign.Time,
        title: `Afhaaltijd verzetten · #${number}`,
    };
}

export async function readMovable(
    { shop: { scope } }: ShopContext,
    number: string,
): Promise<MovableOrder | null> {
    const [order] = await readInShort(scope, [await findRecord(scope, number)]);
    return order && order.pickup && NOT_PICKED_UP_YET.includes(order.state)
        ? order
        : null;
}

export async function askNewTime(
    context: ShopContext,
    number: string,
    day: Day,
    start: ClockTime,
): Promise<Screen> {
    await requireLowestRole(
        context.shop,
        Role.Owner,
        ActionCode.OrderMove,
    );
    const order = await readMovable(context, number);
    if (order?.pickup == null) {
        return cannotMove(number);
    }
    const { person, scope } = context.shop;
    const { times } = await readPickupDay(scope, day, order.id);
    const time = times.find((one) => one.start === start);
    if (time === undefined) {
        return resultScreen(
            `${Sign.Warning} Op ${shortDayText(day)} om ${start} kan de klant niet afhalen.`,
            toTimes(number, day, PICK_OTHER),
        );
    }
    const isFull = time.state === PickupTimeState.Full;
    const { pickup, state } = order;
    const screen = await orQuestion(
        {
            action: StaffAction.OrderMove,
            code: ActionCode.OrderMove,
            look: {
                title: `Afhaaltijd van bestelling #${number} verzetten?`,
                yes: isFull ? 'Toch inplannen…' : `Ja, verzet naar ${start}`,
            },
        },
        () =>
            askToMove(scope, { channel: Channel.Telegram, person }, order.id, {
                pickup: { day, end: time.end, start },
                seenStart: momentOf(pickup.day, pickup.start).toISOString(),
                seenState: state,
            }),
    );
    return { ...screen, back: [toTimes(number, day, PICK_OTHER)] };
}
