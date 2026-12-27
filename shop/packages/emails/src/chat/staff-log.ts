import { Day, Moment } from '@minomarkt/shared/shapes/basics';
import { ChatTopic, MessageKind } from '@minomarkt/shared/values/message-kinds';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';
import * as z from 'zod';

import { ChatAudience, defineChatMessage } from '../define.ts';
import { dayText } from '../lib/dutch.ts';
import { always } from '../lib/useful.ts';
import { italic, writeHtml } from './markup.ts';
import { shortMomentText, Sign } from './texts.ts';

const shared = {
    at: Moment,
    person: z.string(),
    subject: z.string().nullable(),
    title: z.string().nullable(),
};

const StaffLogValues = z.discriminatedUnion('action', [
    z.object({
        ...shared,
        action: z.literal(StaffAction.AvailabilitySet),
        details: z.object({
            on: z.boolean().optional(),
            untilTomorrow: z.boolean().optional(),
        }),
    }),
    z.object({
        ...shared,
        action: z.literal(StaffAction.CouponMake),
        details: z.object({
            code: z.string().optional(),
            isNew: z.boolean().optional(),
        }),
    }),
    z.object({
        ...shared,
        action: z.literal(StaffAction.OrderMove),
        details: z.object({
            newStart: Moment.optional(),
            oldStart: Moment.optional(),
        }),
    }),
    z.object({
        ...shared,
        action: z.literal(StaffAction.PickupClose),
        details: z.object({ orders: z.int().nonnegative().optional() }),
    }),
    z.object({
        ...shared,
        action: z.literal(StaffAction.PickupReopen),
        details: z.object({}),
    }),
    z.object({
        ...shared,
        action: z.literal(StaffAction.PointsCorrect),
        details: z.object({ points: z.int().optional() }),
    }),
    z.object({
        ...shared,
        action: z.literal(StaffAction.SystemRefresh),
        details: z.object({}),
    }),
]);

type StaffLogValues = z.infer<typeof StaffLogValues>;

function availabilityText({
    details: { on, untilTomorrow },
    title,
}: Extract<
    StaffLogValues,
    { action: typeof StaffAction.AvailabilitySet }
>): string {
    const name = `‘${title ?? 'Een gerecht of keuze'}’`;
    if (on) {
        return `${Sign.On} ${name} staat weer aan op de website`;
    }
    return untilTomorrow
        ? `${Sign.Off} ${name} staat tot morgen uit op de website`
        : `${Sign.Off} ${name} staat uit op de website`;
}

function dayOfSubject(subject: string | null): string {
    const day = Day.safeParse(subject);
    return day.success ? ` op ${dayText(day.data)}` : '';
}

function textOf(values: StaffLogValues): string {
    switch (values.action) {
        case StaffAction.AvailabilitySet: {
            return availabilityText(values);
        }
        case StaffAction.CouponMake: {
            const { code, isNew } = values.details;
            return `${Sign.Coupon} Kortingscode ${code ?? ''} ${
                isNew === false ? 'gewijzigd' : 'aangemaakt'
            }`;
        }
        case StaffAction.OrderMove: {
            const { newStart, oldStart } = values.details;
            const from = oldStart ? ` van ${shortMomentText(oldStart)}` : '';
            const to = newStart ? ` naar ${shortMomentText(newStart)}` : '';
            const name = values.title ? ` ${values.title}` : '';
            return `${Sign.Calendar} Bestelling${name} verzet${from}${to}`;
        }
        case StaffAction.PickupClose: {
            return `${Sign.Locked} Afhalen gesloten${dayOfSubject(values.subject)}`;
        }
        case StaffAction.PickupReopen: {
            return `${Sign.Calendar} Afhalen weer open${dayOfSubject(values.subject)}`;
        }
        case StaffAction.PointsCorrect: {
            const { points = 0 } = values.details;
            return `${Sign.Points} Mino Punten gecorrigeerd: ${points > 0 ? '+' : ''}${points}`;
        }
        case StaffAction.SystemRefresh: {
            return `${Sign.Sweep} De cache van de website is geleegd`;
        }
    }
}

export const staffLog = defineChatMessage({
    audience: ChatAudience.Groups,
    buttons: () => [],
    isProtected: false,
    isSilent: true,
    isStillUseful: always,
    kind: MessageKind.StaffLog,
    label: 'Regel in het onderwerp Log',
    startsOn: true,
    text: (values) =>
        writeHtml([
            {
                lines: [
                    [
                        textOf(values),
                        italic(
                            ` · ${values.person} · ${shortMomentText(values.at)}`,
                        ),
                    ],
                ],
            },
        ]),
    topic: ChatTopic.Log,
    values: StaffLogValues,
});
