import { isDeepStrictEqual } from 'node:util';

import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys, Modules } from '@medusajs/framework/utils';
import {
    calculateAmounts,
    type Discount,
    type PointsRules,
    priceOfPiece,
    readPointsRules,
    roundToCents,
    type SpentPoints,
    sumOf,
    toEuros,
} from '@minomarkt/money';
import type { Amounts } from '@minomarkt/shared/shapes/amounts';
import { PriceRule } from '@minomarkt/shared/values/catalogue';
import {
    AmountPart,
    type DepositMode,
    POINTS_DISCOUNT,
} from '@minomarkt/shared/values/order';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { HiddenProduct } from '~/lib/hidden-products';
import { readSettings } from '~/modules/system/settings/read';

import { checkWithRemembered, wantsPoints } from './apply-remembered';
import { type CheckedCoupon, staysOnCart } from './check-coupon';
import {
    type CartRow,
    LineKind,
    readCart,
    type SavedPrice,
    type ShopCart,
} from './read-cart';
import { changeNotes, readNotes } from './write-notes';

const DiscountText = {
    Points: 'Punten',
    Package: 'Pakketkorting',
} as const;

export interface AmountSettings {
    readonly depositMode: DepositMode;
    readonly points: PointsRules;
}

export interface CalculatedCart {
    readonly amounts: Amounts;
    readonly coupons: readonly CheckedCoupon[];
    readonly depositMode: DepositMode;
}

interface CouponLink {
    readonly cartId: string;
    readonly promotionId: string;
}

export interface WrittenAmounts {
    addedAdjustments: readonly string[];
    readonly cartId: string;
    deposit:
        | { readonly added: string }
        | { readonly changed: string; readonly unitPrice: number }
        | { readonly removed: string }
        | null;
    links: readonly CouponLink[];
    discountOrder: {
        readonly after: string[];
        readonly before: string[];
    } | null;
    prices: readonly {
        readonly id: string;
        readonly saved: SavedPrice;
        readonly writtenCents: number;
    }[];
    removedAdjustments: readonly string[];
}

const LineWithPrice = z.object({ id: z.string(), unit_price: z.number() });

const DepositProduct = z.object({
    id: z.string(),
    title: z.string(),
    variants: z.array(z.object({ id: z.string() })).min(1),
});

export function codesOf({
    notes,
    promotions,
}: Pick<ShopCart, 'notes' | 'promotions'>): string[] {
    return [
        ...new Set([
            ...notes.discountOrder.filter((code) => code !== POINTS_DISCOUNT),
            ...promotions.map(({ code }) => code),
        ]),
    ];
}

export function discountOrderOf(
    cart: ShopCart,
    coupons: readonly CheckedCoupon[],
): string[] {
    const staying = [
        ...coupons.filter(staysOnCart).map(({ code }) => code),
        ...(wantsPoints(cart) ? [POINTS_DISCOUNT] : []),
    ];
    const { discountOrder } = cart.notes;
    return [
        ...discountOrder.filter((name) => staying.includes(name)),
        ...staying.filter((name) => !discountOrder.includes(name)),
    ];
}

function requireVatRate({ dishId, vatRate }: CartRow): number {
    if (vatRate === null) {
        throw new Error(`Dish ${dishId} has no VAT line in the cart.`);
    }
    return vatRate;
}

export function amountsOf(
    cart: ShopCart,
    coupons: readonly CheckedCoupon[],
    { depositMode, points }: AmountSettings,
): Amounts {
    const packages = new Map(
        cart.lines.flatMap(({ package: copy }) =>
            copy === null ? [] : [[copy.key, copy] as const],
        ),
    );
    return calculateAmounts({
        depositMode,
        discountsAsAdded: discountOrderOf(cart, coupons).flatMap(
            (name): (Discount | SpentPoints)[] => {
                if (name === POINTS_DISCOUNT) {
                    return [
                        {
                            kind: POINTS_DISCOUNT,
                            points: cart.notes.pointsWanted,
                        },
                    ];
                }
                const discount = coupons.find(
                    ({ code }) => code === name,
                )?.discount;
                return discount ? [discount] : [];
            },
        ),
        lines: cart.lines.map((line) => ({
            choices: line.choices,
            depositCents: line.depositCents,
            dishCents: line.dishCents,
            dishId: line.dishId,
            lineId: line.id,
            packageKey: line.package?.key ?? null,
            pieces: line.pieces,
            vatRate: requireVatRate(line),
        })),
        packages: [...packages.values()].map(({ items, key, price }) => ({
            items,
            key,
            price: cart.lostPackageKeys.includes(key)
                ? { rule: PriceRule.Sum }
                : price,
        })),
        points,
    });
}

export async function calculateCart(
    scope: MedusaContainer,
    cart: ShopCart,
): Promise<CalculatedCart> {
    const [ordering, points, coupons] = await Promise.all([
        readSettings(SettingGroup.Ordering),
        readSettings(SettingGroup.Points),
        checkWithRemembered(scope, cart, codesOf(cart)),
    ]);
    return {
        amounts: amountsOf(cart, coupons, {
            depositMode: ordering.depositMode,
            points: readPointsRules(points),
        }),
        coupons,
        depositMode: ordering.depositMode,
    };
}

export function adjustmentsOf(
    { lines }: Amounts,
    coupons: readonly CheckedCoupon[],
) {
    const promotionIds = new Map(
        coupons.map(({ code, promotionId }) => [code, promotionId]),
    );
    return lines
        .filter(({ part }) => part === AmountPart.Goods)
        .flatMap((line) =>
            [
                ...line.coupons.map(({ cents, code }) => ({
                    cents,
                    code,
                    promotion_id: promotionIds.get(code) ?? undefined,
                })),
                { cents: line.pointsCents, description: DiscountText.Points },
                { cents: line.packageCents, description: DiscountText.Package },
            ]
                .filter(({ cents }) => cents > 0)
                .map(({ cents, ...source }) => ({
                    ...source,
                    amount: toEuros(cents),
                    is_tax_inclusive: true,
                    item_id: line.lineId,
                })),
        );
}

export function changedPrices(lines: readonly CartRow[]): CartRow[] {
    return lines.filter(
        ({ choices, dishCents, package: copy, saved }) =>
            !saved.isTaxInclusive ||
            !saved.isCustomPrice ||
            roundToCents(saved.unitPrice) !==
                priceOfPiece({ choices, dishCents }) ||
            choices.some(
                ({ priceCents }, index) =>
                    priceCents !== saved.choices[index]?.priceCents,
            ) ||
            !isDeepStrictEqual(copy?.price, saved.package?.price),
    );
}

async function readDepositProduct(scope: MedusaContainer) {
    const { data } = await scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({
            entity: 'product',
            fields: ['id', 'title', 'variants.id'],
            filters: { handle: HiddenProduct.Deposit },
        });
    const { id, title, variants } = DepositProduct.parse(data[0]);
    const [variant] = variants;
    if (variant === undefined) {
        throw new Error('The hidden product for a deposit has no variant.');
    }
    return { id, title, variantId: variant.id };
}

async function writeDeposit(
    scope: MedusaContainer,
    { depositLine, id: cartId, lines }: ShopCart,
    cents: number,
): Promise<WrittenAmounts['deposit']> {
    const service = scope.resolve(Modules.CART);
    if (depositLine !== null) {
        if (cents === 0) {
            await service.softDeleteLineItems([depositLine.id]);
            return { removed: depositLine.id };
        }
        if (roundToCents(depositLine.unitPrice) === cents) {
            return null;
        }
        await service.updateLineItems(depositLine.id, {
            unit_price: toEuros(cents),
        });
        return { changed: depositLine.id, unitPrice: depositLine.unitPrice };
    }
    if (cents === 0) {
        return null;
    }
    const product = await readDepositProduct(scope);
    const [added] = await service.addLineItems(cartId, [
        {
            is_custom_price: true,
            is_discountable: false,
            is_tax_inclusive: true,
            metadata: { kind: LineKind.Deposit },
            product_id: product.id,
            product_title: product.title,
            quantity: 1,
            requires_shipping: lines.some(
                ({ requiresShipping }) => requiresShipping,
            ),
            title: product.title,
            unit_price: toEuros(cents),
            variant_id: product.variantId,
        },
    ]);
    return added ? { added: added.id } : null;
}

async function writePrices(
    scope: MedusaContainer,
    lines: readonly CartRow[],
): Promise<void> {
    if (lines.length === 0) {
        return;
    }
    await scope.resolve(Modules.CART).updateLineItems(
        lines.map(({ choices, dishCents, id, package: copy }) => ({
            selector: { id },
            data: {
                is_custom_price: true,
                is_tax_inclusive: true,
                metadata: { choices, package: copy },
                unit_price: toEuros(priceOfPiece({ choices, dishCents })),
            },
        })),
    );
}

function linkOf({ cartId, promotionId }: CouponLink) {
    return {
        [Modules.CART]: { cart_id: cartId },
        [Modules.PROMOTION]: { promotion_id: promotionId },
    };
}

function missingLinks(
    { id: cartId, promotions }: ShopCart,
    coupons: readonly CheckedCoupon[],
): CouponLink[] {
    const linked = new Set(promotions.map(({ id }) => id));
    return coupons.flatMap(({ problem, promotionId }) =>
        problem === null && promotionId !== null && !linked.has(promotionId)
            ? [{ cartId, promotionId }]
            : [],
    );
}

export function depositOnOwnLine(lines: Amounts['lines']): number {
    return sumOf(
        lines.filter(({ part }) => part === AmountPart.Deposit),
        ({ netCents }) => netCents,
    );
}

function isSameOrder(
    first: readonly string[],
    second: readonly string[],
): boolean {
    return (
        first.length === second.length &&
        first.every((name, index) => name === second[index])
    );
}

async function undoDiscountOrder(
    scope: MedusaContainer,
    { cartId, discountOrder }: WrittenAmounts,
): Promise<void> {
    if (discountOrder === null) {
        return;
    }
    const notes = await readNotes(scope, cartId);
    if (isSameOrder(notes.discountOrder, discountOrder.after)) {
        await changeNotes(scope, {
            cartId,
            notes: { discountOrder: discountOrder.before },
        });
    }
}

async function undoPrices(
    scope: MedusaContainer,
    prices: WrittenAmounts['prices'],
): Promise<void> {
    if (prices.length === 0) {
        return;
    }
    const service = scope.resolve(Modules.CART);
    const current = z
        .array(LineWithPrice)
        .parse(
            await service.listLineItems(
                { id: prices.map(({ id }) => id) },
                { select: ['id', 'unit_price'] },
            ),
        );
    const untouched = prices.filter(({ id, writtenCents }) =>
        current.some(
            (line) =>
                line.id === id &&
                roundToCents(line.unit_price) === writtenCents,
        ),
    );
    if (untouched.length > 0) {
        await service.updateLineItems(
            untouched.map(({ id, saved }) => ({
                selector: { id },
                data: {
                    is_custom_price: saved.isCustomPrice,
                    is_tax_inclusive: saved.isTaxInclusive,
                    metadata: {
                        choices: saved.choices,
                        package: saved.package,
                    },
                    unit_price: saved.unitPrice,
                },
            })),
        );
    }
}

async function undoDeposit(
    scope: MedusaContainer,
    deposit: WrittenAmounts['deposit'],
): Promise<void> {
    if (deposit === null) {
        return;
    }
    const service = scope.resolve(Modules.CART);
    if ('added' in deposit) {
        await service.softDeleteLineItems([deposit.added]);
    } else if ('removed' in deposit) {
        await service.restoreLineItems([deposit.removed]);
    } else {
        await service.updateLineItems(deposit.changed, {
            unit_price: deposit.unitPrice,
        });
    }
}

export async function undoAmounts(
    scope: MedusaContainer,
    written: WrittenAmounts,
): Promise<void> {
    const service = scope.resolve(Modules.CART);
    const { addedAdjustments, links, removedAdjustments } = written;
    if (addedAdjustments.length > 0) {
        await service.softDeleteLineItemAdjustments([...addedAdjustments]);
    }
    if (removedAdjustments.length > 0) {
        await service.restoreLineItemAdjustments([...removedAdjustments]);
    }
    await undoDiscountOrder(scope, written);
    if (links.length > 0) {
        await scope
            .resolve(ContainerRegistrationKeys.LINK)
            .dismiss(links.map(linkOf));
    }
    await undoDeposit(scope, written.deposit);
    await undoPrices(scope, written.prices);
}

function withoutCode({ adjustments }: ShopCart): string[] {
    return adjustments.flatMap(({ code, id }) => (code === null ? [id] : []));
}

export async function applyAmounts(
    scope: MedusaContainer,
    cartId: string,
): Promise<WrittenAmounts> {
    const cart = await readCart(scope, cartId);
    const { amounts, coupons } = await calculateCart(scope, cart);
    const service = scope.resolve(Modules.CART);
    const written: WrittenAmounts = {
        addedAdjustments: [],
        cartId,
        deposit: null,
        discountOrder: null,
        links: [],
        prices: [],
        removedAdjustments: [],
    };
    try {
        const changed = changedPrices(cart.lines);
        await writePrices(scope, changed);
        written.prices = changed.map((line) => ({
            id: line.id,
            saved: line.saved,
            writtenCents: priceOfPiece(line),
        }));
        written.deposit = await writeDeposit(
            scope,
            cart,
            depositOnOwnLine(amounts.lines),
        );
        const links = missingLinks(cart, coupons);
        if (links.length > 0) {
            await scope
                .resolve(ContainerRegistrationKeys.LINK)
                .create(links.map(linkOf));
            written.links = links;
        }
        const before = cart.notes.discountOrder;
        const after = discountOrderOf(cart, coupons);
        if (!isSameOrder(before, after)) {
            await changeNotes(scope, {
                cartId,
                notes: { discountOrder: after },
            });
            written.discountOrder = { after, before };
        }
        const wanted = adjustmentsOf(amounts, coupons);
        if (wanted.length > 0 || cart.adjustments.length > 0) {
            const added = await service.setLineItemAdjustments(cartId, wanted);
            written.addedAdjustments = added.map(({ id }) => id);
            written.removedAdjustments = withoutCode(cart);
        }
        return written;
    } catch (error) {
        await undoAmounts(scope, written);
        throw error;
    }
}
