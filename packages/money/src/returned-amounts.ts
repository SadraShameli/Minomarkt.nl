import type { LineAmounts, RateAmounts } from '@minomarkt/shared/shapes/amounts';
import { AmountPart } from '@minomarkt/shared/values/order';

import { oppositeRows, subtractColumns, sumPerRate } from './columns.ts';
import { Rounding, shareOf } from './divide.ts';
import {
    lineAmountsOf,
    type OrderedLine,
    shareOfNet,
    subtractCoupons,
    withColumns,
    withMoneyBack,
} from './refund-amounts.ts';

export type ReturnedInput = {
    lines: readonly OrderedLine[];
    shares: readonly LineAmounts[];
    pieceCents: ReadonlyMap<string, number>;
};

export type ReturnedAmounts = {
    lines: OrderedLine[];
    rows: RateAmounts[];
};

type PartOfGoods = { cents: number; ofCents: number };

const NOTHING: PartOfGoods = { cents: 0, ofCents: 1 };

function hasPieces({ pieces, refundedPieces }: OrderedLine): boolean {
    return pieces > refundedPieces;
}

function leftOn(line: OrderedLine): LineAmounts {
    const { refunded, refundedCoupons } = withMoneyBack(line);
    return {
        ...lineAmountsOf(line),
        ...subtractColumns(line, refunded),
        coupons: subtractCoupons(line.coupons, refundedCoupons),
    };
}

function goodsWithoutPieces(
    line: OrderedLine | undefined,
    pieceCents: number | undefined,
): PartOfGoods {
    if (line === undefined || pieceCents === undefined) {
        return NOTHING;
    }
    const { refunded } = withMoneyBack(line);
    const left = leftOn(line).grossCents;
    const worthCents = Math.max(
        pieceCents * line.pieces,
        refunded.grossCents,
    );
    const tooMuch = line.grossCents - worthCents;
    return tooMuch > line.pieces && left > 0
        ? { cents: Math.min(tooMuch, left), ofCents: left }
        : NOTHING;
}

export function takeOffReturned({
    lines,
    pieceCents,
    shares,
}: ReturnedInput): ReturnedAmounts {
    const taken: RateAmounts[] = [];
    const linesAfter = lines.map((line) => {
        const { lineId, part } = line;
        const share = shares.find(
            (one) => one.lineId === lineId && one.part === part,
        );
        const left = leftOn(line);
        const { cents, ofCents } = hasPieces(line)
            ? goodsWithoutPieces(
                  lines.find(
                      (one) =>
                          one.lineId === lineId &&
                          one.part === AmountPart.Goods,
                  ),
                  pieceCents.get(lineId),
              )
            : { cents: 1, ofCents: 1 };
        const netCents = Math.min(
            share?.netCents ?? 0,
            shareOf(left.netCents, cents, ofCents, Rounding.HalfUp),
        );
        if (netCents === 0) {
            return line;
        }
        const money =
            netCents === left.netCents
                ? left
                : withColumns(left, 0, shareOfNet(left, netCents));
        const gone = hasPieces(line)
            ? {
                  ...money,
                  couponCents: 0,
                  coupons: [],
                  grossCents: netCents,
                  packageCents: 0,
                  pointsCents: 0,
              }
            : money;
        taken.push(gone);
        return {
            ...line,
            ...subtractColumns(line, gone),
            coupons: subtractCoupons(line.coupons, gone.coupons),
        };
    });
    return { lines: linesAfter, rows: oppositeRows(sumPerRate(taken)) };
}
