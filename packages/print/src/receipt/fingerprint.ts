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

export function printFingerprint(receipt: Receipt): string {
    return fingerprintOf(receipt);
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
        lines,
        packageDiscounts,
        pointsCents,
        rates,
        total,
        ...(removedDishes.length > 0 && { removedDishes }),
    });
}
