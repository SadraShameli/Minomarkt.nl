import type { MedusaContainer } from '@medusajs/framework/types';
import type { ReportBlock, ReportView } from '@minomarkt/shared/shapes/report';

import type { Period } from '../period.ts';
import { buildReport, DateName } from '../view.ts';
import { categoriesReport } from './categories.ts';
import { couponsReport } from './coupons.ts';
import { customersReport } from './customers.ts';
import { dishesReport } from './dishes.ts';
import { ordersReport } from './orders.ts';
import {
    DATE_NAMES,
    standardPeriodOf,
    type StandardQuestion,
    StandardReport,
} from './question.ts';
import { salesReport } from './sales.ts';
import { stockReport } from './stock.ts';
import { vatReport } from './vat.ts';

type PeriodReport = Exclude<StandardReport, typeof StandardReport.Stock>;

type ReadBlocks = (
    scope: MedusaContainer,
    question: StandardQuestion,
    period: Period,
) => Promise<ReportBlock[]>;

interface Description {
    readonly contents: string;
    readonly read: ReadBlocks;
    readonly title: string;
}

const SOLD =
    'Zonder geannuleerde bestellingen, na terugbetalingen. Netto omzet is zonder btw.';

const REPORTS: Readonly<Record<PeriodReport, Description>> = {
    [StandardReport.Sales]: {
        contents:
            'Bruto omzet is met btw en voor kortingen. Netto omzet is zonder btw, na kortingen en terugbetalingen.',
        read: salesReport,
        title: 'Omzet',
    },
    [StandardReport.Orders]: {
        contents:
            'Elke bestelling met een bedrag in deze periode, ook geannuleerd. Netto omzet is zonder btw, na terugbetalingen.',
        read: ordersReport,
        title: 'Bestellingen',
    },
    [StandardReport.Dishes]: {
        contents: SOLD,
        read: dishesReport,
        title: 'Gerechten',
    },
    [StandardReport.Categories]: {
        contents: `${SOLD} Een gerecht in twee categorieën telt in allebei, maar één keer in het totaal.`,
        read: categoriesReport,
        title: 'Categorieën',
    },
    [StandardReport.Coupons]: {
        contents:
            'Gebruikte kortingscodes, zonder geannuleerde bestellingen. Korting is met btw.',
        read: couponsReport,
        title: 'Kortingscodes',
    },
    [StandardReport.Customers]: {
        contents:
            'Klanten met een bestelling in deze periode en nieuwe accounts. Bedragen met btw en statiegeld, na terugbetalingen.',
        read: customersReport,
        title: 'Klanten',
    },
    [StandardReport.Vat]: {
        contents:
            'Dezelfde bedragen als het btw-rapport, met terugbetalingen eraf.',
        read: vatReport,
        title: 'Btw per tarief',
    },
};

export async function readStandardReport(
    scope: MedusaContainer,
    name: StandardReport,
    question: StandardQuestion,
    now: Date = new Date(),
): Promise<ReportView> {
    if (name === StandardReport.Stock) {
        return buildReport({
            blocks: await stockReport(scope, question, now),
            contents: 'Gerechten en keuzes die op de website staan.',
            date: DateName.Now,
            madeAt: now,
            period: null,
            title: 'Voorraad',
        });
    }
    const { contents, read, title } = REPORTS[name];
    const period = standardPeriodOf(question.period, now);
    return buildReport({
        blocks: await read(scope, question, period),
        contents,
        date:
            name === StandardReport.Vat
                ? DateName.TaxDay
                : DATE_NAMES[question.date],
        madeAt: now,
        period,
        title,
    });
}
