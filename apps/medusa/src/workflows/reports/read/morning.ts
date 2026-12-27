import type { MedusaContainer } from '@medusajs/framework/types';
import { addMinutes, dayOf, timeOf } from '@minomarkt/shared/dates';
import { shortDayText } from '@minomarkt/shared/format';
import type { Day } from '@minomarkt/shared/shapes/basics';
import type { ReportBlock, ReportView } from '@minomarkt/shared/shapes/report';
import { TO_BE_PICKED_UP } from '@minomarkt/shared/values/order-steps';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import { PICKUP_MODULE } from '~/modules/pickup/index';
import type { PickupService } from '~/modules/pickup/service';
import { openHoursOf } from '~/modules/pickup/times';
import { readSettings } from '~/modules/system/settings/read';
import { readAvailability } from '~/workflows/catalogue/read/read-availability';

import { atSameTime, sameTimeTitle, wholeDaysBefore } from './compare.ts';
import type { CountedOrder } from './money-facts.ts';
import { ReportDate } from './order-facts.ts';
import type { Period } from './period.ts';
import {
    addUpFigures,
    hoursBlock,
    notesFigure,
    readComparison,
    readCountedOrders,
} from './staff-figures.ts';
import {
    buildReport,
    cents,
    count,
    DateName,
    figure,
    figuresBlock,
    ORDER_CONTENTS,
    text,
    textBlock,
} from './view.ts';

const COMING_MINUTES = 120;
const MOST_COMING = 3;
const MOST_HOURS = 3;
const MOST_OFF = 15;
const OFF_REMINDER =
    'Controleer of deze gerechten en keuzes ook op Thuisbezorgd uitstaan.';

async function pickupBlock(
    scope: MedusaContainer,
    today: Day,
): Promise<ReportBlock> {
    const [hours, otherDays] = await Promise.all([
        readSettings(SettingGroup.Hours),
        scope
            .resolve<PickupService>(PICKUP_MODULE)
            .listPickupDays({ day: today }),
    ]);
    const open = openHoursOf(today, { hours, otherDays });
    const reason = otherDays[0]?.reason?.trim();
    const closed = `Vandaag is afhalen gesloten${reason ? `: ${reason}` : ''}`;
    return textBlock(
        'Afhalen vandaag',
        open === null
            ? closed
            : `Afhalen kan vandaag tussen ${open.opens} en ${open.closes}.`,
    );
}

async function ordersBlocks(
    scope: MedusaContainer,
    orders: readonly CountedOrder[],
    period: Period,
    now: Date,
): Promise<ReportBlock[]> {
    const figures = addUpFigures(orders, now);
    if (figures.orders === 0) {
        return [
            textBlock('Bestellingen', 'Nog geen bestellingen voor vandaag.'),
        ];
    }
    return [
        figuresBlock('Bestellingen', [
            figure('Bestellingen', count(figures.orders)),
            figure('Bestelwaarde', cents(figures.valueCents)),
            notesFigure(figures.notes),
        ]),
        ...(await readComparison(
            scope,
            sameTimeTitle(now),
            figures,
            atSameTime(wholeDaysBefore(period), now),
            now,
        )),
        hoursBlock(figures, MOST_HOURS),
    ];
}

function comingBlock(orders: readonly CountedOrder[], now: Date): ReportBlock {
    const until = addMinutes(now, COMING_MINUTES);
    const coming = orders
        .flatMap(({ pickup, record }) =>
            pickup !== null &&
            TO_BE_PICKED_UP.includes(record.state) &&
            pickup.startsAt >= now &&
            pickup.startsAt < until
                ? [{ number: record.visible_number, pickup }]
                : [],
        )
        .toSorted(
            (one, other) =>
                one.pickup.startsAt.getTime() -
                    other.pickup.startsAt.getTime() ||
                one.number - other.number,
        );
    return figuresBlock('Afhalen in de komende twee uur', [
        figure('Bestellingen', count(coming.length)),
        ...coming
            .slice(0, MOST_COMING)
            .map(({ number, pickup: { endsAt, startsAt } }) =>
                figure(
                    `#${number}`,
                    text(`${timeOf(startsAt)} tot ${timeOf(endsAt)}`),
                ),
            ),
    ]);
}

async function offBlock(scope: MedusaContainer): Promise<ReportBlock> {
    const { off } = await readAvailability(scope);
    const names = off.slice(0, MOST_OFF).map(({ name }) => name);
    const hidden = off.length - names.length;
    const list = [
        names.join(' · '),
        ...(hidden > 0 ? [`en ${hidden} meer`] : []),
    ].join(' ');
    return textBlock(
        'Niet te bestellen op de website',
        off.length === 0 ? 'Alles staat aan.' : `${list}. ${OFF_REMINDER}`,
    );
}

export async function readMorningReport(
    scope: MedusaContainer,
    now: Date = new Date(),
): Promise<ReportView> {
    const today = dayOf(now);
    const period = { from: today, to: today };
    const orders = await readCountedOrders(scope, {
        date: ReportDate.PickupDay,
        period,
        placedBefore: null,
    });
    const [pickup, figures, off] = await Promise.all([
        pickupBlock(scope, today),
        ordersBlocks(scope, orders, period, now),
        offBlock(scope),
    ]);
    return buildReport({
        blocks: [pickup, ...figures, comingBlock(orders, now), off],
        contents: ORDER_CONTENTS,
        date: DateName.PickupDay,
        madeAt: now,
        period,
        title: `Goedemorgen · ${shortDayText(today)}`,
    });
}
