import {
    calculateAmounts,
    centsForPieces,
    type PointsRules,
} from '@minomarkt/money';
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

import type { CartWish } from './cart-wishes';
import { WishKind } from './wish-kind';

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

function takesOff({ wish }: PendingWish): boolean {
    return (
        wish.kind === WishKind.RemoveCoupon ||
        (wish.kind === WishKind.SetPoints && wish.points === 0)
    );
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

function withPieces<Line extends CartLine>(line: Line, pieces: number): Line {
    return {
        ...line,
        depositCents: centsForPieces(line.depositCents, line.pieces, pieces),
        pieces,
        totalCents: centsForPieces(line.pieceCents, 1, pieces),
    };
}

function withCopies(copy: CartPackage, pieces: number): CartPackage {
    const wanted = (cents: number): number =>
        centsForPieces(cents, copy.pieces, pieces);
    const dishesCents = wanted(copy.dishesCents);
    const savingCents = wanted(copy.savingCents);
    return {
        ...copy,
        dishesCents,
        lines: copy.lines.map((line) =>
            withPieces(line, (line.pieces / copy.pieces) * pieces),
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
        case WishKind.RemoveCoupon: {
            const code = wish.code.toUpperCase();
            return {
                ...cart,
                coupons: cart.coupons.filter(
                    (coupon) => coupon.code.toUpperCase() !== code,
                ),
            };
        }
        case WishKind.SetPoints: {
            const { amounts } = cart;
            return wish.points > 0
                ? cart
                : {
                      ...cart,
                      amounts: {
                          ...amounts,
                          total: { ...amounts.total, pointsCents: 0 },
                      },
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
                      depositCents: centsForPieces(
                          line.depositCents,
                          line.pieces,
                          1,
                      ),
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
    const { amounts, coupons, packages } = after;
    return coupons.length > 0 ||
        packages.length > 0 ||
        amounts.total.pointsCents > 0 ||
        before.welcome.remembered
        ? null
        : wholeAmounts(after, before.amounts);
}

function goodsAfter(before: CartView, after: CartView): Amounts {
    const { depositCents, goodsCents, total } = after.amounts;
    const difference = (read: (cart: CartView) => number): number =>
        read(after) - read(before);
    const ofLines =
        (read: (line: CartLine) => number) =>
        ({ lines, packages }: CartView): number =>
            sum(
                [...lines, ...packages.flatMap((copy) => copy.lines)].map(read),
            );
    return {
        ...after.amounts,
        depositCents:
            depositCents + difference(ofLines((line) => line.depositCents)),
        goodsCents: goodsCents + difference(ofLines((line) => line.totalCents)),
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
    const knowsGoods = pending.every(
        (one) => isDiscount(one.wish) || isPriced(one),
    );
    const added = sum(pending.map(addedBy));
    const after = pending.reduce<CartView | null>(
        (cart, one) => cart && changed(cart, one),
        kept,
    );
    if (kept === null || after === null || (after === kept && added === 0)) {
        return {
            addedPieces: added,
            cart: kept,
            knowsGoods,
            knowsTotal: false,
        };
    }
    const whole = pending.every((one) => takesOff(one) || isPriced(one))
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
