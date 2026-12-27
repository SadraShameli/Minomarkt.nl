import type { MedusaContainer } from '@medusajs/framework/types';
import type { ReportView } from '@minomarkt/shared/shapes/report';

import { ORDERS_MODULE } from '~/modules/orders/index';
import type { OrdersService } from '~/modules/orders/service';
import {
    standingRows,
    type StoredRow,
} from '~/workflows/place/write-amount-rows';

import type { Period } from './period.ts';
import { partName, readTaxRows } from './standard/vat.ts';
import { AMOUNTS, KIND_NAMES } from './tax.ts';
import {
    buildReport,
    cents,
    count,
    DateName,
    day,
    percent,
    tableBlock,
    text,
} from './view.ts';

const RATE_PARTS = 100;

const LINE_COLUMNS = [
    'Bestelling',
    'Btw-dag',
    'Boekdag',
    'Soort',
    'Onderdeel',
    'Tarief',
    'Bruto',
    'Pakketkorting',
    'Kortingscode',
    'Punten',
    'Netto met btw',
    'Grondslag',
    'Btw',
];

const CONTENTS = [
    'Elk bedrag dat meetelt voor de btw, per bestelling, soort en tarief.',
    'Zonder onbetaalde bestellingen.',
    'Geannuleerde bestellingen en terugbetalingen hebben eigen regels.',
    'Zonder namen.',
].join(' ');

interface NumberedRow {
    readonly orderNumber: number;
    readonly row: StoredRow;
}

async function readNumberedRows(
    scope: MedusaContainer,
    period: Period,
): Promise<NumberedRow[]> {
    const rows = standingRows(await readTaxRows(scope, period));
    const orderIds = [...new Set(rows.map(({ order_id }) => order_id))];
    const records = await scope
        .resolve<OrdersService>(ORDERS_MODULE)
        .listOrderRecords(
            { order_id: orderIds },
            { select: ['id', 'order_id', 'visible_number'] },
        );
    const numbers = new Map(
        records.map(({ order_id, visible_number }) => [
            order_id,
            visible_number,
        ]),
    );
    return rows
        .map((row) => {
            const orderNumber = numbers.get(row.order_id);
            if (orderNumber === undefined) {
                throw new Error(`Amounts of ${row.order_id} have no order.`);
            }
            return { orderNumber, row };
        })
        .toSorted((one, other) => one.orderNumber - other.orderNumber);
}

export async function readTaxLinesReport(
    scope: MedusaContainer,
    period: Period,
    now: Date = new Date(),
): Promise<ReportView> {
    const rows = await readNumberedRows(scope, period);
    return buildReport({
        blocks: [
            tableBlock(
                'Regels',
                LINE_COLUMNS,
                rows.map(({ orderNumber, row }) => [
                    count(orderNumber),
                    day(row.tax_day),
                    day(row.booked_on),
                    text(KIND_NAMES[row.kind]),
                    text(partName(row.part)),
                    percent(row.vat_rate / RATE_PARTS),
                    ...AMOUNTS.map((column) => cents(row[column])),
                ]),
            ),
        ],
        contents: CONTENTS,
        date: DateName.TaxDay,
        madeAt: now,
        period,
        title: 'Btw-rapport, alle regels',
    });
}
