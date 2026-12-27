import type { InferTypeOf, MedusaContainer } from '@medusajs/framework/types';
import { createStep, StepResponse } from '@medusajs/framework/workflows-sdk';
import { type LedgerRow, oppositeRows, sumPerRate } from '@minomarkt/money';
import { dayOf } from '@minomarkt/shared/dates';
import type { RateAmounts } from '@minomarkt/shared/shapes/amounts';
import type { Day } from '@minomarkt/shared/shapes/basics';
import { AmountRowKind } from '@minomarkt/shared/values/order';

import { LEDGER_MODULE } from '~/modules/ledger/index';
import type { AmountRow } from '~/modules/ledger/models/amount-row';
import type { LedgerService } from '~/modules/ledger/service';
import { readTaxDayOfOrder } from '~/workflows/hooks/tax-day';

import { readLines } from './save-line-amounts';

const UNDONE = ':undone';

export type StoredRow = InferTypeOf<typeof AmountRow>;

export interface NewAmountRows {
    readonly orderId: string;
    readonly kind: AmountRowKind;
    readonly sourceId: string;
    readonly rows: readonly RateAmounts[];
    readonly bookedOn: Day | null;
    readonly paidAfterHold: boolean;
}

interface TaxDayQuestion {
    readonly kind: AmountRowKind;
    readonly bookedOn: Day;
    readonly dayOfOrder: Day;
    readonly dayOfSale: Day | null;
    readonly paidAfterHold: boolean;
}

export interface WrittenRows {
    readonly orderId: string;
    readonly kind: AmountRowKind;
    readonly sourceId: string;
    readonly rows: readonly RateAmounts[];
    readonly bookedOn: Day;
    readonly taxDay: Day;
}

function later(one: Day, other: Day): Day {
    return one > other ? one : other;
}

export function taxDayOf({
    kind,
    bookedOn,
    dayOfOrder,
    dayOfSale,
    paidAfterHold,
}: TaxDayQuestion): Day {
    switch (kind) {
        case AmountRowKind.Sale: {
            return dayOfSale === null && !paidAfterHold
                ? dayOfOrder
                : later(dayOfOrder, bookedOn);
        }
        case AmountRowKind.Change: {
            return later(dayOfOrder, bookedOn);
        }
        case AmountRowKind.Reversed: {
            return later(dayOfSale ?? dayOfOrder, bookedOn);
        }
        case AmountRowKind.Refund:
        case AmountRowKind.RefundFailed:
        case AmountRowKind.Chargeback:
        case AmountRowKind.ChargebackReversed: {
            return bookedOn;
        }
    }
}

export function ledgerRowOf(row: StoredRow): LedgerRow {
    return {
        kind: row.kind,
        sourceId: row.source_id,
        part: row.part,
        vatRate: row.vat_rate,
        grossCents: row.gross_cents,
        packageCents: row.package_cents,
        couponCents: row.coupon_cents,
        pointsCents: row.points_cents,
        netCents: row.net_cents,
        baseCents: row.base_cents,
        vatCents: row.vat_cents,
    };
}

export function standingRows<Row extends Pick<StoredRow, 'kind' | 'source_id'>>(
    rows: readonly Row[],
): Row[] {
    const keyOf = (row: Row): string => `${row.kind}:${row.source_id}`;
    const keys = new Set(rows.map(keyOf));
    return rows.filter(
        (row) =>
            !row.source_id.endsWith(UNDONE) &&
            !keys.has(`${keyOf(row)}${UNDONE}`),
    );
}

export async function readRows(
    scope: MedusaContainer,
    orderId: string,
): Promise<StoredRow[]> {
    return scope
        .resolve<LedgerService>(LEDGER_MODULE)
        .listAmountRows(
            { order_id: orderId },
            { order: { created_at: 'ASC', id: 'ASC' } },
        );
}

function isOfSource(row: StoredRow, sourceId: string): boolean {
    return (
        row.source_id === sourceId || row.source_id.startsWith(`${sourceId}:`)
    );
}

export function rowsOfSource(
    rows: readonly StoredRow[],
    kind: AmountRowKind,
    sourceId: string,
): StoredRow[] {
    return standingRows(
        rows.filter((row) => row.kind === kind && isOfSource(row, sourceId)),
    );
}

function nextSource(
    rows: readonly StoredRow[],
    kind: AmountRowKind,
    sourceId: string,
): string {
    const used = new Set(
        rows
            .filter((row) => row.kind === kind && isOfSource(row, sourceId))
            .map((row) => row.source_id),
    );
    return used.size === 0 ? sourceId : `${sourceId}:${used.size}`;
}

export function columnsOfRows({
    orderId,
    kind,
    sourceId,
    rows,
    bookedOn,
    taxDay,
}: WrittenRows) {
    return rows.map((row) => ({
        order_id: orderId,
        kind,
        source_id: sourceId,
        vat_rate: row.vatRate,
        part: row.part,
        gross_cents: row.grossCents,
        package_cents: row.packageCents,
        coupon_cents: row.couponCents,
        points_cents: row.pointsCents,
        net_cents: row.netCents,
        base_cents: row.baseCents,
        vat_cents: row.vatCents,
        booked_on: bookedOn,
        tax_day: taxDay,
    }));
}

async function insertRows(
    scope: MedusaContainer,
    rows: WrittenRows,
): Promise<void> {
    await scope
        .resolve<LedgerService>(LEDGER_MODULE)
        .createAmountRows(columnsOfRows(rows));
}

export function lastSaleOf(rows: readonly StoredRow[]): StoredRow | undefined {
    return standingRows(rows).findLast(
        ({ kind }) => kind === AmountRowKind.Sale,
    );
}

export async function planRows(
    scope: MedusaContainer,
    input: NewAmountRows,
): Promise<WrittenRows | null> {
    const { kind, orderId, paidAfterHold, sourceId } = input;
    const stored = await readRows(scope, orderId);
    const rows = sumPerRate(input.rows);
    if (rows.length === 0 || rowsOfSource(stored, kind, sourceId).length > 0) {
        return null;
    }
    const bookedOn = input.bookedOn ?? dayOf(new Date());
    return {
        orderId,
        kind,
        sourceId: nextSource(stored, kind, sourceId),
        rows,
        bookedOn,
        taxDay: taxDayOf({
            kind,
            bookedOn,
            dayOfOrder: await readTaxDayOfOrder(scope, orderId),
            dayOfSale: lastSaleOf(stored)?.tax_day ?? null,
            paidAfterHold,
        }),
    };
}

export async function readLedger(
    scope: MedusaContainer,
    orderId: string,
): Promise<LedgerRow[]> {
    return standingRows(await readRows(scope, orderId)).map(ledgerRowOf);
}

export const readFirstSale = createStep(
    'read-first-sale',
    async (
        {
            orderId,
            paidAfterHold,
        }: Pick<NewAmountRows, 'orderId' | 'paidAfterHold'>,
        { container },
    ) => {
        const sale: NewAmountRows = {
            orderId,
            kind: AmountRowKind.Sale,
            sourceId: orderId,
            rows: await readLines(container, orderId),
            bookedOn: null,
            paidAfterHold,
        };
        return new StepResponse(sale);
    },
);

export function undoneRows(written: readonly WrittenRows[]): WrittenRows[] {
    return written.toReversed().map((rows) => ({
        ...rows,
        sourceId: `${rows.sourceId}${UNDONE}`,
        rows: oppositeRows(rows.rows),
    }));
}

async function takeRowsBack(
    scope: MedusaContainer,
    written: readonly WrittenRows[],
): Promise<void> {
    for (const rows of undoneRows(written)) {
        await insertRows(scope, rows);
    }
}

export const writeAmountRows = createStep(
    'write-amount-rows',
    async (bookings: readonly NewAmountRows[], { container }) => {
        const written: WrittenRows[] = [];
        try {
            for (const booking of bookings) {
                const rows = await planRows(container, booking);
                if (!rows) {
                    continue;
                }
                await insertRows(container, rows);
                written.push(rows);
            }
        } catch (error) {
            await takeRowsBack(container, written);
            throw error;
        }
        return new StepResponse({ isNew: written.length > 0 }, written);
    },
    async (written, { container }) => {
        await takeRowsBack(container, written ?? []);
    },
);

type BookedRow =
    | Pick<LedgerRow, 'kind' | 'sourceId'>
    | Pick<StoredRow, 'kind' | 'source_id'>;

export function openReversals<Row extends BookedRow>(
    standingOldestFirst: readonly Row[],
): Row[] {
    const sourceOf = (row: BookedRow): string =>
        'sourceId' in row ? row.sourceId : row.source_id;
    const isCorrection = (row: Row): boolean =>
        standingOldestFirst.some(
            (other) =>
                (other.kind === AmountRowKind.Sale) !==
                    (row.kind === AmountRowKind.Sale) &&
                sourceOf(other) === sourceOf(row),
        );
    const lastSale = standingOldestFirst.findLastIndex(
        (row) => row.kind === AmountRowKind.Sale && !isCorrection(row),
    );
    return standingOldestFirst
        .slice(lastSale + 1)
        .filter(
            (row) => row.kind === AmountRowKind.Reversed && !isCorrection(row),
        );
}

export function rowsToSellAgain(
    ledgerOldestFirst: readonly LedgerRow[],
): RateAmounts[] {
    return oppositeRows(openReversals(ledgerOldestFirst));
}
