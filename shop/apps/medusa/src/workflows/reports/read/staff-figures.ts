import type { MedusaContainer } from '@medusajs/framework/types';
import { PAY_METHOD_NAMES, SOURCE_NAMES } from '@minomarkt/emails/lib/names';
import { timeOf } from '@minomarkt/shared/dates';
import type { ClockTime, Day } from '@minomarkt/shared/shapes/basics';
import type { ReportBlock, ReportView } from '@minomarkt/shared/shapes/report';
import {
    AmountPart,
    type OrderSource,
    OrderState,
} from '@minomarkt/shared/values/order';
import {
    countsAsOrder,
    TO_BE_PICKED_UP,
} from '@minomarkt/shared/values/order-steps';

import {
    comparisonBlock,
    type EarlierPeriod,
    earlierPeriods,
    type EarlierSold,
    sameTimeTitle,
} from './compare.ts';
import {
    addMoney,
    addMoneyToCount,
    type CountedOrder,
    type OrderWithMoney,
} from './money-facts.ts';
import {
    type OrderQuestion,
    OtherWay,
    readOrdersToCount,
    readReportOrders,
    ReportDate,
    type WayPaid,
} from './order-facts.ts';
import {
    daysOf,
    lengthOf,
    type Period,
    PeriodChoice,
    periodOf,
    type PeriodQuestion,
} from './period.ts';
import {
    barsBlock,
    buildReport,
    cents,
    count,
    DateName,
    day,
    type Figure,
    figure,
    figuresBlock,
    ORDER_CONTENTS,
    shortDayText,
    tableBlock,
    text,
    textBlock,
} from './view.ts';

export const FiguresBlock = {
    Origins: 'Herkomst',
    Outcome: 'Afhandeling',
    Ways: 'Bestelwaarde per betaalmethode',
} as const;

const HOURS_IN_DAY = 24;
const MOST_DAY_ROWS = 92;
const LETTERS_OF_MONTH = 7;

const WAITING: readonly OrderState[] = [
    OrderState.Received,
    OrderState.Preparing,
];

export const WAY_NAMES: Readonly<Record<WayPaid, string>> = {
    ...PAY_METHOD_NAMES,
    [OtherWay.Cash]: 'Betalen bij afhalen',
    [OtherWay.Nothing]: 'Niets betaald',
    [OtherWay.Other]: 'Andere betaalmethode',
};

const PERIOD_WORDS: Readonly<Record<PeriodChoice, string>> = {
    [PeriodChoice.Today]: 'voor vandaag',
    [PeriodChoice.Days7]: 'in de laatste 7 dagen',
    [PeriodChoice.Days30]: 'in de laatste 30 dagen',
    [PeriodChoice.Total]: 'in de bestelgeschiedenis',
    [PeriodChoice.Own]: 'in deze periode',
};

export interface FiguresOptions {
    readonly compared?: boolean;
    readonly now?: Date;
}

export interface Sold {
    readonly orders: number;
    readonly valueCents: number;
}

export interface Outcome {
    readonly cancelled: number;
    readonly cancelRequested: number;
    readonly notPickedUp: number;
    readonly notReadyTooLate: number;
    readonly pickedUp: number;
    readonly preparing: number;
    readonly ready: number;
    readonly readyTooLate: number;
    readonly received: number;
}

export interface StaffFigures extends Sold {
    readonly averageCents: number;
    readonly cashCents: number;
    readonly chargedBackCents: number;
    readonly days: ReadonlyMap<Day, Sold>;
    readonly dishes: readonly (readonly [name: string, pieces: number])[];
    readonly firstTime: ClockTime | null;
    readonly hours: readonly (readonly [hour: string, orders: number])[];
    readonly lastTime: ClockTime | null;
    readonly notes: number;
    readonly openCashCents: number;
    readonly openCents: number;
    readonly openOrders: number;
    readonly origins: readonly (readonly [OrderSource, number])[];
    readonly outcome: Outcome;
    readonly paidCents: number;
    readonly refundedCents: number;
    readonly totalOrders: number;
    readonly ways: readonly (readonly [WayPaid, Sold])[];
    readonly withoutTime: number;
}

function sum<Item>(
    items: readonly Item[],
    amountOf: (item: Item) => number,
): number {
    return items.reduce((total, item) => total + amountOf(item), 0);
}

type HourCount = StaffFigures['hours'][number];
type OriginCount = StaffFigures['origins'][number];
type PieceCount = StaffFigures['dishes'][number];
type WaySold = StaffFigures['ways'][number];

function byBusiest(
    [hour, number]: HourCount,
    [otherHour, other]: HourCount,
): number {
    return other - number || hour.localeCompare(otherHour);
}

function byMostPieces(
    [name, number]: PieceCount,
    [otherName, other]: PieceCount,
): number {
    return other - number || name.localeCompare(otherName, 'nl');
}

function byMostUsed(
    [origin, number]: OriginCount,
    [otherOrigin, other]: OriginCount,
): number {
    return (
        other - number ||
        SOURCE_NAMES[origin].localeCompare(SOURCE_NAMES[otherOrigin], 'nl')
    );
}

function byMostValue(
    [way, own]: WaySold,
    [otherWay, other]: WaySold,
): number {
    return (
        other.valueCents - own.valueCents ||
        WAY_NAMES[way].localeCompare(WAY_NAMES[otherWay], 'nl')
    );
}

function averageOf({ orders, valueCents }: Sold): number {
    return orders === 0 ? 0 : Math.round(valueCents / orders);
}

function sold(orders: readonly CountedOrder[]): Sold {
    return {
        orders: orders.length,
        valueCents: sum(orders, ({ facts }) => facts.valueCents),
    };
}

function hourText(startsAt: Date): string {
    const hour = Number(timeOf(startsAt).split(':')[0]);
    const clock = (value: number): string =>
        `${String(value % HOURS_IN_DAY).padStart(2, '0')}:00`;
    return `${clock(hour)} tot ${clock(hour + 1)}`;
}

function busiestHours(
    orders: readonly CountedOrder[],
): StaffFigures['hours'] {
    const perHour = Map.groupBy(
        orders.flatMap(({ pickup }) => pickup ?? []),
        ({ startsAt }) => hourText(startsAt),
    );
    return [...perHour]
        .map(([hour, own]) => [hour, own.length] as const)
        .toSorted(byBusiest);
}

function dishesOf(orders: readonly CountedOrder[]): StaffFigures['dishes'] {
    const pieces = new Map<string, number>();
    for (const { money } of orders) {
        for (const { amount, name, part } of money.lines) {
            if (part === AmountPart.Goods && amount > 0) {
                pieces.set(name, (pieces.get(name) ?? 0) + amount);
            }
        }
    }
    return [...pieces].toSorted(byMostPieces);
}

function outcomeOf(orders: readonly CountedOrder[], now: Date): Outcome {
    const inState = (...states: readonly OrderState[]): CountedOrder[] =>
        orders.filter(({ record }) => states.includes(record.state));
    const isLate = ({ pickup }: CountedOrder): boolean =>
        pickup !== null && pickup.endsAt < now;
    const ready = inState(OrderState.Ready);
    const readyTooLate = ready.filter(isLate).length;
    return {
        cancelled: inState(OrderState.Cancelled).length,
        cancelRequested: inState(OrderState.CancelRequested).length,
        notPickedUp: inState(OrderState.NotPickedUp).length,
        notReadyTooLate: inState(...WAITING).filter(isLate).length,
        pickedUp: inState(OrderState.PickedUp).length,
        preparing: inState(OrderState.Preparing).length,
        ready: ready.length - readyTooLate,
        readyTooLate,
        received: inState(OrderState.Received).length,
    };
}

export function addUpFigures(
    orders: readonly CountedOrder[],
    now: Date,
): StaffFigures {
    const counting = orders.filter(({ facts, record }) =>
        countsAsOrder(record.state, facts.isRefunded),
    );
    const total = sold(counting);
    const times = counting
        .flatMap(({ pickup }) => (pickup ? timeOf(pickup.startsAt) : []))
        .toSorted();
    const perDay = Map.groupBy(
        counting.filter(({ pickup }) => pickup !== null),
        ({ pickup }) => pickup?.day ?? '',
    );
    const perOrigin = Map.groupBy(counting, ({ origin }) => origin);
    const perWay = Map.groupBy(counting, ({ facts }) => facts.way);
    return {
        ...total,
        averageCents: averageOf(total),
        cashCents: sum(orders, ({ facts }) => facts.cashCents),
        chargedBackCents: sum(orders, ({ facts }) => facts.chargedBackCents),
        days: new Map([...perDay].map(([key, own]) => [key, sold(own)])),
        dishes: dishesOf(counting),
        firstTime: times[0] ?? null,
        hours: busiestHours(counting),
        lastTime: times.at(-1) ?? null,
        notes: orders.filter(({ hasNote }) => hasNote).length,
        openCashCents: sum(
            orders.filter(({ facts }) => facts.way === OtherWay.Cash),
            ({ facts }) => facts.openCents,
        ),
        openCents: sum(orders, ({ facts }) => facts.openCents),
        openOrders: orders.filter(({ record }) =>
            TO_BE_PICKED_UP.includes(record.state),
        ).length,
        origins: [...perOrigin]
            .map(([origin, own]) => [origin, own.length] as const)
            .toSorted(byMostUsed),
        outcome: outcomeOf(orders, now),
        paidCents: sum(orders, ({ facts }) => facts.paidCents),
        refundedCents: sum(orders, ({ facts }) => facts.refundedCents),
        totalOrders: orders.length,
        ways: [...perWay]
            .map(([way, own]) => [way, sold(own)] as const)
            .toSorted(byMostValue),
        withoutTime: orders.filter(({ pickup }) => pickup === null).length,
    };
}

function addSold(one: Sold, other: Sold): Sold {
    return {
        orders: one.orders + other.orders,
        valueCents: one.valueCents + other.valueCents,
    };
}

function joinOn<Key, Value>(
    lists: readonly Iterable<readonly [Key, Value]>[],
    add: (one: Value, other: Value) => Value,
): Map<Key, Value> {
    const joined = new Map<Key, Value>();
    for (const [key, value] of lists.flatMap((list) => [...list])) {
        const known = joined.get(key);
        joined.set(key, known === undefined ? value : add(known, value));
    }
    return joined;
}

export function joinFigures(parts: readonly StaffFigures[]): StaffFigures {
    const total = (amountOf: (part: StaffFigures) => number): number =>
        sum(parts, amountOf);
    const ofOutcome = (kind: keyof Outcome): number =>
        total(({ outcome }) => outcome[kind]);
    const plus = (one: number, other: number): number => one + other;
    const soldInAll: Sold = {
        orders: total(({ orders }) => orders),
        valueCents: total(({ valueCents }) => valueCents),
    };
    const times = parts
        .flatMap(({ firstTime, lastTime }) => [firstTime, lastTime])
        .filter((time) => time !== null)
        .toSorted();
    return {
        ...soldInAll,
        averageCents: averageOf(soldInAll),
        cashCents: total(({ cashCents }) => cashCents),
        chargedBackCents: total(({ chargedBackCents }) => chargedBackCents),
        days: joinOn(
            parts.map(({ days }) => days),
            addSold,
        ),
        dishes: [
            ...joinOn(
                parts.map(({ dishes }) => dishes),
                plus,
            ),
        ].toSorted(byMostPieces),
        firstTime: times[0] ?? null,
        hours: [
            ...joinOn(
                parts.map(({ hours }) => hours),
                plus,
            ),
        ].toSorted(byBusiest),
        lastTime: times.at(-1) ?? null,
        notes: total(({ notes }) => notes),
        openCashCents: total(({ openCashCents }) => openCashCents),
        openCents: total(({ openCents }) => openCents),
        openOrders: total(({ openOrders }) => openOrders),
        origins: [
            ...joinOn(
                parts.map(({ origins }) => origins),
                plus,
            ),
        ].toSorted(byMostUsed),
        outcome: {
            cancelled: ofOutcome('cancelled'),
            cancelRequested: ofOutcome('cancelRequested'),
            notPickedUp: ofOutcome('notPickedUp'),
            notReadyTooLate: ofOutcome('notReadyTooLate'),
            pickedUp: ofOutcome('pickedUp'),
            preparing: ofOutcome('preparing'),
            ready: ofOutcome('ready'),
            readyTooLate: ofOutcome('readyTooLate'),
            received: ofOutcome('received'),
        },
        paidCents: total(({ paidCents }) => paidCents),
        refundedCents: total(({ refundedCents }) => refundedCents),
        totalOrders: total(({ totalOrders }) => totalOrders),
        ways: [
            ...joinOn(
                parts.map(({ ways }) => ways),
                addSold,
            ),
        ].toSorted(byMostValue),
        withoutTime: total(({ withoutTime }) => withoutTime),
    };
}

export async function readOrdersWithMoney(
    scope: MedusaContainer,
    question: OrderQuestion,
): Promise<OrderWithMoney[]> {
    const orders: OrderWithMoney[] = [];
    for await (const turn of readReportOrders(scope, question)) {
        orders.push(...(await addMoney(scope, turn)));
    }
    return orders;
}

export async function readFigures(
    scope: MedusaContainer,
    period: Period | null,
    now: Date,
    placedBefore: Date | null = null,
): Promise<StaffFigures> {
    const turns = readOrdersToCount(scope, {
        date: ReportDate.PickupDay,
        period,
        placedBefore,
    });
    const parts: StaffFigures[] = [];
    for await (const turn of turns) {
        parts.push(addUpFigures(await addMoneyToCount(scope, turn), now));
    }
    return joinFigures(parts);
}

export async function readComparison(
    scope: MedusaContainer,
    title: string,
    current: Sold,
    earlier: readonly EarlierPeriod[],
    now: Date,
): Promise<ReportBlock[]> {
    const sold = await Promise.all(
        earlier.map(
            async ({ label, period, placedBefore }): Promise<EarlierSold> => ({
                label,
                sold: await readFigures(scope, period, now, placedBefore),
            }),
        ),
    );
    return sold.length === 0 ? [] : [comparisonBlock(title, current, sold)];
}

export function salesBlock(figures: StaffFigures): ReportBlock {
    return figuresBlock('Verkoop', [
        figure('Bestelwaarde', cents(figures.valueCents)),
        figure('Bestellingen', count(figures.orders)),
        figure('Totaal, ook geannuleerd', count(figures.totalOrders)),
        figure('Gemiddeld per bestelling', cents(figures.averageCents)),
        figure('Betaald', cents(figures.paidCents)),
        figure('Terugbetaald', cents(figures.refundedCents)),
        ...(figures.chargedBackCents === 0
            ? []
            : [
                  figure(
                      'Teruggehaald door de bank',
                      cents(figures.chargedBackCents),
                  ),
              ]),
        figure('Nog te ontvangen', cents(figures.openCents)),
        ...(figures.withoutTime === 0
            ? []
            : [
                  figure(
                      'Bestellingen zonder afhaaltijd',
                      count(figures.withoutTime),
                  ),
              ]),
    ]);
}

export function outcomeBlock({ outcome }: StaffFigures): ReportBlock {
    return figuresBlock(FiguresBlock.Outcome, [
        figure('Nieuw', count(outcome.received)),
        figure('In voorbereiding', count(outcome.preparing)),
        figure('Klaar voor afhalen', count(outcome.ready)),
        figure('Klaar, afhaaltijd voorbij', count(outcome.readyTooLate)),
        figure(
            'Nog niet klaar, afhaaltijd voorbij',
            count(outcome.notReadyTooLate),
        ),
        figure('Opgehaald', count(outcome.pickedUp)),
        figure('Niet opgehaald', count(outcome.notPickedUp)),
        ...(outcome.cancelRequested === 0
            ? []
            : [
                  figure(
                      'Annulering aangevraagd',
                      count(outcome.cancelRequested),
                  ),
              ]),
        figure('Geannuleerd', count(outcome.cancelled)),
    ]);
}

export function hoursBlock(
    { hours }: StaffFigures,
    most: number = hours.length,
): ReportBlock {
    return barsBlock(
        'Drukste uren',
        hours
            .slice(0, most)
            .map(([label, orders]) => ({ label, value: count(orders) })),
    );
}

export function dishesBlock(
    { dishes }: StaffFigures,
    most: number = dishes.length,
): ReportBlock {
    return tableBlock(
        'Meest bestelde gerechten',
        ['Gerecht', 'Aantal'],
        dishes
            .slice(0, most)
            .map(([name, pieces]) => [text(name), count(pieces)]),
    );
}

export function waysBlock({ ways }: StaffFigures): ReportBlock {
    return tableBlock(
        FiguresBlock.Ways,
        ['Betaalmethode', 'Bestellingen', 'Bestelwaarde'],
        ways.map(([way, { orders, valueCents }]) => [
            text(WAY_NAMES[way]),
            count(orders),
            cents(valueCents),
        ]),
    );
}

export function originsBlock({ origins }: StaffFigures): ReportBlock {
    return tableBlock(
        FiguresBlock.Origins,
        ['Waar vandaan', 'Bestellingen'],
        origins.map(([origin, orders]) => [
            text(SOURCE_NAMES[origin]),
            count(orders),
        ]),
    );
}

export function notesFigure(notes: number): Figure {
    return figure('Met een opmerking', count(notes));
}

function timesBlock({
    firstTime,
    lastTime,
    notes,
}: StaffFigures): ReportBlock {
    return figuresBlock('Afhalen', [
        figure(
            'Eerste afhaaltijd',
            firstTime === null ? null : text(firstTime),
        ),
        figure('Laatste afhaaltijd', lastTime === null ? null : text(lastTime)),
        notesFigure(notes),
    ]);
}

export function cashFigures({
    cashCents,
    openCashCents,
}: StaffFigures): Figure[] {
    return [
        figure('Contant ontvangen, na terugbetalingen', cents(cashCents)),
        figure('Nog contant te ontvangen', cents(openCashCents)),
    ];
}

function shownDays(
    { days }: StaffFigures,
    period: Period | null,
): Period | null {
    if (period !== null) {
        return period;
    }
    const known = [...days.keys()].toSorted();
    const [from] = known;
    const to = known.at(-1);
    return from === undefined || to === undefined ? null : { from, to };
}

function daysBlock(
    figures: StaffFigures,
    period: Period | null,
): ReportBlock[] {
    const shown = shownDays(figures, period);
    if (shown === null || lengthOf(shown) === 1) {
        return [];
    }
    const none: Sold = { orders: 0, valueCents: 0 };
    const all = daysOf(shown).map(
        (key) => [key, figures.days.get(key) ?? none] as const,
    );
    if (all.length <= MOST_DAY_ROWS) {
        return [
            tableBlock(
                'Per dag',
                ['Afhaaldag', 'Bestellingen', 'Bestelwaarde'],
                all.map(([key, { orders, valueCents }]) => [
                    day(key),
                    count(orders),
                    cents(valueCents),
                ]),
            ),
        ];
    }
    const months = Map.groupBy(all, ([key]) => key.slice(0, LETTERS_OF_MONTH));
    return [
        tableBlock(
            'Per maand',
            ['Maand', 'Bestellingen', 'Bestelwaarde'],
            [...months].map(([month, own]) => [
                text(shortDayText(`${month}-01`).replace(/^\d+ /, '')),
                count(sum(own, ([, { orders }]) => orders)),
                cents(sum(own, ([, { valueCents }]) => valueCents)),
            ]),
        ),
    ];
}

function blocksOf(
    figures: StaffFigures,
    period: Period | null,
    comparison: readonly ReportBlock[],
): ReportBlock[] {
    return [
        salesBlock(figures),
        ...comparison,
        figuresBlock('Contant', cashFigures(figures)),
        outcomeBlock(figures),
        timesBlock(figures),
        hoursBlock(figures),
        dishesBlock(figures),
        ...daysBlock(figures, period),
        waysBlock(figures),
        originsBlock(figures),
    ];
}

function compare(
    scope: MedusaContainer,
    { choice }: PeriodQuestion,
    figures: StaffFigures,
    now: Date,
    period: Period | null,
): Promise<ReportBlock[]> {
    return readComparison(
        scope,
        choice === PeriodChoice.Today ? sameTimeTitle(now) : 'Vergelijking',
        figures,
        earlierPeriods(choice, period, now),
        now,
    );
}

export async function readStaffFigures(
    scope: MedusaContainer,
    question: PeriodQuestion,
    { compared = true, now = new Date() }: FiguresOptions = {},
): Promise<ReportView> {
    const period = periodOf(question, now);
    const figures = await readFigures(scope, period, now);
    const isEmpty = figures.totalOrders === 0;
    const nothing = `Er zijn geen bestellingen ${PERIOD_WORDS[question.choice]}.`;
    const comparison =
        isEmpty || !compared
            ? []
            : await compare(scope, question, figures, now, period);
    return buildReport({
        blocks: isEmpty
            ? [textBlock('Verkoop', nothing)]
            : blocksOf(figures, period, comparison),
        contents: ORDER_CONTENTS,
        date: DateName.PickupDay,
        madeAt: now,
        period,
        title: 'Verkoopcijfers',
    });
}
