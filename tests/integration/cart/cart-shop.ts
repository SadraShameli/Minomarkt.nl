import { randomUUID } from 'node:crypto';

import type { MedusaContainer } from '@medusajs/framework/types';
import {
    ContainerRegistrationKeys,
    Modules,
    PriceListStatus,
    ProductStatus,
} from '@medusajs/framework/utils';
import { createPriceListsWorkflow } from '@medusajs/medusa/core-flows';
import { PACKAGE_TYPE } from '@minomarkt/medusa/src/lib/hidden-products';
import { PACKAGES_MODULE } from '@minomarkt/medusa/src/modules/packages/index';
import type { PackagesService } from '@minomarkt/medusa/src/modules/packages/service';
import { SYSTEM_MODULE } from '@minomarkt/medusa/src/modules/system/index';
import type { SystemService } from '@minomarkt/medusa/src/modules/system/service';
import { makeSession } from '@minomarkt/medusa/src/workflows/account/customer-token';
import {
    type CouponDiscount,
    CouponInput,
} from '@minomarkt/medusa/src/workflows/customers/coupon-input';
import { startMakingCoupon } from '@minomarkt/medusa/src/workflows/customers/start-coupon';
import { DiscountKind } from '@minomarkt/money';
import { ShopProblem } from '@minomarkt/shared/problems';
import { CartAnswer, CartView } from '@minomarkt/shared/shapes/cart';
import type { CouponConditions } from '@minomarkt/shared/shapes/coupon';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import { PriceRule } from '@minomarkt/shared/values/catalogue';
import { VatClass } from '@minomarkt/shared/values/order';
import { Channel } from '@minomarkt/shared/values/people';
import type { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { subHours } from 'date-fns';
import { z } from 'zod';

import {
    dishesOf,
    type MadeProduct,
    makeProduct,
} from '../catalogue/catalogue.ts';
import { questionOf } from '../customers/invented-owner.ts';
import type { StartedShop } from '../start.ts';

export type CartShop = Pick<StartedShop, 'ask' | 'scope'>;

export type DishDetailsInput = Partial<{
    available: boolean;
    deposit_cents: number;
    extras: string[];
    one_per_order: boolean;
    order_until: Date;
    preorder_day: string;
}>;

export interface MadePackage {
    readonly itemIds: readonly string[];
    readonly packageId: string;
}

const StoredCart = z.object({
    metadata: z.looseObject({
        shop: z.looseObject({ keptUntil: z.string() }),
    }),
    updated_at: z.coerce.date(),
});

const NO_CONDITIONS: CouponConditions = {
    allowedEmails: [],
    maximumCents: null,
    maximumPieces: null,
    minimumCents: null,
    notCategoryIds: [],
    notDishIds: [],
    notWithOffers: false,
    onlyCategoryIds: [],
    onlyDishIds: [],
    standsAlone: false,
    timesInTotal: null,
    timesPerPerson: null,
};

export const TEN_PERCENT: CouponDiscount = {
    kind: DiscountKind.Percent,
    percentHundredths: 1000,
};

export const THREE_EUROS: CouponDiscount = {
    amountCents: 300,
    kind: DiscountKind.Fixed,
};

const OK = 200;

let visitors = 0;

export async function makeDish(
    scope: MedusaContainer,
    title: string,
    euros: number,
    {
        categoryIds = [],
        details = {},
        weight,
    }: {
        categoryIds?: readonly string[];
        details?: DishDetailsInput;
        weight?: number;
    } = {},
): Promise<MadeProduct> {
    const made = await makeProduct(scope, euros, {
        status: ProductStatus.PUBLISHED,
    });
    await scope.resolve(Modules.PRODUCT).updateProducts(made.productId, {
        category_ids: [...categoryIds],
        title,
        ...(weight !== undefined && { weight }),
    });
    await dishesOf(scope).createDishDetails({
        product_id: made.productId,
        ...details,
    });
    const taxes = scope.resolve(Modules.TAX);
    const [low] = await taxes.listTaxRates({ code: VatClass.Low });
    await taxes.createTaxRateRules({
        reference: 'product',
        reference_id: made.productId,
        tax_rate_id: low?.id ?? '',
    });
    return made;
}

export async function putOnOffer(
    scope: MedusaContainer,
    { variantId }: MadeProduct,
    euros: number,
): Promise<void> {
    await createPriceListsWorkflow(scope).run({
        input: {
            price_lists_data: [
                {
                    description: 'Verzonnen aanbieding',
                    prices: [
                        {
                            amount: euros,
                            currency_code: 'eur',
                            variant_id: variantId,
                        },
                    ],
                    status: PriceListStatus.ACTIVE,
                    title: 'Verzonnen aanbieding',
                },
            ],
        },
    });
}

export async function makePackage(
    scope: MedusaContainer,
    dishes: readonly (readonly [dishId: string, pieces: number])[],
    discountCents: number,
): Promise<MadePackage> {
    const products = scope.resolve(Modules.PRODUCT);
    const [known] = await products.listProductTypes({ value: PACKAGE_TYPE });
    const type =
        known ?? (await products.createProductTypes({ value: PACKAGE_TYPE }));
    const { id: packageId } = await products.createProducts({
        handle: `pakket-${randomUUID()}`,
        status: ProductStatus.PUBLISHED,
        title: 'Verzonnen pakket',
        type_id: type.id,
    });
    const packages = scope.resolve<PackagesService>(PACKAGES_MODULE);
    await packages.createPackageDetails({
        price_rule: PriceRule.FixedDiscount,
        product_id: packageId,
        value: discountCents,
    });
    const items = await packages.createPackageItems(
        dishes.map(([dishId, pieces], position) => ({
            amount: pieces,
            package_id: packageId,
            position,
            product_id: dishId,
        })),
    );
    return { itemIds: items.map(({ id }) => id), packageId };
}

export async function changePriceRule(
    scope: MedusaContainer,
    { packageId }: MadePackage,
    rule: PriceRule,
    value: number,
): Promise<void> {
    const packages = scope.resolve<PackagesService>(PACKAGES_MODULE);
    const [details] = await packages.listPackageDetails({
        product_id: packageId,
    });
    await packages.updatePackageDetails({
        id: details?.id ?? '',
        price_rule: rule,
        value,
    });
}

export async function makeCoupon(
    scope: MedusaContainer,
    owner: StaffPerson,
    {
        conditions = {},
        discount = TEN_PERCENT,
        isWelcome = false,
    }: {
        conditions?: Partial<CouponConditions>;
        discount?: CouponDiscount;
        isWelcome?: boolean;
    } = {},
): Promise<{ readonly code: string; readonly id: string }> {
    const coupon = CouponInput.parse({
        code: `V${randomUUID().slice(0, 8)}`,
        conditions: { ...NO_CONDITIONS, ...conditions },
        discount,
        endsOn: null,
        isWelcome,
        startsOn: null,
    });
    const act = { channel: Channel.Dashboard, person: owner };
    const { code: confirmation } = await questionOf(
        startMakingCoupon(scope, act, coupon),
    );
    const { id } = await startMakingCoupon(scope, act, { confirmation });
    return { code: coupon.code, id };
}

export async function setCampaign(
    scope: MedusaContainer,
    promotionId: string,
    period: { ends_at?: Date; starts_at?: Date },
): Promise<void> {
    const promotions = scope.resolve(Modules.PROMOTION);
    const { campaign } = await promotions.retrievePromotion(promotionId, {
        relations: ['campaign'],
    });
    await promotions.updateCampaigns({ ...period, id: campaign?.id ?? '' });
}

export async function saveSetting(
    scope: MedusaContainer,
    group: SettingGroup,
    content: object,
): Promise<void> {
    await scope
        .resolve<SystemService>(SYSTEM_MODULE)
        .createSettings({ content: { ...content }, group });
}

export class Visitor {
    public cartId = '';
    private readonly address: string;
    private token: string | null = null;

    public constructor(private readonly shop: CartShop) {
        visitors += 1;
        this.address = `198.51.${100 + Math.floor(visitors / 250)}.${visitors % 250}`;
    }

    public static async withCart(
        shop: CartShop,
        customerId?: string,
    ): Promise<Visitor> {
        const visitor = new Visitor(shop);
        if (customerId !== undefined) {
            await visitor.signIn(customerId);
        }
        await visitor.start();
        return visitor;
    }

    public async signIn(customerId: string): Promise<void> {
        const { token } = await makeSession(this.shop.scope, {
            customerId,
            staySignedIn: false,
        });
        this.token = token;
    }

    public async start(): Promise<CartView> {
        const { body } = await this.post('', {});
        const answer = CartAnswer.parse(body);
        this.cartId = answer.cartId;
        return answer.cart;
    }

    public async read(): Promise<CartView> {
        const { body } = await this.ask(`/${this.cartId}`, {});
        return CartView.parse(body);
    }

    public async change(
        path: string,
        body: object = {},
        key: string = randomUUID(),
    ): Promise<CartView> {
        return this.viewOf(path, await this.send(path, { key, ...body }));
    }

    public async remove(path: string, body: object = {}): Promise<CartView> {
        return this.viewOf(path, await this.send(path, body, 'DELETE'));
    }

    public async refused(path: string, body: object = {}) {
        const answer = await this.post(`/${this.cartId}/${path}`, body);
        const { cart } = (answer.body ?? {}) as { cart?: unknown };
        return {
            cart: cart === undefined ? null : CartView.parse(cart),
            problem: ShopProblem.parse(answer.body),
            status: answer.status,
        };
    }

    public async codeOf(path: string, body: object = {}): Promise<string> {
        return (await this.refused(path, body)).problem.code;
    }

    public order(
        dishId: string,
        pieces = 1,
        choices: readonly object[] = [],
    ): Promise<CartView> {
        return this.change('dishes', { choices, dishId, pieces });
    }

    public orderPackage(
        { itemIds, packageId }: MadePackage,
        pieces = 1,
    ): Promise<CartView> {
        return this.change('packages', {
            items: itemIds.map((itemId) => ({ choices: [], itemId })),
            packageId,
            pieces,
        });
    }

    public async joinCarts(): Promise<CartView> {
        const { body } = await this.post(`/${this.cartId}/join`, {});
        const answer = CartAnswer.parse(body);
        this.cartId = answer.cartId;
        return answer.cart;
    }

    public async statusOfPost(path: string, body: object): Promise<number> {
        return (await this.post(`/${this.cartId}/${path}`, body)).status;
    }

    public async refusedReading() {
        const { body, status } = await this.ask(`/${this.cartId}`, {});
        return { problem: ShopProblem.parse(body), status };
    }

    private viewOf(
        path: string,
        answer: { readonly body: unknown; readonly status: number },
    ): CartView {
        if (answer.status !== OK) {
            const refusal = ShopProblem.safeParse(answer.body).data;
            throw new Error(
                `${path} was refused: ${answer.status} ${JSON.stringify(refusal)}`,
            );
        }
        return CartView.parse(answer.body);
    }

    private send(path: string, body: object, method = 'POST') {
        return this.ask(`/${this.cartId}/${path}`, {
            body: JSON.stringify({ key: randomUUID(), ...body }),
            method,
        });
    }

    private post(path: string, body: object) {
        return this.ask(path, {
            body: JSON.stringify({ key: randomUUID(), ...body }),
            method: 'POST',
        });
    }

    private async ask(path: string, request: RequestInit) {
        const response = await this.shop.ask(`/store/shop/cart${path}`, {
            ...request,
            headers: {
                'content-type': 'application/json',
                'x-visitor-ip': this.address,
                ...(this.token !== null && {
                    authorization: `Bearer ${this.token}`,
                }),
            },
        });
        const body: unknown = await response.json().catch(() => null);
        return { body, status: response.status };
    }
}

export async function passHours(
    scope: MedusaContainer,
    cartId: string,
    hours: number,
): Promise<void> {
    const database = scope.resolve(ContainerRegistrationKeys.PG_CONNECTION);
    const cart = () => database('cart').where({ id: cartId });
    const { metadata, updated_at } = StoredCart.parse(await cart().first());
    await cart().update({
        metadata: {
            ...metadata,
            shop: {
                ...metadata.shop,
                keptUntil: subHours(
                    metadata.shop.keptUntil,
                    hours,
                ).toISOString(),
            },
        },
        updated_at: subHours(updated_at, hours),
    });
}

export async function unpublish(
    scope: MedusaContainer,
    productId: string,
): Promise<void> {
    await scope
        .resolve(Modules.PRODUCT)
        .updateProducts(productId, { status: ProductStatus.DRAFT });
}
