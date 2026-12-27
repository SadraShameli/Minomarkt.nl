import type { MedusaContainer } from '@medusajs/framework/types';
import { dayOf } from '@minomarkt/shared/dates';
import { shortDayText } from '@minomarkt/shared/format';
import type { ReportBlock, ReportView } from '@minomarkt/shared/shapes/report';

import { wholeDaysBefore } from './compare.ts';
import type { Period } from './period.ts';
import {
    cashFigures,
    dishesBlock,
    hoursBlock,
    notesFigure,
    originsBlock,
    outcomeBlock,
    readComparison,
    readFigures,
    salesBlock,
    type StaffFigures,
    waysBlock,
} from './staff-figures.ts';
import {
    buildReport,
    count,
    DateName,
    figure,
    figuresBlock,
    ORDER_CONTENTS,
    textBlock,
} from './view.ts';

const MOST_HOURS = 3;
const MOST_DISHES = 3;
const NO_ORDERS =
    'Er waren vandaag geen bestellingen om in dit rapport op te nemen.';

async function dayBlocks(
    scope: MedusaContainer,
    figures: StaffFigures,
    period: Period,
    now: Date,
): Promise<ReportBlock[]> {
    return [
        salesBlock(figures),
        ...(await readComparison(
            scope,
            'Vergelijking',
            figures,
            wholeDaysBefore(period),
            now,
        )),
        outcomeBlock(figures),
        hoursBlock(figures, MOST_HOURS),
        figuresBlock('Opmerkingen', [notesFigure(figures.notes)]),
        figuresBlock('Afsluiten', [
            ...cashFigures(figures),
            figure(
                'Bestellingen die nog open staan',
                count(figures.openOrders),
            ),
        ]),
        dishesBlock(figures, MOST_DISHES),
        waysBlock(figures),
        originsBlock(figures),
    ];
}

export async function readEveningReport(
    scope: MedusaContainer,
    now: Date = new Date(),
): Promise<ReportView> {
    const today = dayOf(now);
    const period = { from: today, to: today };
    const figures = await readFigures(scope, period, now);
    return buildReport({
        blocks:
            figures.totalOrders === 0
                ? [textBlock('Bestellingen', NO_ORDERS)]
                : await dayBlocks(scope, figures, period, now),
        contents: ORDER_CONTENTS,
        date: DateName.PickupDay,
        madeAt: now,
        period,
        title: `Dagrapport bestellingen · ${shortDayText(today)}`,
    });
}
