import {
    calculateAmounts,
    centsForPieces,
    type PointsRules,
} from '@minomarkt/money';
import { isSameOrderedDish } from '@minomarkt/shared/choices/same-dish';
import type { Amounts } from '@minomarkt/shared/shapes/amounts';
import type { Id } from '@minomarkt/shared/shapes/basics';
import type {
    CartLine,
    CartPackage,
    CartView,
} from '@minomarkt/shared/shapes/cart';
import { LONGEST_AMOUNT } from '@minomarkt/shared/values/lengths';
import {
    AmountPart,
    DepositMode,
    PointsMaximum,
    PointsRounding,
} from '@minomarkt/shared/values/order';

import type { SeenDish, SeenItem, SeenPackage } from '~/features/menu';

import {
    type CartPress,
    type DishAmountPress,
    PressKind,
    type WishPress,
} from './cart-press';
import type { CartWish } from './cart-wishes';
import {
    isSamePackage,
    lineOf,
    newId,
    nextPosition,
    packageOf,
} from './new-lines';
import { WishKind } from './wish-kind';

export interface ProvisionalFacts {
    readonly depositMode: DepositMode | null;
    readonly mayHoldMore: boolean;
    readonly realId: (id: Id) => Id;
    readonly seenOf: (press: DishAmountPress | WishPress) => SeenItem | null;
    readonly starts: ReadonlyMap<Id, number | null>;
}

interface PendingWish {
    readonly id: Id;
    readonly seen: SeenItem | null;
    readonly wish: CartWish;
}

export interface ProvisionalCart {
    readonly addedPieces: number;
    readonly cart: CartView | null;
    readonly knowsGoods: boolean;
    readonly knowsTotal: boolean;
    readonly knowsVat: boolean;
}

interface Step {
    readonly cart: CartView;
    readonly isPriced: boolean;
    readonly unseenPieces: number;
}

const NO_AMOUNTS = {
    baseCents: 0,
    couponCents: 0,
    grossCents: 0,
    netCents: 0,
    packageCents: 0,
    pointsCents: 0,
    vatCents: 0,
} as const;

const EMPTY_CART: CartView = {
    amounts: {
        coupons: [],
        depositCents: 0,
        goodsCents: 0,
        lines: [],
        packages: [],
        pointsEarned: 0,
        pointsSpent: 0,
        rates: [],
        total: NO_AMOUNTS,
    },
    changes: [],
    contact: {},
    count: 0,
    coupons: [],
    extras: [],
    firstPickup: null,
    keptUntil: '',
    lines: [],
    mark: '',
    method: null,
    note: '',
    openOrder: null,
    packages: [],
    pickup: null,
    pickupByShop: false,
    points: null,
    preorder: null,
    problems: [],
    removed: [],
    way: null,
    welcome: { applied: false, remembered: false },
};

export function amountIn(cart: CartView | null, dishId: Id): number {
    return (cart?.lines ?? [])
        .filter((line) => line.dishId === dishId)
        .reduce((sum, { pieces }) => sum + pieces, 0);
}

export function wholeAmount(amount: number, start: number): number {
    return Math.min(amount + start, LONGEST_AMOUNT);
}

export function planDish(
    dishId: Id,
    amount: number,
    cart: CartView | null,
): CartWish | null {
    const difference = amount - amountIn(cart, dishId);
    if (difference === 0) {
        return null;
    }
    const line = cart?.lines.findLast((one) => one.dishId === dishId);
    if (line === undefined) {
        return {
            kind: WishKind.AddDish,
            order: { choices: [], dishId, pieces: amount },
        };
    }
    const pieces = line.pieces + difference;
    return pieces > 0
        ? {
              change: { lineId: line.id, pieces },
              kind: WishKind.ChangeLine,
          }
        : { kind: WishKind.RemoveLine, lineId: line.id };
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

const NOT_KNOWN_YET = 0;

function isDiscount({ kind }: CartWish): boolean {
    return DISCOUNT_WISHES.has(kind);
}

function takesOff(wish: CartWish): boolean {
    return (
        wish.kind === WishKind.RemoveCoupon ||
        (wish.kind === WishKind.SetPoints && wish.points === 0)
    );
}

function sum(values: readonly number[]): number {
    return values.reduce((total, value) => total + value, 0);
}

function countOf({ lines, packages }: CartView): number {
    return sum([...lines, ...packages].map(({ pieces }) => pieces));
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

function dishIn(seen: SeenItem | null): SeenDish | null {
    return seen && 'dish' in seen ? seen.dish : null;
}

function packageIn(seen: SeenItem | null): SeenPackage | null {
    return seen && 'offered' in seen ? seen.offered : null;
}

function unseen(cart: CartView, pieces: number): Step {
    return { cart, isPriced: false, unseenPieces: pieces };
}

function known(cart: CartView, isPriced = true): Step {
    return { cart, isPriced, unseenPieces: 0 };
}

function addDish(
    cart: CartView,
    { id, seen }: PendingWish,
    pieces: number,
    { depositMode }: ProvisionalFacts,
): Step {
    const dish = dishIn(seen);
    const same =
        dish &&
        cart.lines.find((line) =>
            isSameOrderedDish(line, {
                choices: dish.choices,
                dishId: dish.id,
            }),
        );
    if (same) {
        return known({
            ...cart,
            lines: cart.lines.map((line) =>
                line === same ? withPieces(line, line.pieces + pieces) : line,
            ),
        });
    }
    const line =
        dish &&
        lineOf(dish, pieces, {
            depositMode,
            id,
            position: nextPosition(cart),
        });
    return line
        ? known(
              {
                  ...cart,
                  lines: [...cart.lines, line],
                  preorder: cart.preorder ?? line.preorder,
              },
              dish.isPriceOfNow,
          )
        : unseen(cart, pieces);
}

function addPackage(
    cart: CartView,
    { id, seen }: PendingWish,
    pieces: number,
    { depositMode }: ProvisionalFacts,
): Step {
    const offered = packageIn(seen);
    const copy =
        offered &&
        packageOf(offered, pieces, {
            depositMode,
            id,
            position: nextPosition(cart),
        });
    if (!copy) {
        return unseen(cart, pieces);
    }
    const same = cart.packages.find((other) => isSamePackage(other, copy));
    return same
        ? known({
              ...cart,
              packages: cart.packages.map((other) =>
                  other === same
                      ? withCopies(other, other.pieces + pieces)
                      : other,
              ),
          })
        : known(
              { ...cart, packages: [...cart.packages, copy] },
              offered.isPriceOfNow,
          );
}

function changeLine(
    cart: CartView,
    seen: SeenItem | null,
    {
        choices,
        lineId,
        pieces: asked,
    }: Extract<CartWish, { kind: typeof WishKind.ChangeLine }>['change'],
): Step {
    const before = cart.lines.find(({ id }) => id === lineId);
    if (before === undefined) {
        return known(cart);
    }
    const look = seen && 'line' in seen ? seen.line : null;
    const pieces = asked ?? before.pieces;
    if (choices === undefined || look === null) {
        return known(
            {
                ...cart,
                lines: cart.lines.map((line) =>
                    line === before ? withPieces(line, pieces) : line,
                ),
            },
            choices === undefined,
        );
    }
    const changed = { ...before, ...look };
    const equal = cart.lines.filter(
        (line) => line !== before && isSameOrderedDish(line, changed),
    );
    return known({
        ...cart,
        lines: cart.lines.flatMap((line) => {
            if (equal.includes(line)) {
                return [];
            }
            return line === before
                ? [
                      withPieces(
                          changed,
                          pieces + sum(equal.map((other) => other.pieces)),
                      ),
                  ]
                : [line];
        }),
    });
}

function changePackage(
    cart: CartView,
    seen: SeenItem | null,
    {
        items,
        packageKey,
        pieces: asked,
    }: Extract<CartWish, { kind: typeof WishKind.ChangePackage }>['change'],
    { depositMode }: ProvisionalFacts,
): Step {
    const before = cart.packages.find(({ key }) => key === packageKey);
    if (before === undefined) {
        return known(cart);
    }
    const pieces = asked ?? before.pieces;
    const offered = packageIn(seen);
    const changed =
        items && offered
            ? packageOf(offered, pieces, {
                  depositMode,
                  id: before.key,
                  position: before.position,
              })
            : null;
    if (changed === null) {
        return known(
            {
                ...cart,
                packages: cart.packages.map((copy) =>
                    copy === before ? withCopies(copy, pieces) : copy,
                ),
            },
            items === undefined,
        );
    }
    const equal = cart.packages.filter(
        (copy) => copy !== before && isSamePackage(copy, changed),
    );
    return known(
        {
            ...cart,
            packages: cart.packages.flatMap((copy) => {
                if (equal.includes(copy)) {
                    return [];
                }
                return copy === before
                    ? [
                          withCopies(
                              changed,
                              pieces + sum(equal.map((other) => other.pieces)),
                          ),
                      ]
                    : [copy];
            }),
        },
        offered?.isPriceOfNow,
    );
}

function withPointsCents(cart: CartView, pointsCents: number): CartView {
    const { amounts } = cart;
    return {
        ...cart,
        amounts: { ...amounts, total: { ...amounts.total, pointsCents } },
    };
}

function spendPoints(cart: CartView, spent: number): CartView {
    const { points } = cart;
    return points?.spendable === spent
        ? {
              ...withPointsCents(cart, points.spendableCents),
              points: { ...points, spent },
          }
        : cart;
}

function step(
    cart: CartView,
    pending: PendingWish,
    facts: ProvisionalFacts,
): Step {
    const { seen, wish } = pending;
    switch (wish.kind) {
        case WishKind.AddDish: {
            return addDish(cart, pending, wish.order.pieces, facts);
        }
        case WishKind.AddPackage: {
            return addPackage(cart, pending, wish.order.pieces, facts);
        }
        case WishKind.ChangeLine: {
            return changeLine(cart, seen, wish.change);
        }
        case WishKind.ChangePackage: {
            return changePackage(cart, seen, wish.change, facts);
        }
        case WishKind.RemoveCoupon: {
            const code = wish.code.toUpperCase();
            return known({
                ...cart,
                coupons: cart.coupons.filter(
                    (coupon) => coupon.code.toUpperCase() !== code,
                ),
            });
        }
        case WishKind.RemoveLine: {
            return known({
                ...cart,
                lines: cart.lines.filter(({ id }) => id !== wish.lineId),
            });
        }
        case WishKind.RemovePackage: {
            return known({
                ...cart,
                packages: cart.packages.filter(
                    ({ key }) => key !== wish.packageKey,
                ),
            });
        }
        case WishKind.SetPoints: {
            return wish.points > 0
                ? known(spendPoints(cart, wish.points), false)
                : known(withPointsCents(cart, 0));
        }
        default: {
            return known(cart, false);
        }
    }
}

export function withRealIds(
    wish: CartWish,
    realId: ProvisionalFacts['realId'],
): CartWish {
    switch (wish.kind) {
        case WishKind.ChangeLine: {
            const lineId = realId(wish.change.lineId);
            return { ...wish, change: { ...wish.change, lineId } };
        }
        case WishKind.ChangePackage: {
            const packageKey = realId(wish.change.packageKey);
            return { ...wish, change: { ...wish.change, packageKey } };
        }
        case WishKind.RemoveLine: {
            return { ...wish, lineId: realId(wish.lineId) };
        }
        case WishKind.RemovePackage: {
            return { ...wish, packageKey: realId(wish.packageKey) };
        }
        default: {
            return wish;
        }
    }
}

function wishOf(
    press: CartPress,
    cart: CartView,
    { realId, seenOf, starts }: ProvisionalFacts,
): PendingWish | null {
    switch (press.kind) {
        case PressKind.Amount: {
            const id = realId(press.id);
            const { pieces } = press;
            return {
                id,
                seen: null,
                wish: cart.packages.some(({ key }) => key === id)
                    ? {
                          change: { packageKey: id, pieces },
                          kind: WishKind.ChangePackage,
                      }
                    : {
                          change: { lineId: id, pieces },
                          kind: WishKind.ChangeLine,
                      },
            };
        }
        case PressKind.DishAmount: {
            const { amount, dishId } = press;
            const start = starts.get(dishId) ?? NOT_KNOWN_YET;
            const wish = planDish(dishId, wholeAmount(amount, start), cart);
            return wish && { id: newId(dishId), seen: seenOf(press), wish };
        }
        case PressKind.Wish: {
            const { key, wish } = press;
            return {
                id: newId(key),
                seen: seenOf(press),
                wish: withRealIds(wish, realId),
            };
        }
    }
}

function modeOf(
    before: Amounts,
    { depositMode }: ProvisionalFacts,
): DepositMode | null {
    if (depositMode !== null) {
        return depositMode;
    }
    if (before.lines.some(({ part }) => part === AmountPart.Deposit)) {
        return DepositMode.Separate;
    }
    return before.depositCents > 0 ? DepositMode.Included : null;
}

function wholeAmounts(
    { lines }: CartView,
    before: Amounts,
    facts: ProvisionalFacts,
): { readonly amounts: Amounts; readonly knowsVat: boolean } | null {
    const rates = new Map(
        before.lines
            .filter(({ part }) => part === AmountPart.Goods)
            .map(({ lineId, vatRate }) => [lineId, vatRate]),
    );
    const depositMode = modeOf(before, facts);
    if (
        depositMode === null &&
        lines.some(({ depositCents }) => depositCents > 0)
    ) {
        return null;
    }
    const knowsVat = lines.every(({ id }) => rates.has(id));
    const amounts = calculateAmounts({
        depositMode: depositMode ?? DepositMode.Off,
        discountsAsAdded: [],
        lines: lines.map((line) => ({
            choices: [],
            depositCents: centsForPieces(line.depositCents, line.pieces, 1),
            dishCents: line.pieceCents,
            dishId: line.dishId,
            lineId: line.id,
            packageKey: null,
            pieces: line.pieces,
            vatRate: rates.get(line.id) ?? NOT_KNOWN_YET,
        })),
        packages: [],
        points: NO_POINTS,
    });
    return {
        amounts: knowsVat ? amounts : { ...amounts, rates: before.rates },
        knowsVat,
    };
}

function amountsAfter(before: CartView, after: CartView, facts: ProvisionalFacts) {
    const { amounts, coupons, packages } = after;
    return coupons.length > 0 ||
        packages.length > 0 ||
        amounts.total.pointsCents > 0 ||
        before.welcome.remembered ||
        facts.mayHoldMore
        ? null
        : wholeAmounts(after, before.amounts, facts);
}

function withDepositRow(
    lines: Amounts['lines'],
    depositCents: number,
    { depositMode }: ProvisionalFacts,
): Amounts['lines'] {
    const isMissing =
        depositMode === DepositMode.Separate &&
        depositCents > 0 &&
        lines.every(({ part }) => part !== AmountPart.Deposit);
    return isMissing
        ? [
              ...lines,
              {
                  ...NO_AMOUNTS,
                  coupons: [],
                  lineId: newId(AmountPart.Deposit),
                  part: AmountPart.Deposit,
                  pieces: 0,
                  vatRate: 0,
              },
          ]
        : lines;
}

function goodsAfter(
    before: CartView,
    after: CartView,
    facts: ProvisionalFacts,
): Amounts {
    const { goodsCents, lines, total } = after.amounts;
    const difference = (read: (cart: CartView) => number): number =>
        read(after) - read(before);
    const ofLines =
        (read: (line: CartLine) => number) =>
        ({ lines: own, packages }: CartView): number =>
            sum([...own, ...packages.flatMap((copy) => copy.lines)].map(read));
    const depositCents =
        after.amounts.depositCents +
        difference(ofLines((line) => line.depositCents));
    return {
        ...after.amounts,
        depositCents,
        goodsCents: goodsCents + difference(ofLines((line) => line.totalCents)),
        lines: withDepositRow(lines, depositCents, facts),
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
    presses: readonly CartPress[],
    facts: ProvisionalFacts,
): ProvisionalCart {
    const before = kept ?? EMPTY_CART;
    let after = before;
    let unseenPieces = 0;
    let knowsGoods = true;
    let isWhole = true;
    for (const press of presses) {
        const pending = wishOf(press, after, facts);
        if (pending !== null) {
            const done = step(after, pending, facts);
            after = done.cart;
            unseenPieces += done.unseenPieces;
            knowsGoods &&= isDiscount(pending.wish) || done.isPriced;
            isWhole &&= takesOff(pending.wish) || done.isPriced;
        }
    }
    if (after === before && unseenPieces === 0) {
        return {
            addedPieces: 0,
            cart: kept,
            knowsGoods,
            knowsTotal: false,
            knowsVat: false,
        };
    }
    const whole = isWhole ? amountsAfter(before, after, facts) : null;
    const count = countOf(after) + unseenPieces;
    return {
        addedPieces: count - countOf(before),
        cart: {
            ...after,
            amounts: whole?.amounts ?? goodsAfter(before, after, facts),
            count,
        },
        knowsGoods,
        knowsTotal: whole !== null,
        knowsVat: whole?.knowsVat ?? false,
    };
}
