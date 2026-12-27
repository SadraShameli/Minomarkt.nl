import { calculateAmounts, type PointsRules } from '@minomarkt/money';
import type { Amounts } from '@minomarkt/shared/shapes/amounts';
import type {
    CartLine,
    CartPackage,
    CartView,
} from '@minomarkt/shared/shapes/cart';
import {
    AmountPart,
    DepositMode,
    PointsMaximum,
    PointsRounding,
} from '@minomarkt/shared/values/order';

import type { SeenLine } from '~/features/menu';

import { type CartWish, WishKind } from './cart-wishes';

export interface PendingWish {
    readonly seen: SeenLine | null;
    readonly wish: CartWish;
}

export interface ProvisionalCart {
    readonly addedPieces: number;
    readonly cart: CartView | null;
    readonly knowsGoods: boolean;
    readonly knowsTotal: boolean;
}

const DISCOUNT_WISHES: ReadonlySet<WishKind> = new Set([
    WishKind.AddCoupon,
    WishKind.RememberWelcome,
    WishKind.RemoveCoupon,
    WishKind.SetPoints,
]);

const NO_POINTS: PointsRules = {
    earnRateTenths: 0,
    maximum: { kind: PointsMaximum.None },
    minimumPoints: 0,
    rounding: PointsRounding.Floor,
    valueHundredths: 0,
};

function isDiscount({ kind }: CartWish): boolean {
    return DISCOUNT_WISHES.has(kind);
}

function isPriced({ seen, wish }: PendingWish): boolean {
    switch (wish.kind) {
        case WishKind.ChangeLine: {
            return wish.change.choices === undefined || seen !== null;
        }
        case WishKind.ChangePackage: {
            return wish.change.items === undefined;
        }
        case WishKind.RemoveLine:
        case WishKind.RemovePackage: {
            return true;
        }
        default: {
            return false;
        }
    }
}

function depositOf({ depositCents, pieces }: CartLine): number {
    return depositCents / pieces;
}

function withPieces<Line extends CartLine>(line: Line, pieces: number): Line {
    return {
        ...line,
        depositCents: depositOf(line) * pieces,
        pieces,
        totalCents: line.pieceCents * pieces,
    };
}

function withCopies(copy: CartPackage, pieces: number): CartPackage {
    const share = pieces / copy.pieces;
    const dishesCents = Math.round(copy.dishesCents * share);
    const savingCents = Math.round(copy.savingCents * share);
    return {
        ...copy,
        dishesCents,
        lines: copy.lines.map((line) =>
            withPieces(line, Math.round(line.pieces * share)),
        ),
        pieces,
        savingCents,
        totalCents: dishesCents - savingCents,
    };
}

function changed(cart: CartView, { seen, wish }: PendingWish): CartView {
    switch (wish.kind) {
        case WishKind.ChangeLine: {
            const { lineId, pieces } = wish.change;
            return {
                ...cart,
                lines: cart.lines.map((line) =>
                    line.id === lineId
                        ? withPieces(
                              { ...line, ...seen },
                              pieces ?? line.pieces,
                          )
                        : line,
                ),
            };
        }
        case WishKind.ChangePackage: {
            const { packageKey, pieces } = wish.change;
            return {
                ...cart,
                packages: cart.packages.map((copy) =>
                    copy.key === packageKey
                        ? withCopies(copy, pieces ?? copy.pieces)
                        : copy,
                ),
            };
        }
        case WishKind.RemoveLine: {
            return {
                ...cart,
                lines: cart.lines.filter(({ id }) => id !== wish.lineId),
            };
        }
        case WishKind.RemovePackage: {
            return {
                ...cart,
                packages: cart.packages.filter(
                    ({ key }) => key !== wish.packageKey,
                ),
            };
        }
        default: {
            return cart;
        }
    }
}

function addedBy({ wish }: PendingWish): number {
    return wish.kind === WishKind.AddDish || wish.kind === WishKind.AddPackage
        ? wish.order.pieces
        : 0;
}

function sum(values: readonly number[]): number {
    return values.reduce((total, value) => total + value, 0);
}

function countOf({ lines, packages }: CartView): number {
    return sum([...lines, ...packages].map(({ pieces }) => pieces));
}

function wholeAmounts({ lines }: CartView, before: Amounts): Amounts | null {
    const rates = new Map(
        before.lines
            .filter(({ part }) => part === AmountPart.Goods)
            .map(({ lineId, vatRate }) => [lineId, vatRate]),
    );
    const hasOwnRow = before.lines.some(
        ({ part }) => part === AmountPart.Deposit,
    );
    const priced = lines.flatMap((line) => {
        const vatRate = rates.get(line.id);
        return vatRate === undefined
            ? []
            : [
                  {
                      choices: [],
                      depositCents: depositOf(line),
                      dishCents: line.pieceCents,
                      dishId: line.dishId,
                      lineId: line.id,
                      packageKey: null,
                      pieces: line.pieces,
                      vatRate,
                  },
              ];
    });
    return priced.length < lines.length
        ? null
        : calculateAmounts({
              depositMode: hasOwnRow
                  ? DepositMode.Separate
                  : DepositMode.Included,
              discountsAsAdded: [],
              lines: priced,
              packages: [],
              points: NO_POINTS,
          });
}

function amountsAfter(before: CartView, after: CartView): Amounts | null {
    const { coupons, packages } = before;
    return coupons.length > 0 ||
        packages.length > 0 ||
        before.amounts.total.pointsCents > 0 ||
        before.welcome.remembered
        ? null
        : wholeAmounts(after, before.amounts);
}

function goodsAfter(before: CartView, after: CartView): Amounts {
    const { depositCents, goodsCents, total } = before.amounts;
    const difference = (read: (cart: CartView) => number): number =>
        read(after) - read(before);
    const ofLines =
        (read: (line: CartLine) => number) =>
        ({ lines, packages }: CartView): number =>
            sum(
                [...lines, ...packages.flatMap((copy) => copy.lines)].map(read),
            );
    return {
        ...before.amounts,
        depositCents:
            depositCents + difference(ofLines((line) => line.depositCents)),
        goodsCents:
            goodsCents + difference(ofLines((line) => line.totalCents)),
        total: {
            ...total,
            packageCents:
                total.packageCents +
                difference(({ packages }) =>
                    sum(packages.map(({ savingCents }) => savingCents)),
                ),
        },
    };
}

export function provisionalCart(
    kept: CartView | null,
    pending: readonly PendingWish[],
): ProvisionalCart {
    const dishWishes = pending.filter(({ wish }) => !isDiscount(wish));
    const knowsGoods = dishWishes.every(isPriced);
    const added = sum(pending.map(addedBy));
    if (kept === null || dishWishes.length === 0) {
        return {
            addedPieces: added,
            cart: kept,
            knowsGoods,
            knowsTotal: false,
        };
    }
    const after = dishWishes.reduce(changed, kept);
    const whole =
        knowsGoods && dishWishes.length === pending.length
            ? amountsAfter(kept, after)
            : null;
    const count = countOf(after) + added;
    return {
        addedPieces: count - countOf(kept),
        cart: {
            ...after,
            amounts: whole ?? goodsAfter(kept, after),
            count,
        },
        knowsGoods,
        knowsTotal: whole !== null,
    };
}
