import { createHash } from 'node:crypto';

import type { MedusaContainer } from '@medusajs/framework/types';
import { coolingOff } from '@minomarkt/shared/cooling-off';
import { ProblemCode } from '@minomarkt/shared/problems';
import { CartView, POINTS_DISCOUNT } from '@minomarkt/shared/shapes/cart';
import type { PickupForCart } from '@minomarkt/shared/shapes/checkout';
import type { ChosenTime } from '@minomarkt/shared/shapes/pickup';
import { PickupTimeState } from '@minomarkt/shared/values/order';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import { takeTurns, type Turn } from '~/lib/do-each';
import { readSettings } from '~/modules/system/settings/read';
import { type CalculatedCart, calculateCart } from '../cart/apply-amounts.ts';
import { readWelcomeCode, wantsPoints } from '../cart/apply-remembered.ts';
import {
    type CheckedCoupon,
    checkCoupons,
    codeThatStandsAlone,
    staysOnCart,
} from '../cart/check-coupon.ts';
import {
    readAllergensToAvoid,
    type SaleNow,
    saleOf,
} from '../cart/check-line.ts';
import { endOfCart } from '../cart/cart-end.ts';
import { readCart, type ShopCart } from '../cart/read-cart.ts';
import { offerPickup } from '../checkout/read-pickup-for-cart.ts';
import { readRatings } from '../menu/menu-history.ts';
import {
    assembleCards,
    assemblePackages,
    assembleSale,
} from '../menu/read-catalogue.ts';
import {
    readCategories,
    readStoredPackages,
    readStoredSale,
} from '../menu/stored-catalogue.ts';
import { changesOf, lostCodes, missingPoints } from './cart-changes.ts';
import {
    type LineFacts,
    packagesIn,
    toCartLines,
    toCartPackages,
} from './cart-lines.ts';
import { pointsOf, readFreePoints } from './cart-points.ts';
import { limitProblems } from './cart-problems.ts';
import { mayAskReview } from './may-ask-review.ts';
import { type OpenOrder, readOpenOrder } from './open-order.ts';
import { type MenuForExtras, readExtras } from './read-extras.ts';

interface CartNow {
    readonly allergenIdsToAvoid: readonly string[];
    readonly calculated: CalculatedCart;
    readonly cart: ShopCart;
    readonly free: number;
    readonly mayAsk: boolean;
    readonly pickup: PickupForCart | null;
}

function markOf(cart: ShopCart, order: OpenOrder | null): string {
    const { lines, notes } = cart;
    return createHash('sha256')
        .update(
            JSON.stringify([
                lines.map(({ choices, dishCents, id, pieces }) => [
                    id,
                    pieces,
                    dishCents,
                    choices.map(({ choiceId, priceCents }) => [
                        choiceId,
                        priceCents,
                    ]),
                ]),
                notes.discountOrder,
                notes.pointsWanted,
                notes.rememberedWelcome,
                notes.removedLines.map(({ key }) => key),
                order?.shown.address ?? null,
            ]),
        )
        .digest('base64url');
}

function countOf(rows: ShopCart['lines']): number {
    const loose = rows
        .filter((row) => row.package === null)
        .reduce((sum, { pieces }) => sum + pieces, 0);
    return (
        loose +
        packagesIn(rows).reduce((sum, copies) => sum + copies.length, 0)
    );
}

function removedOf(
    { notes }: ShopCart,
    { dishes }: SaleNow,
): CartView['removed'] {
    return notes.removedLines.flatMap(({ key, lines: [first], position }) => {
        const name =
            first?.package?.name ?? dishes.get(first?.dishId ?? '')?.dish.name;
        return name === undefined ? [] : [{ key, name, position }];
    });
}

function couponsOf(
    { amounts, coupons }: CalculatedCart,
    welcomeCode: string | null,
): CartView['coupons'] {
    return coupons.filter(staysOnCart).map(({ code }) => {
        const given = amounts.coupons.find((coupon) => coupon.code === code);
        return {
            code,
            savingCents: given?.cents ?? 0,
            pieces: given?.pieces ?? null,
            welcome: code === welcomeCode,
        };
    });
}

function welcomeOf(
    { notes }: ShopCart,
    { coupons }: CalculatedCart,
    welcomeCode: string | null,
): CartView['welcome'] {
    const offer = coupons.find(({ code }) => code === welcomeCode);
    return {
        remembered: notes.rememberedWelcome && welcomeCode !== null,
        applied: offer !== undefined && staysOnCart(offer),
    };
}

function lostPoints(code: string): CheckedCoupon {
    return {
        code: POINTS_DISCOUNT,
        discount: null,
        problem: { code: ProblemCode.CouponStandsAlone, values: { code } },
        promotionId: null,
    };
}

async function readLostCoupons(
    scope: MedusaContainer,
    cart: ShopCart,
    codesBefore: readonly string[],
    { coupons }: CalculatedCart,
): Promise<CheckedCoupon[]> {
    const lost = lostCodes(codesBefore, coupons);
    const staying = coupons.filter(staysOnCart).map(({ code }) => code);
    const checked =
        lost.length === 0
            ? []
            : await checkCoupons(scope, cart, [...staying, ...lost]);
    const lonely =
        codesBefore.includes(POINTS_DISCOUNT) && !wantsPoints(cart)
            ? await codeThatStandsAlone(scope, staying)
            : null;
    return [
        ...checked.filter(({ code }) => lost.includes(code)),
        ...(lonely === null ? [] : [lostPoints(lonely)]),
    ];
}

function contactOf({
    email,
    firstName,
    lastName,
    phone,
}: ShopCart): CartView['contact'] {
    return {
        ...(email && { email }),
        ...(firstName && { firstName }),
        ...(lastName && { lastName }),
        ...(phone && { phone }),
    };
}

function firstFreeTime(pickup: PickupForCart | null): ChosenTime | null {
    for (const { day, times } of pickup?.days ?? []) {
        const free = times.find(({ state }) => state === PickupTimeState.Free);
        if (free) {
            return { day, start: free.start, end: free.end };
        }
    }
    return null;
}

function coolingOffOf(
    { lines }: ShopCart,
    { categories, dishes }: MenuForExtras,
): CartView['coolingOff'] {
    const kinds = new Map(categories.map(({ id, kind }) => [id, kind]));
    const dishesById = new Map(dishes.map((dish) => [dish.id, dish]));
    return coolingOff(
        lines.map(({ dishId, name }) => {
            const dish = dishesById.get(dishId);
            return {
                name,
                packaged: dish?.packaged ?? null,
                categoryKinds: (dish?.categoryIds ?? []).map(
                    (id) => kinds.get(id) ?? null,
                ),
            };
        }),
    );
}

async function readCartNow(
    scope: MedusaContainer,
    cartId: string,
    turn: Turn,
): Promise<CartNow> {
    const cart = await readCart(scope, cartId, turn);
    const [allergenIdsToAvoid, calculated, free, pickup, mayAsk] =
        await Promise.all([
            turn(() => readAllergensToAvoid(scope, cart)),
            turn(() => calculateCart(scope, cart)),
            turn(() => readFreePoints(scope, cart)),
            cart.lines.length === 0
                ? null
                : offerPickup(
                      scope,
                      {
                          cartId,
                          customerId: cart.customer?.id ?? null,
                          dishNames: new Map(
                              cart.lines.map(({ dishId, name }) => [
                                  dishId,
                                  name,
                              ]),
                          ),
                          onCart: cart.notes.pickup,
                      },
                      turn,
                  ),
            turn(() => mayAskReview(scope, cart)),
        ]);
    return { allergenIdsToAvoid, calculated, cart, free, mayAsk, pickup };
}

export async function readCartView(
    scope: MedusaContainer,
    cartId: string,
    codesBefore: readonly string[] = [],
): Promise<CartView> {
    const now = new Date();
    const turn = takeTurns();
    const [
        { allergenIdsToAvoid, calculated, cart, free, mayAsk, pickup },
        order,
        stored,
        contents,
        categories,
        ratings,
        ordering,
        pointsSettings,
        welcomeCode,
    ] = await Promise.all([
        readCartNow(scope, cartId, turn),
        turn(() => readOpenOrder(scope, cartId)),
        readStoredSale(scope, now, null, turn),
        readStoredPackages(scope, null, turn),
        turn(() => readCategories(scope)),
        turn(() => readRatings(scope, null)),
        readSettings(SettingGroup.Ordering),
        readSettings(SettingGroup.Points),
        turn(() => readWelcomeCode(scope)),
    ]);
    const { amounts, coupons } = calculated;
    const { depositMode } = ordering;
    const dishes = assembleSale(stored, now);
    const sale = saleOf(stored, dishes);
    const menu: MenuForExtras = {
        categories: categories.map(({ id, metadata }) => ({
            id,
            kind: metadata?.kind ?? null,
        })),
        dishes: assembleCards(dishes, { ...stored, categories, ratings }),
    };
    const isHeld = order?.isHeld ?? false;
    const facts: LineFacts = {
        allergenIdsToAvoid,
        amounts,
        depositMode,
        isHeld,
        limits: ordering,
        packages: assemblePackages(dishes, { ...stored, ...contents }),
        rows: cart.lines,
        sale,
    };
    const lines = toCartLines(facts);
    const packages = toCartPackages(facts);
    const lost = await readLostCoupons(
        scope,
        cart,
        [...new Set([...codesBefore, ...cart.notes.discountOrder])],
        calculated,
    );
    return CartView.parse({
        mark: markOf(cart, order),
        keptUntil: endOfCart(
            {
                hasAccount: cart.customer !== null,
                keptUntil: cart.notes.keptUntil,
                touchedAt: cart.touchedAt,
            },
            ordering,
        ).toISOString(),
        count: countOf(cart.lines),
        lines,
        packages,
        removed: removedOf(cart, sale),
        amounts,
        coupons: couponsOf(calculated, welcomeCode),
        welcome: welcomeOf(cart, calculated, welcomeCode),
        extras: readExtras(
            cart.lines.map(({ dishId }) => dishId),
            menu,
        ),
        contact: contactOf(cart),
        note: cart.notes.note,
        mayAskReview: mayAsk,
        reviewRefused: cart.notes.reviewRefused,
        way: cart.notes.way,
        method: cart.notes.method,
        pickup: cart.notes.pickup,
        firstPickup: firstFreeTime(pickup),
        preorder:
            cart.lines
                .map(({ dishId }) => sale.dishes.get(dishId)?.dish.preorder)
                .find((preorder) => preorder != null) ?? null,
        points: pointsOf(cart, {
            amounts,
            coupons,
            depositMode,
            free: isHeld ? free + amounts.pointsSpent : free,
            settings: pointsSettings,
        }),
        coolingOff: coolingOffOf(cart, menu),
        changes: [
            ...changesOf({ lines, packages }, lost),
            ...(lost.some(({ code }) => code === POINTS_DISCOUNT)
                ? []
                : missingPoints(cart.notes, free)),
        ],
        openOrder: order?.shown ?? null,
        problems: isHeld
            ? []
            : [
                  ...limitProblems(cart.lines, facts),
                  ...(pickup?.problem ? [pickup.problem] : []),
              ],
    } satisfies CartView);
}
