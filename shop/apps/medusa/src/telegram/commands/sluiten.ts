import { ActionCode, ScreenCode } from '@minomarkt/emails/chat/buttons';
import { shortDayText, Sign } from '@minomarkt/emails/chat/texts';
import { ProblemCode } from '@minomarkt/shared/problems';
import {
    type Day,
    LONGEST_SHORT_REASON,
} from '@minomarkt/shared/shapes/basics';
import { Channel, Role } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { readProblem } from '../../lib/problem.ts';
import {
    askToClose,
    carryOutClosing,
    ClosingReason,
} from '../../workflows/staff-orders/confirm-day.ts';
import { readPickupDay } from '../../workflows/staff-orders/read/pickup-days.ts';
import { requireLowestRole } from '../access.ts';
import { orQuestion, resultScreen } from '../confirm.ts';
import type { ShopContext } from '../context.ts';
import { readDay } from '../forms/values.ts';
import { toScreen, wordsOf } from '../order-list.ts';
import type { TelegramPart } from '../part.ts';
import type { Screen, ScreenButton } from '../screen.ts';
import { closingText, pressedDay } from '../screens/closed-day.ts';
import { usageScreen } from '../usage.ts';

export const CLOSE_EXAMPLE = '/sluiten 2026-12-24 reden';

function toOrders(day: Day): ScreenButton {
    return toScreen(ScreenCode.ClosedDayOrders, 'Betrokken bestellingen', day);
}

async function closedAlready(
    { shop: { scope } }: ShopContext,
    day: Day,
): Promise<Screen> {
    const { closing } = await readPickupDay(scope, day);
    return {
        ...resultScreen('', toOrders(day)),
        sections: [
            {
                lines: [
                    `${Sign.Calendar} ${shortDayText(day)} is al gesloten voor afhalen.`,
                    ...(closing === null
                        ? []
                        : [closingText(closing)]),
                ],
            },
        ],
    };
}

async function askClosing(
    context: ShopContext,
    day: Day,
    reason: string,
): Promise<Screen> {
    const { shop } = context;
    await requireLowestRole(shop, Role.Owner, ActionCode.PickupClose);
    const { person, scope } = shop;
    const name = shortDayText(day);
    try {
        return await orQuestion(
            {
                action: StaffAction.PickupClose,
                code: ActionCode.PickupClose,
                look: {
                    no: '‹ Nee, terug',
                    title: `Afhalen sluiten op ${name}?`,
                    yes: `Ja, sluit ${name}`,
                },
            },
            () =>
                askToClose(
                    scope,
                    { channel: Channel.Telegram, person },
                    day,
                    reason,
                ),
        );
    } catch (error) {
        if (readProblem(error)?.code !== ProblemCode.AlreadyDone) {
            throw error;
        }
        return closedAlready(context, day);
    }
}

async function openCommand(context: ShopContext): Promise<Screen> {
    const [dayWord = '', ...reasonWords] = wordsOf(context).split(/\s+/);
    const day = readDay(dayWord, new Date());
    if (day === null) {
        return usageScreen(
            'Begin met de datum. Een reden mag je erachter zetten.',
            CLOSE_EXAMPLE,
        );
    }
    const reason = ClosingReason.safeParse(reasonWords.join(' '));
    return reason.success
        ? askClosing(context, day, reason.data)
        : usageScreen(
              `Een reden heeft hoogstens ${LONGEST_SHORT_REASON} tekens.`,
              CLOSE_EXAMPLE,
          );
}

async function close(
    { shop: { person, scope } }: ShopContext,
    content: unknown,
): Promise<Screen> {
    const { day } = await carryOutClosing(
        scope,
        { channel: Channel.Telegram, person },
        content,
    );
    return resultScreen(
        `${Sign.Calendar} Op ${shortDayText(day)} is afhalen gesloten. Klanten kunnen die datum niet kiezen.`,
        toOrders(day),
    );
}

const part: TelegramPart = {
    actions: [
        {
            afterConfirming: {
                action: StaffAction.PickupClose,
                carryOut: close,
            },
            code: ActionCode.PickupClose,
            start: (context, pressed) =>
                askClosing(context, pressedDay(pressed), ''),
        },
    ],
    command: { name: 'sluiten', open: openCommand },
};

export default part;
