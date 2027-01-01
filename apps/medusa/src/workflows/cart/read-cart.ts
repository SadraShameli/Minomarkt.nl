import type { MedusaContainer } from '@medusajs/framework/types';
import {
    ContainerRegistrationKeys,
    PriceListType,
    QueryContext,
} from '@medusajs/framework/utils';
import { priceOfPiece, roundToCents } from '@minomarkt/money';
import { choicePriceCents } from '@minomarkt/shared/choices/check-choices';
import { ProblemCode } from '@minomarkt/shared/problems';
import { CartNotes } from '@minomarkt/shared/shapes/cart';
import { PackageLine } from '@minomarkt/shared/shapes/catalogue';
import { type LineChoice, LineChoices } from '@minomarkt/shared/shapes/choices';
import { DEFAULT_LOCALE } from '@minomarkt/shared/values/locale';
import { z } from 'zod';

import { throwProblem } from '~/lib/problem';
import { CHOICES_MODULE } from '~/modules/choices/index';
import type { ChoicesService } from '~/modules/choices/service';
import { ORDERS_MODULE } from '~/modules/orders/index';
import type { OrdersService } from '~/modules/orders/service';
import { orderAddresses } from '~/workflows/orders/order-addresses';

import { type PackagesNow, readPackagesNow } from './package-on-menu';

const HUNDREDTHS = 100;

export const LineKind = { Deposit: 'deposit' } as const;

export type LineKind = (typeof LineKind)[keyof typeof LineKind];

export const NEW_NOTES: CartNotes = {
    pickup: null,
    way: null,
    method: null,
    pointsWanted: 0,
    discountOrder: [],
    rememberedWelcome: false,
    removedLines: [],
    handledActions: [],
    pickupByShop: false,
    pickupConfirmed: false,
    measuring: null,
    note: '',
    keptUntil: null,
    language: DEFAULT_LOCALE,
};

export const StoredNotes = CartNotes.partial().transform(
    (notes): CartNotes => ({ ...NEW_NOTES, ...notes }),
);

export const LineWords = z.object({
    name: z.string(),
    packageName: z.string().nullable(),
    choices: z.array(
        z.object({
            choiceId: z.string().nullable(),
            groupTitle: z.string(),
            label: z.string(),
        }),
    ),
});
export type LineWords = z.infer<typeof LineWords>;

export const LineNotes = z.object({
    choices: LineChoices,
    package: PackageLine.nullable(),
    position: z.int().nonnegative(),
    words: LineWords.nullable().default(null),
});
export type LineNotes = z.infer<typeof LineNotes>;

interface DishItem {
    readonly item: Item;
    readonly notes: LineNotes;
}

const DepositNotes = z.object({ kind: z.literal(LineKind.Deposit) });

const Item = z.object({
    id: z.string(),
    title: z.string(),
    product_id: z.string(),
    variant_id: z.string(),
    quantity: z.number(),
    unit_price: z.number(),
    is_tax_inclusive: z.boolean(),
    is_custom_price: z.boolean(),
    requires_shipping: z.boolean(),
    metadata: z.unknown(),
    adjustments: z
        .array(
            z.object({
                amount: z.number(),
                code: z.string().nullable(),
                description: z.string().nullable(),
                id: z.string(),
            }),
        )
        .nullish(),
    tax_lines: z.array(z.object({ rate: z.number() })).nullish(),
});
type Item = z.infer<typeof Item>;

const StoredCart = z.object({
    id: z.string(),
    email: z.string().nullable(),
    region_id: z.string(),
    currency_code: z.string(),
    metadata: z.object({ shop: StoredNotes.optional() }).nullable(),
    customer: z
        .object({
            id: z.string(),
            email: z.string().nullable(),
            has_account: z.boolean(),
        })
        .nullish(),
    shipping_address: z
        .object({
            id: z.string(),
            first_name: z.string().nullable(),
            last_name: z.string().nullable(),
            phone: z.string().nullable(),
        })
        .nullish(),
    promotions: z
        .array(z.object({ id: z.string(), code: z.string() }).nullish())
        .nullish(),
    items: z.array(Item).nullish(),
});
type StoredCart = z.infer<typeof StoredCart>;

const SAVED_FIELDS = [
    'id',
    'email',
    'region_id',
    'currency_code',
    'metadata',
    'customer.id',
    'customer.email',
    'customer.has_account',
    'shipping_address.id',
    'shipping_address.first_name',
    'shipping_address.last_name',
    'shipping_address.phone',
    'promotions.id',
    'promotions.code',
    'items.id',
    'items.is_custom_price',
    'items.is_tax_inclusive',
    'items.metadata',
    'items.product_id',
    'items.quantity',
    'items.requires_shipping',
    'items.title',
    'items.unit_price',
    'items.variant_id',
] as const;

const AMOUNT_FIELDS = [
    'items.adjustments.amount',
    'items.adjustments.code',
    'items.adjustments.description',
    'items.adjustments.id',
    'items.tax_lines.rate',
] as const;

const OrderOfCart = z.array(z.object({ order_id: z.string() }));

const PricedVariants = z.array(
    z.object({
        id: z.string(),
        calculated_price: z
            .object({
                calculated_amount: z.number().nullable(),
                original_amount: z.number().nullable(),
                calculated_price: z.object({
                    price_list_type: z.string().nullable(),
                }),
            })
            .nullish(),
    }),
);

const DishRows = z.array(
    z.object({
        id: z.string(),
        categories: z.array(z.object({ mpath: z.string() })).nullish(),
        dish_details: z.object({ deposit_cents: z.number() }).nullish(),
    }),
);

export interface PriceRegion {
    readonly currencyCode: string;
    readonly regionId: string;
}

export interface TodayPrice {
    readonly cents: number;
    readonly isOffer: boolean;
}

export interface SavedPrice {
    readonly choices: LineChoices;
    readonly isCustomPrice: boolean;
    readonly isTaxInclusive: boolean;
    readonly package: PackageLine | null;
    readonly unitPrice: number;
}

export interface SavedRow {
    readonly choices: LineChoices;
    readonly dishId: string;
    readonly id: string;
    readonly name: string;
    readonly package: PackageLine | null;
    readonly pieces: number;
    readonly position: number;
}

export interface CartRow extends SavedRow {
    readonly categoryIds: readonly string[];
    readonly depositCents: number;
    readonly dishCents: number;
    readonly isOffer: boolean;
    readonly requiresShipping: boolean;
    readonly saved: SavedPrice;
    readonly variantId: string;
    readonly vatRate: number | null;
}

export interface SavedCart extends PriceRegion {
    readonly addressId: string | null;
    readonly customer: {
        readonly email: string | null;
        readonly id: string;
    } | null;
    readonly email: string | null;
    readonly firstName: string | null;
    readonly id: string;
    readonly lastName: string | null;
    readonly lines: readonly SavedRow[];
    readonly notes: CartNotes;
    readonly phone: string | null;
    readonly promotions: readonly {
        readonly code: string;
        readonly id: string;
    }[];
}

export interface ShopCart extends SavedCart {
    readonly adjustments: readonly {
        readonly amount: number;
        readonly code: string | null;
        readonly description: string | null;
        readonly id: string;
    }[];
    readonly depositLine: {
        readonly id: string;
        readonly name: string;
        readonly pieces: number;
        readonly unitPrice: number;
    } | null;
    readonly lines: readonly CartRow[];
    readonly lostPackageKeys: readonly string[];
}

interface PricesNow {
    readonly choiceCents: ReadonlyMap<string, number>;
    readonly dishes: ReadonlyMap<string, TodayPrice>;
}

interface ChoiceOfDish {
    readonly choiceId: string;
    readonly dishId: string;
}

function keyOf({ choiceId, dishId }: ChoiceOfDish): string {
    return `${dishId}:${choiceId}`;
}

async function readTodayPrices(
    scope: MedusaContainer,
    { currencyCode, regionId }: PriceRegion,
    variantIds: readonly string[],
): Promise<Map<string, TodayPrice>> {
    if (variantIds.length === 0) {
        return new Map();
    }
    const { data } = await scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({
            entity: 'product_variant',
            fields: [
                'id',
                'calculated_price.calculated_amount',
                'calculated_price.calculated_price.price_list_type',
                'calculated_price.original_amount',
            ],
            filters: { id: [...new Set(variantIds)] },
            context: {
                calculated_price: QueryContext({
                    currency_code: currencyCode,
                    region_id: regionId,
                }),
            },
        });
    return new Map(
        PricedVariants.parse(data).flatMap(({ id, calculated_price: price }) =>
            price?.calculated_amount == null
                ? []
                : [
                      [
                          id,
                          {
                              cents: roundToCents(price.calculated_amount),
                              isOffer:
                                  price.calculated_price.price_list_type ===
                                      PriceListType.SALE &&
                                  price.calculated_amount !==
                                      price.original_amount,
                          },
                      ] as const,
                  ],
        ),
    );
}

async function readChosen(
    scope: MedusaContainer,
    chosen: readonly ChoiceOfDish[],
) {
    if (chosen.length === 0) {
        return {
            ownCents: new Map<string, number | null>(),
            variantIds: new Map<string, string>(),
        };
    }
    const service = scope.resolve<ChoicesService>(CHOICES_MODULE);
    const choiceIds = [...new Set(chosen.map(({ choiceId }) => choiceId))];
    const dishIds = [...new Set(chosen.map(({ dishId }) => dishId))];
    const [choices, ownRows] = await Promise.all([
        service.listChoices({ id: choiceIds }),
        service.listDishChoices({
            choice_id: choiceIds,
            product_id: dishIds,
        }),
    ]);
    return {
        ownCents: new Map(
            ownRows.map((row) => [
                keyOf({ choiceId: row.choice_id, dishId: row.product_id }),
                row.price_cents,
            ]),
        ),
        variantIds: new Map(
            choices.map(({ id, variant_id }) => [id, variant_id]),
        ),
    };
}

async function readPricesNow(
    scope: MedusaContainer,
    region: PriceRegion,
    dishVariantIds: readonly string[],
    chosen: readonly ChoiceOfDish[],
): Promise<PricesNow> {
    const { ownCents, variantIds } = await readChosen(scope, chosen);
    const prices = await readTodayPrices(scope, region, [
        ...dishVariantIds,
        ...variantIds.values(),
    ]);
    return {
        choiceCents: new Map(
            chosen.flatMap((choice) => {
                const key = keyOf(choice);
                const price = prices.get(variantIds.get(choice.choiceId) ?? '');
                return price === undefined
                    ? []
                    : [
                          [
                              key,
                              choicePriceCents(
                                  price.cents,
                                  ownCents.get(key) ?? null,
                              ),
                          ] as const,
                      ];
            }),
        ),
        dishes: prices,
    };
}

export async function readDishRows(
    scope: MedusaContainer,
    dishIds: readonly string[],
): Promise<Map<string, z.infer<typeof DishRows>[number]>> {
    if (dishIds.length === 0) {
        return new Map();
    }
    const { data } = await scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({
            entity: 'product',
            fields: ['id', 'categories.mpath', 'dish_details.deposit_cents'],
            filters: { id: [...new Set(dishIds)] },
        });
    return new Map(DishRows.parse(data).map((dish) => [dish.id, dish]));
}

export function categoryIdsOf(paths: readonly { mpath: string }[]): string[] {
    return [
        ...new Set(
            paths.flatMap(({ mpath }) => mpath.split('.').filter(Boolean)),
        ),
    ];
}

function savedDishCents(item: Item, choices: LineChoices): number {
    return Math.max(
        0,
        roundToCents(item.unit_price) - priceOfPiece({ choices, dishCents: 0 }),
    );
}

function vatRateOf({ tax_lines }: Item): number | null {
    const [taxLine] = tax_lines ?? [];
    return taxLine ? Math.round(taxLine.rate * HUNDREDTHS) : null;
}

function withPriceNow(
    copy: PackageLine | null,
    { lostKeys, prices }: PackagesNow,
): PackageLine | null {
    return copy === null || lostKeys.includes(copy.key)
        ? copy
        : { ...copy, price: prices.get(copy.packageId) ?? copy.price };
}

async function readStoredCart(
    scope: MedusaContainer,
    cartId: string,
    fields: readonly string[],
): Promise<StoredCart> {
    const { data } = await scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({
            entity: 'cart',
            fields: [...fields],
            filters: { id: cartId },
        });
    return data[0] === undefined
        ? throwProblem(ProblemCode.NotFound, {})
        : StoredCart.parse(data[0]);
}

function depositOf({ items }: StoredCart): Item | undefined {
    return items?.find(
        ({ metadata }) => DepositNotes.safeParse(metadata).success,
    );
}

function dishItemsOf(cart: StoredCart): DishItem[] {
    const deposit = depositOf(cart);
    return (cart.items ?? [])
        .filter((item) => item !== deposit)
        .map((item) => ({ item, notes: LineNotes.parse(item.metadata) }));
}

function savedRowOf({ item, notes }: DishItem): SavedRow {
    return {
        choices: notes.choices,
        dishId: item.product_id,
        id: item.id,
        name: item.title,
        package: notes.package,
        pieces: item.quantity,
        position: notes.position,
    };
}

function inOrder<Row extends SavedRow>(lines: readonly Row[]): Row[] {
    return lines.toSorted(
        (first, second) =>
            first.position - second.position ||
            first.id.localeCompare(second.id),
    );
}

function withoutLines(cart: StoredCart): Omit<SavedCart, 'lines'> {
    return {
        addressId: cart.shipping_address?.id ?? null,
        currencyCode: cart.currency_code,
        customer: cart.customer?.has_account
            ? { email: cart.customer.email, id: cart.customer.id }
            : null,
        email: cart.email,
        firstName: cart.shipping_address?.first_name ?? null,
        id: cart.id,
        lastName: cart.shipping_address?.last_name ?? null,
        notes: cart.metadata?.shop ?? NEW_NOTES,
        phone: cart.shipping_address?.phone ?? null,
        promotions: (cart.promotions ?? []).filter(
            (promotion) => promotion != null,
        ),
        regionId: cart.region_id,
    };
}

export async function readSavedCart(
    scope: MedusaContainer,
    cartId: string,
): Promise<SavedCart> {
    const stored = await readStoredCart(scope, cartId, SAVED_FIELDS);
    return {
        ...withoutLines(stored),
        lines: inOrder(dishItemsOf(stored).map(savedRowOf)),
    };
}

export async function readCart(
    scope: MedusaContainer,
    cartId: string,
): Promise<ShopCart> {
    const stored = await readStoredCart(scope, cartId, [
        ...SAVED_FIELDS,
        ...AMOUNT_FIELDS,
    ]);
    const cart = withoutLines(stored);
    const deposit = depositOf(stored);
    const dishItems = dishItemsOf(stored);

    const [dishes, prices, packages] = await Promise.all([
        readDishRows(
            scope,
            dishItems.map(({ item }) => item.product_id),
        ),
        readPricesNow(
            scope,
            cart,
            dishItems.map(({ item }) => item.variant_id),
            dishItems.flatMap(({ item, notes }) =>
                notes.choices.map(({ choiceId }) => ({
                    choiceId,
                    dishId: item.product_id,
                })),
            ),
        ),
        readPackagesNow(
            scope,
            dishItems.flatMap(({ notes }) => notes.package ?? []),
        ),
    ]);

    const lines = dishItems.map(({ item, notes }): CartRow => {
        const dish = dishes.get(item.product_id);
        const price = prices.dishes.get(item.variant_id);
        return {
            ...savedRowOf({ item, notes }),
            categoryIds: categoryIdsOf(dish?.categories ?? []),
            choices: notes.choices.map((choice): LineChoice => ({
                ...choice,
                priceCents:
                    prices.choiceCents.get(
                        keyOf({
                            choiceId: choice.choiceId,
                            dishId: item.product_id,
                        }),
                    ) ?? choice.priceCents,
            })),
            depositCents: dish?.dish_details?.deposit_cents ?? 0,
            dishCents: price?.cents ?? savedDishCents(item, notes.choices),
            isOffer: price?.isOffer ?? false,
            package: withPriceNow(notes.package, packages),
            requiresShipping: item.requires_shipping,
            saved: {
                choices: notes.choices,
                isCustomPrice: item.is_custom_price,
                isTaxInclusive: item.is_tax_inclusive,
                package: notes.package,
                unitPrice: item.unit_price,
            },
            variantId: item.variant_id,
            vatRate: vatRateOf(item),
        };
    });

    return {
        ...cart,
        adjustments: (stored.items ?? []).flatMap(
            ({ adjustments }) => adjustments ?? [],
        ),
        depositLine: deposit
            ? {
                  id: deposit.id,
                  name: deposit.title,
                  pieces: deposit.quantity,
                  unitPrice: deposit.unit_price,
              }
            : null,
        lines: inOrder(lines),
        lostPackageKeys: packages.lostKeys,
    };
}

export async function findOrderOfCart(
    scope: MedusaContainer,
    cartId: string,
): Promise<string | null> {
    const { data } = await scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({
            entity: 'order_cart',
            fields: ['order_id'],
            filters: { cart_id: cartId },
        });
    const [link] = OrderOfCart.parse(data);
    return link?.order_id ?? null;
}

async function requireNoOrder(
    scope: MedusaContainer,
    cartId: string,
): Promise<void> {
    const orderId = await findOrderOfCart(scope, cartId);
    if (orderId === null) {
        return;
    }
    const [record] = await scope
        .resolve<OrdersService>(ORDERS_MODULE)
        .listOrderRecords({ order_id: orderId }, { take: 1 });
    if (record === undefined) {
        throwProblem(ProblemCode.Busy, {});
    }
    const { access_key: key, visible_number: number } = record;
    const { address } = orderAddresses(String(number), key);
    throwProblem(ProblemCode.CartAlreadyOrdered, { address });
}

export async function readOpenSavedCart(
    scope: MedusaContainer,
    cartId: string,
): Promise<SavedCart> {
    const [cart] = await Promise.all([
        readSavedCart(scope, cartId),
        requireNoOrder(scope, cartId),
    ]);
    return cart;
}

export async function readOpenCart(
    scope: MedusaContainer,
    cartId: string,
): Promise<ShopCart> {
    const [cart] = await Promise.all([
        readCart(scope, cartId),
        requireNoOrder(scope, cartId),
    ]);
    return cart;
}
