import type { MedusaContainer } from '@medusajs/framework/types';
import type { ReportBlock, ReportView } from '@minomarkt/shared/shapes/report';

import type { Period } from '~/workflows/reports/read/period';
import { buildReport, DateName } from '~/workflows/reports/read/view';

import { categoriesReport } from './categories';
import { couponsReport } from './coupons';
import { customersReport } from './customers';
import { dishesReport } from './dishes';
import { ordersReport } from './orders';
import {
    DATE_NAMES,
    standardPeriodOf,
    type StandardQuestion,
    StandardReport,
} from './question';
import { salesReport } from './sales';
import { stockReport } from './stock';
import { vatReport } from './vat';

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

const SOLD = [
    'Zonder onbetaalde en geannuleerde bestellingen, na terugbetalingen.',
    'Betalen in de winkel telt mee vanaf het aannemen.',
    'Netto omzet is zonder btw.',
].join(' ');

const REPORTS: Readonly<Record<PeriodReport, Description>> = {
    [StandardReport.Sales]: {
        contents: [
            'Zonder onbetaalde bestellingen.',
            'Betalen in de winkel telt mee vanaf het aannemen.',
            'Een geannuleerde bestelling telt mee in Bruto omzet en gaat er bij Teruggegeven weer af.',
            'Bruto omzet is met btw en voor kortingen.',
            'Netto omzet is zonder btw, na kortingen en terugbetalingen.',
        ].join(' '),
        read: salesReport,
        title: 'Omzet',
    },
    [StandardReport.Orders]: {
        contents: [
            'Zonder onbetaalde bestellingen, met geannuleerde.',
            'Betalen in de winkel telt mee vanaf het aannemen.',
            'Netto omzet is zonder btw, na terugbetalingen.',
        ].join(' '),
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
        contents: [
            'Gebruikte kortingscodes, zonder onbetaalde en geannuleerde bestellingen.',
            'Korting is met btw en voor terugbetalingen.',
        ].join(' '),
        read: couponsReport,
        title: 'Kortingscodes',
    },
    [StandardReport.Customers]: {
        contents: [
            'Klanten met een bestelling in deze periode en nieuwe accounts.',
            'Zonder onbetaalde en geannuleerde bestellingen.',
            'Bedragen met btw en statiegeld, na terugbetalingen.',
        ].join(' '),
        read: customersReport,
        title: 'Klanten',
    },
    [StandardReport.Vat]: {
        contents: [
            'Dezelfde bedragen als het btw-rapport, zonder onbetaalde bestellingen.',
            'Geannuleerde bestellingen en terugbetalingen gaan eraf op hun eigen dag.',
        ].join(' '),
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
