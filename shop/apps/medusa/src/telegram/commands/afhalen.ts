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
    Sign,
} from '@minomarkt/emails/chat/texts';
import { worthOfPoints } from '@minomarkt/money';
import { amountText } from '@minomarkt/shared/amounts';
import { addDays } from '@minomarkt/shared/dates';
import type { PickupSettings } from '@minomarkt/shared/settings/pickup';
import type { PointsSettings } from '@minomarkt/shared/settings/points';
import { Day } from '@minomarkt/shared/shapes/basics';
import type { PickupDay, PickupTime } from '@minomarkt/shared/shapes/pickup';
import { Role } from '@minomarkt/shared/values/people';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import { readSettings } from '~/modules/system/settings/read';
import {
    type PlannedDay,
    readClosings,
    readPickupDay,
} from '~/workflows/staff-orders/read/pickup-days';
import { HOME_BUTTON, withNotice } from '../answer.ts';
import type { ShopContext } from '../context.ts';
import { readDay } from '../forms/values.ts';
import { toScreen, wordsOf } from '../order-list.ts';
import type { Pressed, TelegramPart } from '../part.ts';
import {
    PAGE_SIZE,
    pageOf,
    type Screen,
    type ScreenButton,
} from '../screen.ts';
import { shortenName } from '../screens/availability-item.ts';
import {
    closingText,
    type Viewer,
    viewerOf,
} from '../screens/closed-day.ts';
import { CLOSE_EXAMPLE } from './sluiten.ts';

const RATE = new Intl.NumberFormat('nl-NL');

export interface PickupFacts {
    readonly day: PickupDay;
    readonly pickup: PickupSettings;
    readonly planned: readonly PlannedDay[];
    readonly points: PointsSettings;
}

function timeLine({ end, places, start }: PickupTime): string {
    const free = places === null ? 0 : places.maximum - places.taken;
    return `${start}–${end} · ${
        places === null || free <= 0
            ? 'vol'
            : `${free} van de ${places.maximum} plaatsen vrij`
    }`;
}

function dayLines(
    { closes, closing, opens }: PickupDay,
    times: readonly PickupTime[],
): Line[] {
    if (closing !== null) {
        return [`${Sign.Calendar} ${closingText(closing)}`];
    }
    if (opens === null || closes === null) {
        return [`${Sign.Locked} Afhalen is op deze dag gesloten.`];
    }
    return [
        [`${Sign.Time} Afhalen `, bold(`${opens}–${closes}`)],
        ...(times.length === 0
            ? ['Er zijn geen afhaalmomenten meer te kiezen op deze dag.']
            : times.map(timeLine)),
    ];
}

function plannedLine({
    closed,
    closes,
    day,
    opens,
    person,
    reason,
}: PlannedDay): string {
    const what = closed
        ? closingText({ person, reason })
        : [
              `${opens}–${closes}`,
              'vaste uitzondering',
              ...(reason === '' ? [] : [reason]),
              ...(person === null ? [] : [`door ${person.name}`]),
          ].join(' · ');
    return `${Sign.Calendar} ${shortDayText(day)} · ${what}`;
}

function closingsSection(
    planned: readonly PlannedDay[],
    isOwner: boolean,
): Section {
    const lines: Line[] =
        planned.length === 0
            ? ['Er staan geen extra sluitingen gepland.']
            : planned.map(plannedLine);
    return {
        heading: 'Sluitingen',
        lines: [
            ...lines,
            ...(isOwner
                ? [
                      [
                          'Wil je afhalen op een andere datum sluiten? Stuur bijvoorbeeld ',
                          code(CLOSE_EXAMPLE),
                      ],
                  ]
                : []),
        ],
    };
}

function howItWorks({ pickup, points }: PickupFacts): Section {
    const { daysAhead, leadMinutes, ordersPerSlot, slotMinutes } = pickup;
    const { earnRate, enabled, minimumPoints, pointValueHundredths } = points;
    return {
        foldsOut: true,
        heading: 'Hoe afhalen op de website werkt',
        lines: [
            `Een afhaalmoment duurt ${slotMinutes} minuten. Er passen maximaal ${ordersPerSlot} bestellingen in.`,
            `Klanten moeten minstens ${leadMinutes} minuten voor het afhaalmoment bestellen.`,
            `De website toont afhaalmomenten tot ${daysAhead} dagen vooruit.`,
            ...(enabled
                ? [
                      `Spaarregels: ${RATE.format(earnRate)} punt per €1 · 1 punt = ${amountText(worthOfPoints(1, pointValueHundredths))} · inwisselen vanaf ${minimumPoints} punten`,
                  ]
                : []),
            [
                italic(
                    'Deze instellingen wijzig je in het dashboard, bij Instellingen.',
                ),
            ],
        ],
    };
}

function toDay(day: Day, text: string): ScreenButton {
    return toScreen(ScreenCode.PickupDay, text, day);
}

export function pickupScreen(
    facts: PickupFacts,
    { isOwner, today }: Viewer,
    wanted: number,
): Screen {
    const { day: shown, pickup, planned } = facts;
    const { closed, closing, day, times } = shown;
    const { items, page, total } = pageOf(times, wanted);
    const soon = planned.slice(0, PAGE_SIZE);
    const closedDays = new Set([
        ...soon.filter((one) => one.closed).map((one) => one.day),
        ...(closing === null ? [] : [day]),
    ]);
    return {
        back: [
            HOME_BUTTON,
            toScreen(
                ScreenCode.PickupDay,
                `${Sign.Refresh} ${ButtonText.Refresh}`,
                day,
                page,
            ),
        ],
        isPrivate: true,
        isProtected: true,
        items: [...closedDays].map((one) =>
            toScreen(
                ScreenCode.ClosedDayOrders,
                `Betrokken bestellingen · ${shortDayText(one)}`,
                one,
            ),
        ),
        pages: { code: ScreenCode.PickupDay, page, subject: day, total },
        rows: [
            [
                ...(day > today
                    ? [toDay(addDays(day, -1), '‹ Vorige dag')]
                    : []),
                ...(day < addDays(today, pickup.daysAhead - 1)
                    ? [toDay(addDays(day, 1), 'Volgende dag ›')]
                    : []),
            ],
            [
                toScreen(
                    ScreenCode.Preorders,
                    `${Sign.Preorder} Voorbestellingen`,
                ),
                ...(isOwner && !closed
                    ? [
                          {
                              data: writeButton({
                                  code: ActionCode.PickupClose,
                                  kind: ButtonKind.Action,
                                  subject: day,
                              }),
                              text: `${Sign.Calendar} Deze dag sluiten…`,
                          },
                      ]
                    : []),
            ],
        ],
        sections: [
            { heading: shortDayText(day), lines: dayLines(shown, items) },
            closingsSection(soon, isOwner),
            howItWorks(facts),
        ],
        sign: Sign.Time,
        title: 'Afhaaltijden en sluitingen',
    };
}

function otherDayText(typed: string, asked: Day | null): string | null {
    if (asked !== null) {
        return `Klanten kunnen niet bestellen voor ${shortDayText(asked)}. Je ziet vandaag.`;
    }
    return typed === ''
        ? null
        : `Ik begrijp de datum ‘${shortenName(typed)}’ niet. Je ziet vandaag.`;
}

async function show(
    context: ShopContext,
    { page, subject }: Pressed,
    typed = '',
): Promise<Screen> {
    const { scope } = context.shop;
    const viewer = viewerOf(context);
    const { today } = viewer;
    const pickup = await readSettings(SettingGroup.Pickup);
    const asked = Day.safeParse(subject).data ?? null;
    const isOffered =
        asked !== null &&
        asked >= today &&
        asked < addDays(today, pickup.daysAhead);
    const [day, points, planned] = await Promise.all([
        readPickupDay(scope, isOffered ? asked : today),
        readSettings(SettingGroup.Points),
        readClosings(scope),
    ]);
    return withNotice(
        pickupScreen({ day, pickup, planned, points }, viewer, page),
        isOffered ? null : otherDayText(typed, asked),
    );
}

const part: TelegramPart = {
    command: {
        name: 'afhalen',
        open: (context) => {
            const words = wordsOf(context);
            const subject = readDay(words, new Date()) ?? '';
            return show(context, { page: 1, subject }, words);
        },
        screen: ScreenCode.PickupDay,
    },
    screens: [
        {
            code: ScreenCode.PickupDay,
            open: (context, pressed) => show(context, pressed),
            role: Role.Staff,
        },
    ],
};

export default part;
