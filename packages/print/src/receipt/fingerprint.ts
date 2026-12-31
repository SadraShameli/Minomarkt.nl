import { createHash } from 'node:crypto';

import type { Receipt } from '@minomarkt/shared/shapes/receipt';

function inFixedOrder(_name: string, value: unknown): unknown {
    return typeof value === 'object' && value !== null && !Array.isArray(value)
        ? Object.fromEntries(
              Object.entries(value).toSorted(([one], [other]) =>
                  one < other ? -1 : 1,
              ),
          )
        : value;
}

function fingerprintOf(content: object): string {
    return createHash('sha256')
        .update(JSON.stringify(content, inFixedOrder))
        .digest('hex');
}

function printedLines(lines: Receipt['lines']) {
    return lines.map(({ lineId: _, ...printed }) => printed);
}

function printedRows<Row extends { sources: unknown }>(rows: Row[]) {
    return rows.map(({ sources: _, ...printed }) => printed);
}

export function printFingerprint(receipt: Receipt): string {
    return fingerprintOf({
        ...receipt,
        lines: printedLines(receipt.lines),
        removedDishes: printedRows(receipt.removedDishes),
        packageDiscounts: printedRows(receipt.packageDiscounts),
    });
}

export function documentFingerprint({
    buyer,
    coupons,
    depositCents,
    kind,
    lines,
    packageDiscounts,
    pointsCents,
    rates,
    removedDishes,
    total,
}: Receipt): string {
    return fingerprintOf({
        buyer,
        coupons,
        depositCents,
        kind,
        lines: printedLines(lines),
        packageDiscounts: printedRows(packageDiscounts),
        pointsCents,
        rates,
        total,
        ...(removedDishes.length > 0 && {
            removedDishes: printedRows(removedDishes),
        }),
    });
}
