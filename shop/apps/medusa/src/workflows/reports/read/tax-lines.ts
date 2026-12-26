import type { MedusaContainer } from '@medusajs/framework/types';
import type { Day } from '@minomarkt/shared/shapes/basics';
import type { ReportView } from '@minomarkt/shared/shapes/report';
import type { AmountPart, AmountRowKind } from '@minomarkt/shared/values/order';

import { ORDERS_MODULE } from '../../../modules/orders/index.ts';
import type { OrdersService } from '../../../modules/orders/service.ts';
import {
    standingRows,
    type StoredRow,
} from '../../place/write-amount-rows.ts';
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

export interface ComparedLine {
    readonly kind: AmountRowKind;
    readonly netCents: number;
    readonly orderNumber: number;
    readonly part: AmountPart;
    readonly taxDay: Day;
    readonly vatCents: number;
    readonly vatRate: number;
}

export interface LineBesideOld extends Omit<
    ComparedLine,
    'netCents' | 'vatCents'
> {
    readonly newNetCents: number | null;
    readonly newVatCents: number | null;
    readonly oldNetCents: number | null;
    readonly oldVatCents: number | null;
    readonly reason: string;
}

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

export async function readTaxLines(
    scope: MedusaContainer,
    period: Period,
): Promise<ComparedLine[]> {
    return (await readNumberedRows(scope, period)).map(
        ({ orderNumber, row }) => ({
            kind: row.kind,
            netCents: row.net_cents,
            orderNumber,
            part: row.part,
            taxDay: row.tax_day,
            vatCents: row.vat_cents,
            vatRate: row.vat_rate,
        }),
    );
}

function keyOf({
    kind,
    orderNumber,
    part,
    taxDay,
    vatRate,
}: ComparedLine): string {
    return [orderNumber, kind, taxDay, part, vatRate].join(':');
}

function addUp(
    lines: readonly ComparedLine[] | undefined,
    column: 'netCents' | 'vatCents',
): number | null {
    return (
        lines?.reduce((total, line) => total + line[column], 0) ?? null
    );
}

export function layBesideOld(
    ours: readonly ComparedLine[],
    old: readonly ComparedLine[],
    reasons: ReadonlyMap<number, string> = new Map(),
): LineBesideOld[] {
    const newLines = Map.groupBy(ours, keyOf);
    const oldLines = Map.groupBy(old, keyOf);
    const all = Map.groupBy([...ours, ...old], keyOf);
    return [...all]
        .flatMap(([key, [first]]) => {
            if (first === undefined) {
                return [];
            }
            const { kind, orderNumber, part, taxDay, vatRate } = first;
            return [
                {
                    kind,
                    newNetCents: addUp(newLines.get(key), 'netCents'),
                    newVatCents: addUp(newLines.get(key), 'vatCents'),
                    oldNetCents: addUp(oldLines.get(key), 'netCents'),
                    oldVatCents: addUp(oldLines.get(key), 'vatCents'),
                    orderNumber,
                    part,
                    reason: reasons.get(orderNumber) ?? '',
                    taxDay,
                    vatRate,
                },
            ];
        })
        .toSorted((one, other) => one.orderNumber - other.orderNumber);
}

export function differsFromOld(line: LineBesideOld): boolean {
    return (
        line.newNetCents !== line.oldNetCents ||
        line.newVatCents !== line.oldVatCents
    );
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
