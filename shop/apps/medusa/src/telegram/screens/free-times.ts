import {
    ActionCode,
    ButtonKind,
    ScreenCode,
    writeButton,
} from '@minomarkt/emails/chat/buttons';
import type { Section } from '@minomarkt/emails/chat/markup';
import {
    ButtonText,
    shortDayText,
    Sign,
} from '@minomarkt/emails/chat/texts';
import { pickupText } from '@minomarkt/emails/lib/dutch';
import { addDays, dayOf, timeOf } from '@minomarkt/shared/dates';
import { ProblemCode } from '@minomarkt/shared/problems';
import { Day } from '@minomarkt/shared/shapes/basics';
import type { OrderInShort } from '@minomarkt/shared/shapes/order';
import type { PickupTime } from '@minomarkt/shared/shapes/pickup';
import { Channel, Role } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { throwProblem } from '~/lib/problem';
import { carryOutMove } from '~/workflows/staff-orders/move-with-question';
import { findRecord } from '~/workflows/staff-orders/read/find-record';
import { readFreeTimes } from '~/workflows/staff-orders/read/pickup-days';
import { openPersonal, requireLowestRole } from '../access.ts';
import { withNotice } from '../answer.ts';
import {
    askNewTime,
    cannotMove,
    readMovable,
    toTimes,
} from '../ask-new-time.ts';
import { orQuestion, resultScreen } from '../confirm.ts';
import type { ShopContext } from '../context.ts';
import { openForm } from '../forms/base.ts';
import { moveForm } from '../forms/move.ts';
import { toScreen } from '../order-list.ts';
import type { Pressed, TelegramPart } from '../part.ts';
import { pageOf, type Screen, type ScreenButton } from '../screen.ts';

const PER_ROW = 3;
const PER_PAGE = 2 * PER_ROW;
const IN_MS = 1000;

function toMove(number: string, text: string, startsAt?: string): ScreenButton {
    const start =
        startsAt === undefined ? '' : `.${Date.parse(startsAt) / IN_MS}`;
    return {
        data: writeButton({
            code: ActionCode.OrderMove,
            kind: ButtonKind.Action,
            subject: `${number}${start}`,
        }),
        text,
    };
}

export function freeTimesScreen(
    { number, pickup }: Pick<OrderInShort, 'number' | 'pickup'>,
    day: Day,
    free: readonly PickupTime[],
    today: Day,
    wanted: number,
): Screen {
    const choices = free.filter(
        ({ start }) => pickup?.day !== day || pickup.start !== start,
    );
    const { items, page, total } = pageOf(choices, wanted, PER_PAGE);
    const buttons = items.map(({ places, start, startsAt }) =>
        toMove(
            number,
            places === null
                ? start
                : `${start} · ${places.maximum - places.taken} vrij`,
            startsAt,
        ),
    );
    const subject = `${number}.${day}`;
    const sections: Section[] = [
        ...(pickup === null
            ? []
            : [{ lines: [`${Sign.Time} Nu: ${pickupText(pickup)}`] }]),
        {
            heading: shortDayText(day),
            lines: [
                choices.length === 0
                    ? 'Geen vrije afhaalmomenten op deze dag.'
                    : 'Kies een nieuw afhaalmoment.',
            ],
        },
    ];
    return {
        back: [
            toScreen(ScreenCode.OrderMore, ButtonText.Back, number),
            toScreen(
                ScreenCode.FreeTimes,
                `${Sign.Refresh} ${ButtonText.Refresh}`,
                subject,
                page,
            ),
        ],
        isPrivate: true,
        isProtected: true,
        pages: { code: ScreenCode.FreeTimes, page, subject, total },
        rows: [
            [
                ...(day > today
                    ? [toTimes(number, addDays(day, -1), '‹ Vorige dag')]
                    : []),
                toMove(number, 'Zelf typen…'),
                toTimes(number, addDays(day, 1), 'Volgende dag ›'),
            ],
            buttons.slice(0, PER_ROW),
            buttons.slice(PER_ROW),
        ],
        sections,
        sign: Sign.Time,
        title: `Afhaaltijd verzetten · #${number}`,
    };
}

export async function showFreeTimes(
    context: ShopContext,
    { page, subject }: Pressed,
): Promise<Screen> {
    const [number = '', wanted] = subject.split('.');
    const order = await readMovable(context, number);
    if (order === null) {
        return cannotMove(number);
    }
    const { shop } = context;
    await openPersonal(shop, ScreenCode.FreeTimes, order.id);
    const today = dayOf(new Date());
    const asked = Day.safeParse(wanted);
    const day = asked.success && asked.data > today ? asked.data : today;
    return withNotice(
        freeTimesScreen(
            order,
            day,
            await readFreeTimes(shop.scope, day, order.id),
            today,
            page,
        ),
        asked.success && asked.data < today
            ? `${shortDayText(asked.data)} is al voorbij. Je ziet vandaag.`
            : null,
    );
}

async function startMoving(
    context: ShopContext,
    { subject }: Pressed,
): Promise<Screen | null> {
    const [number = '', seconds] = subject.split('.');
    if (seconds === undefined) {
        await requireLowestRole(
            context.shop,
            Role.Owner,
            ActionCode.OrderMove,
        );
        await findRecord(context.shop.scope, number);
        return openForm(context, moveForm, number);
    }
    const startsAt = new Date(Number(seconds) * IN_MS);
    if (Number.isNaN(startsAt.getTime())) {
        return throwProblem(ProblemCode.NotFound, {});
    }
    return askNewTime(context, number, dayOf(startsAt), timeOf(startsAt));
}

async function carryOut(
    { shop: { person, scope } }: ShopContext,
    content: unknown,
): Promise<Screen> {
    return orQuestion(
        {
            action: StaffAction.OrderMove,
            code: ActionCode.OrderMove,
            look: {
                title: 'Toch inplannen?',
                yes: 'Ja, toch inplannen',
            },
        },
        async () => {
            const { orderId, pickup } = await carryOutMove(
                scope,
                { channel: Channel.Telegram, person },
                content,
            );
            const { visible_number: number } = await findRecord(
                scope,
                orderId,
            );
            return resultScreen(
                `${Sign.Success} Bestelling #${number} is verzet naar ${pickupText(pickup)}. Geef de nieuwe tijd zelf door aan de klant.`,
                toScreen(
                    ScreenCode.Order,
                    `Bestelling #${number}`,
                    String(number),
                ),
            );
        },
    );
}

const part: TelegramPart = {
    actions: [
        {
            afterConfirming: { action: StaffAction.OrderMove, carryOut },
            code: ActionCode.OrderMove,
            start: startMoving,
        },
    ],
    forms: [moveForm],
    screens: [
        { code: ScreenCode.FreeTimes, open: showFreeTimes, role: Role.Owner },
    ],
};

export default part;
