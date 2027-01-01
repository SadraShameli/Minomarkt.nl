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

import { readAhead } from '~/lib/do-each';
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
import { type SaleNow, saleOf } from '~/workflows/cart/check-line';
import type { CartRow, ShopCart } from '~/workflows/cart/read-cart';
import { type AskedCart, requireOwner } from '~/workflows/checkout/own-cart';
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
import { readWholeCart } from './read-whole-cart';
import { readWishes, type Wishes } from './read-wishes';

interface CartNow {
    readonly calculated: CalculatedCart;
    readonly cart: ShopCart;
    readonly free: number;
    readonly pickup: PickupForCart | null;
    readonly rows: readonly CartRow[];
    readonly sold: SoldNow;
    readonly wishes: Wishes;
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
    const [checked, lonely] = await Promise.all([
        lost.length === 0
            ? []
            : checkCoupons(scope, cart, [...staying, ...lost]),
        codesBefore.includes(POINTS_DISCOUNT) && !wantsPoints(cart)
            ? codeThatStandsAlone(scope, staying)
            : null,
    ]);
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
        readStoredSale(scope, now, [...ids]),
        packageIds.length === 0
            ? { packageDetails: [], packageItems: [] }
            : readStoredPackages(scope, packageIds),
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

async function readPickup(
    scope: MedusaContainer,
    { id: cartId, lines, notes }: ShopCart,
    reading: Promise<readonly CartRow[]>,
    wishing: Promise<Wishes>,
): Promise<PickupForCart | null> {
    if (lines.length === 0) {
        return null;
    }
    const rows = await reading;
    return offerPickup(scope, {
        cartId,
        dishNames: new Map(rows.map(({ dishId, name }) => [dishId, name])),
        onCart: notes.pickup,
        preferredTime: wishing.then(({ preferredTime }) => preferredTime),
    });
}

async function readCartNow(
    scope: MedusaContainer,
    cart: ShopCart,
    language: Locale,
): Promise<CartNow> {
    const reading = rowsInLanguage(scope, cart, language);
    const wishing = readWishes(scope, cart);
    const [calculated, free, pickup, rows, sold, wishes] = await Promise.all([
        calculateCart(scope, cart),
        readFreePoints(scope, cart),
        readPickup(scope, cart, reading, wishing),
        reading,
        readSoldNow(scope, cart, language),
        wishing,
    ]);
    return { calculated, cart, free, pickup, rows, sold, wishes };
}

async function viewOf(
    scope: MedusaContainer,
    cartId: string,
    readingCart: Promise<ShopCart>,
    language: Locale,
    codesBefore: readonly string[],
): Promise<CheckoutCart> {
    const menuForExtras = readMenuForExtras(scope, language);
    const [
        { calculated, cart, free, pickup, rows, sold, wishes },
        order,
        ordering,
        pointsSettings,
        welcomeCode,
    ] = await Promise.all([
        readingCart.then((stored) => readCartNow(scope, stored, language)),
        readOpenOrder(scope, cartId),
        readSettings(SettingGroup.Ordering),
        readSettings(SettingGroup.Points),
        readWelcomeCode(scope),
    ]);
    const { amounts, coupons } = calculated;
    const { depositMode } = ordering;
    const { packages: offered, sale } = sold;
    const isHeld = order?.isHeld ?? false;
    const facts: LineFacts = {
        allergenIdsToAvoid: wishes.allergenIdsToAvoid,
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
    scope: MedusaContainer,
    cartId: string,
    language: Locale,
    codesBefore: readonly string[] = [],
): Promise<CartView> {
    const reading = readWholeCart(scope, cartId);
    const view = await viewOf(scope, cartId, reading, language, codesBefore);
    return view.cart;
}

export async function readOwnCheckoutCart(
    scope: MedusaContainer,
    { cartId, customerId }: AskedCart,
    language: Locale,
): Promise<CheckoutCart> {
    const reading = readWholeCart(scope, cartId, ({ customer }) => {
        requireOwner(customer?.id ?? null, customerId);
    });
    const view = readAhead(viewOf(scope, cartId, reading, language, []));
    await reading;
    return view;
}
