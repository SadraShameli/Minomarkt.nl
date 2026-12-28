import { createHash } from 'node:crypto';

import type { MedusaContainer } from '@medusajs/framework/types';
import { ProblemCode } from '@minomarkt/shared/problems';
import { CartView } from '@minomarkt/shared/shapes/cart';
import type { ChosenTime } from '@minomarkt/shared/shapes/cart-details';
import type {
    CheckoutCart,
    PickupForCart,
} from '@minomarkt/shared/shapes/checkout';
import { DEFAULT_LOCALE, type Locale } from '@minomarkt/shared/values/locale';
import {
    PickupTimeState,
    POINTS_DISCOUNT,
} from '@minomarkt/shared/values/order';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import { takeTurns, type Turn } from '~/lib/do-each';
import { readSettings } from '~/modules/system/settings/read';
import {
    calculateCart,
    type CalculatedCart,
} from '~/workflows/cart/apply-amounts';
import {
    readWelcomeCode,
    wantsPoints,
} from '~/workflows/cart/apply-remembered';
import {
    checkCoupons,
    type CheckedCoupon,
    codeThatStandsAlone,
    staysOnCart,
} from '~/workflows/cart/check-coupon';
import {
    readAllergensToAvoid,
    type SaleNow,
    saleOf,
} from '~/workflows/cart/check-line';
import {
    type CartRow,
    readCart,
    type ShopCart,
} from '~/workflows/cart/read-cart';
import { offerPickup } from '~/workflows/checkout/read-pickup-for-cart';
import { storedInLanguage } from '~/workflows/menu/in-language';
import { linesInLanguage, withWords } from '~/workflows/menu/names-in-language';
import {
    assemblePackages,
    assembleSale,
    type SalePackage,
} from '~/workflows/menu/read-catalogue';
import {
    readStoredPackages,
    readStoredSale,
} from '~/workflows/menu/stored-catalogue';

import { changesOf, lostCodes, missingPoints } from './cart-changes';
import {
    type LineFacts,
    packagesIn,
    toCartLines,
    toCartPackages,
} from './cart-lines';
import { pointsOf, readFreePoints } from './cart-points';
import { limitProblems } from './cart-problems';
import { readMenuForExtras } from './menu-for-extras';
import { type OpenOrder, readOpenOrder } from './open-order';
import { readExtras } from './read-extras';

interface CartNow {
    readonly allergenIdsToAvoid: readonly string[];
    readonly calculated: CalculatedCart;
    readonly cart: ShopCart;
    readonly free: number;
    readonly pickup: PickupForCart | null;
    readonly rows: readonly CartRow[];
    readonly sold: SoldNow;
}

interface SoldNow {
    readonly packages: readonly SalePackage[];
    readonly sale: SaleNow;
}

const NOTHING_SOLD: SoldNow = {
    packages: [],
    sale: { dishes: new Map(), stock: new Map() },
};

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
        loose + packagesIn(rows).reduce((sum, copies) => sum + copies.length, 0)
    );
}

function removedOf(
    { notes }: ShopCart,
    { packages, sale: { dishes } }: SoldNow,
    language: Locale,
): CartView['removed'] {
    return notes.removedLines.flatMap(({ key, lines, position }) => {
        const [first] = lines;
        const offered =
            language === DEFAULT_LOCALE
                ? undefined
                : packages.find(({ id }) => id === first?.package?.packageId);
        const name =
            offered?.name ??
            first?.package?.name ??
            dishes.get(first?.dishId ?? '')?.dish.name;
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

async function readSoldNow(
    scope: MedusaContainer,
    { lines, notes }: ShopCart,
    language: Locale,
    turn: Turn,
): Promise<SoldNow> {
    const shown = [
        ...lines,
        ...notes.removedLines.flatMap((removed) => removed.lines),
    ];
    const packageIds = [
        ...new Set(shown.flatMap(({ package: copy }) => copy?.packageId ?? [])),
    ];
    const ids = new Set([...packageIds, ...shown.map(({ dishId }) => dishId)]);
    if (ids.size === 0) {
        return NOTHING_SOLD;
    }
    const now = new Date();
    const [dutch, contents] = await Promise.all([
        readStoredSale(scope, now, [...ids], turn),
        packageIds.length === 0
            ? { packageDetails: [], packageItems: [] }
            : readStoredPackages(scope, packageIds, turn),
    ]);
    const stored = await storedInLanguage(scope, language, {
        ...dutch,
        ...contents,
    });
    const dishes = assembleSale(stored, now);
    return {
        packages: assemblePackages(dishes, stored),
        sale: saleOf(stored, dishes),
    };
}

async function rowsInLanguage(
    scope: MedusaContainer,
    { lines }: ShopCart,
    language: Locale,
): Promise<readonly CartRow[]> {
    if (language === DEFAULT_LOCALE) {
        return lines;
    }
    const words = await linesInLanguage(scope, language, lines);
    return lines.map((row, place) => {
        const shown = words[place];
        return shown === undefined ? row : withWords(row, shown);
    });
}

async function readCartNow(
    scope: MedusaContainer,
    cartId: string,
    language: Locale,
    turn: Turn,
): Promise<CartNow> {
    const cart = await readCart(scope, cartId, turn);
    const rows = await rowsInLanguage(scope, cart, language);
    const [allergenIdsToAvoid, calculated, free, pickup, sold] =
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
                              rows.map(({ dishId, name }) => [dishId, name]),
                          ),
                          onCart: cart.notes.pickup,
                      },
                      turn,
                  ),
            readSoldNow(scope, cart, language, turn),
        ]);
    return { allergenIdsToAvoid, calculated, cart, free, pickup, rows, sold };
}

export async function readCheckoutCart(
    scope: MedusaContainer,
    cartId: string,
    language: Locale,
    codesBefore: readonly string[] = [],
): Promise<CheckoutCart> {
    const turn = takeTurns();
    const menuForExtras = readMenuForExtras(scope, language);
    const [
        { allergenIdsToAvoid, calculated, cart, free, pickup, rows, sold },
        order,
        ordering,
        pointsSettings,
        welcomeCode,
    ] = await Promise.all([
        readCartNow(scope, cartId, language, turn),
        turn(() => readOpenOrder(scope, cartId)),
        readSettings(SettingGroup.Ordering),
        readSettings(SettingGroup.Points),
        turn(() => readWelcomeCode(scope)),
    ]);
    const { amounts, coupons } = calculated;
    const { depositMode } = ordering;
    const { packages: offered, sale } = sold;
    const isHeld = order?.isHeld ?? false;
    const facts: LineFacts = {
        allergenIdsToAvoid,
        amounts,
        depositMode,
        isHeld,
        limits: ordering,
        packages: offered,
        rows,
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
    const view = CartView.parse({
        mark: markOf(cart, order),
        keptUntil: cart.notes.keptUntil ?? new Date().toISOString(),
        count: countOf(cart.lines),
        lines,
        packages,
        removed: removedOf(cart, sold, language),
        amounts,
        coupons: couponsOf(calculated, welcomeCode),
        welcome: welcomeOf(cart, calculated, welcomeCode),
        extras:
            cart.lines.length === 0
                ? []
                : readExtras(
                      cart.lines.map(({ dishId }) => dishId),
                      await menuForExtras,
                  ),
        contact: contactOf(cart),
        note: cart.notes.note,
        way: cart.notes.way,
        method: cart.notes.method,
        pickup: cart.notes.pickup,
        pickupByShop: cart.notes.pickupByShop,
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
                  ...limitProblems(rows, facts),
                  ...(pickup?.problem ? [pickup.problem] : []),
              ],
    } satisfies CartView);
    return { cart: view, pickup };
}

export async function readCartView(
    ...question: Parameters<typeof readCheckoutCart>
): Promise<CartView> {
    const { cart } = await readCheckoutCart(...question);
    return cart;
}
