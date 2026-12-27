import { randomUUID } from 'node:crypto';

import type {
    InferTypeOf,
    MedusaContainer,
    OrderLineItemDTO,
} from '@medusajs/framework/types';
import {
    ContainerRegistrationKeys,
    Modules,
    ProductStatus,
} from '@medusajs/framework/utils';
import {
    createInventoryLevelsWorkflow,
    createProductsWorkflow,
} from '@medusajs/medusa/core-flows';
import { PaymentChoice } from '@minomarkt/infra/local/mollie/store';
import { PACKAGE_TYPE } from '@minomarkt/medusa/src/lib/hidden-products';
import { CHOICES_MODULE } from '@minomarkt/medusa/src/modules/choices/index';
import type { ChoicesService } from '@minomarkt/medusa/src/modules/choices/service';
import { COUPONS_MODULE } from '@minomarkt/medusa/src/modules/coupons/index';
import type { CouponRule } from '@minomarkt/medusa/src/modules/coupons/models/coupon-rule';
import type { CouponsService } from '@minomarkt/medusa/src/modules/coupons/service';
import { DISH_MODULE } from '@minomarkt/medusa/src/modules/dish/index';
import type { DishService } from '@minomarkt/medusa/src/modules/dish/service';
import { readRecord } from '@minomarkt/medusa/src/modules/orders/history';
import { ORDERS_MODULE } from '@minomarkt/medusa/src/modules/orders/index';
import type { OrdersService } from '@minomarkt/medusa/src/modules/orders/service';
import { PACKAGES_MODULE } from '@minomarkt/medusa/src/modules/packages/index';
import type { PackagesService } from '@minomarkt/medusa/src/modules/packages/service';
import { PAYMENTS_MODULE } from '@minomarkt/medusa/src/modules/payments/index';
import type { PaymentsService } from '@minomarkt/medusa/src/modules/payments/service';
import { POINTS_MODULE } from '@minomarkt/medusa/src/modules/points/index';
import type { PointsService } from '@minomarkt/medusa/src/modules/points/service';
import { SYSTEM_MODULE } from '@minomarkt/medusa/src/modules/system/index';
import type { SystemService } from '@minomarkt/medusa/src/modules/system/service';
import { forgetSettings } from '@minomarkt/medusa/src/modules/system/settings/read';
import { addCoupon } from '@minomarkt/medusa/src/workflows/cart/add-coupon';
import { addDish } from '@minomarkt/medusa/src/workflows/cart/add-dish';
import { addPackage } from '@minomarkt/medusa/src/workflows/cart/add-package';
import { calculateCart } from '@minomarkt/medusa/src/workflows/cart/apply-amounts';
import { SHOP_COUPONS } from '@minomarkt/medusa/src/workflows/cart/check-coupon';
import { makeCart } from '@minomarkt/medusa/src/workflows/cart/make-cart';
import { readCart } from '@minomarkt/medusa/src/workflows/cart/read-cart';
import { setDetails } from '@minomarkt/medusa/src/workflows/cart/set-details';
import { setPoints } from '@minomarkt/medusa/src/workflows/cart/set-points';
import { startPayment } from '@minomarkt/medusa/src/workflows/payments/start-payment';
import type { OrderCartInput } from '@minomarkt/medusa/src/workflows/place/check-before-order';
import { placeOrder } from '@minomarkt/medusa/src/workflows/place/place-order';
import {
    type OrderMoney,
    readOrderMoney,
} from '@minomarkt/medusa/src/workflows/place/read-order-money';
import {
    ledgerRowOf,
    readRows,
    standingRows,
} from '@minomarkt/medusa/src/workflows/place/write-amount-rows';
import { type LedgerRow, toEuros } from '@minomarkt/money';
import { addDays, dayOf } from '@minomarkt/shared/dates';
import type { DishOrder } from '@minomarkt/shared/shapes/cart';
import type { PackagePrice } from '@minomarkt/shared/shapes/catalogue';
import type { ChosenTime } from '@minomarkt/shared/shapes/pickup';
import type { Actor } from '@minomarkt/shared/shapes/staff';
import { ChoiceKind, PriceRule } from '@minomarkt/shared/values/catalogue';
import {
    PaymentOutcome,
    PayMethod,
    RefundState,
    VatClass,
    WayToPay,
} from '@minomarkt/shared/values/order';
import { ActorKind, Channel, Role } from '@minomarkt/shared/values/people';
import type { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { inventStaff } from '../integration/money/invented-order.ts';
import type { StartedShop } from '../integration/start.ts';
import type { TestMollie } from './mollie.ts';

const StockItems = z.array(z.object({ inventory_item_id: z.string() }));

const MESSAGE_PATH = '/wp-json/mollie/v1/webhook';
const FIRST_HOUR = 13;
const OFFERED_HOURS = 7;
const OFFERED_DAYS = 5;

const BACK: readonly RefundState[] = [RefundState.AtMollie, RefundState.Done];

export interface NewDish {
    readonly depositCents?: number;
    readonly priceCents: number;
    readonly stock?: number;
    readonly vat?: VatClass;
}

export interface TestDish {
    readonly id: string;
    readonly variantId: string;
}

export interface NewChoice {
    readonly label: string;
    readonly priceCents?: number;
    readonly stock?: number;
}

export interface NewChoiceGroup {
    readonly choices: readonly NewChoice[];
    readonly dishId: string;
    readonly isRequired?: boolean;
    readonly kind?: ChoiceKind;
    readonly shownWhen?: {
        readonly choiceIds: readonly string[];
        readonly groupId: string;
    };
}

export interface TestChoiceGroup {
    readonly choiceIds: readonly string[];
    readonly id: string;
}

export interface NewCoupon {
    readonly amountCents?: number;
    readonly isPerProduct?: boolean;
    readonly percent?: number;
    readonly rule?: Partial<
        Pick<InferTypeOf<typeof CouponRule>, 'minimum_cents' | 'stands_alone'>
    >;
}

export interface NewPackage {
    readonly items: readonly {
        readonly dishId: string;
        readonly pieces: number;
    }[];
    readonly price: PackagePrice;
}

export interface NewCart {
    readonly coupons?: readonly string[];
    readonly customerId?: string;
    readonly dishes?: readonly (Pick<DishOrder, 'dishId'> &
        Partial<DishOrder>)[];
    readonly email?: string;
    readonly packageIds?: readonly string[];
    readonly pickup?: ChosenTime;
    readonly points?: number;
}

export interface TestOrder {
    readonly cartId: string;
    readonly orderId: string;
    readonly payAddress: string | null;
}

function valueOf(price: PackagePrice): number {
    switch (price.rule) {
        case PriceRule.Sum: {
            return 0;
        }
        case PriceRule.Percent: {
            return price.percentHundredths;
        }
        case PriceRule.FixedDiscount: {
            return price.discountCents;
        }
        case PriceRule.FixedPrice: {
            return price.priceCents;
        }
    }
}

function sumOf<Row>(
    rows: readonly Row[],
    centsOf: (row: Row) => number,
): number {
    return rows.reduce((sum, row) => sum + centsOf(row), 0);
}

export class MoneyShop<Mollie extends TestMollie = TestMollie> {
    public readonly scope: MedusaContainer;
    private times = 0;

    public constructor(
        public readonly started: StartedShop,
        public readonly mollie: Mollie,
    ) {
        this.scope = started.scope;
    }

    public async stop(): Promise<void> {
        try {
            await this.started.stop();
        } finally {
            await this.mollie.stop();
        }
    }

    public async changeSettings(
        group: SettingGroup,
        fields: Readonly<Record<string, unknown>>,
    ): Promise<void> {
        await this.scope.resolve<SystemService>(SYSTEM_MODULE).changeSetting({
            change: (stored) => ({ ...stored, ...fields }),
            group,
            person: null,
        });
        forgetSettings(group);
    }

    public async newDish({
        depositCents = 0,
        priceCents,
        stock,
        vat = VatClass.Low,
    }: NewDish): Promise<TestDish> {
        const dish = await this.newProduct(priceCents, stock);
        const taxes = this.scope.resolve(Modules.TAX);
        const [rate] = await taxes.listTaxRates({ code: vat });
        if (!rate) {
            throw new Error(`The new shop has no VAT rate "${vat}".`);
        }
        await taxes.createTaxRateRules({
            reference: 'product',
            reference_id: dish.id,
            tax_rate_id: rate.id,
        });
        await this.scope.resolve<DishService>(DISH_MODULE).createDishDetails({
            allergens_checked_at: new Date(),
            deposit_cents: depositCents,
            product_id: dish.id,
        });
        return dish;
    }

    public async newChoiceGroup({
        choices,
        dishId,
        isRequired = false,
        kind = ChoiceKind.Single,
        shownWhen,
    }: NewChoiceGroup): Promise<TestChoiceGroup> {
        const service = this.scope.resolve<ChoicesService>(CHOICES_MODULE);
        const name = `Keuze ${randomUUID()}`;
        const group = await service.createChoiceGroups({
            kind,
            required: isRequired,
            shown_when_choice_ids: [...(shownWhen?.choiceIds ?? [])],
            shown_when_group_id: shownWhen?.groupId ?? null,
            staff_name: name,
            title: name,
        });
        const choiceIds: string[] = [];
        for (const [position, choice] of choices.entries()) {
            const { variantId } = await this.newProduct(
                choice.priceCents ?? 0,
                choice.stock,
                ProductStatus.DRAFT,
            );
            const { id } = await service.createChoices({
                group_id: group.id,
                label: choice.label,
                position,
                variant_id: variantId,
            });
            choiceIds.push(id);
        }
        await service.createDishChoiceGroups({
            group_id: group.id,
            product_id: dishId,
        });
        return { choiceIds, id: group.id };
    }

    public async newPackage({ items, price }: NewPackage): Promise<string> {
        const products = this.scope.resolve(Modules.PRODUCT);
        const service = this.scope.resolve<PackagesService>(PACKAGES_MODULE);
        const [known] = await products.listProductTypes({
            value: PACKAGE_TYPE,
        });
        const type =
            known ??
            (await products.createProductTypes({ value: PACKAGE_TYPE }));
        const name = `pakket-${randomUUID()}`;
        const { id } = await products.createProducts({
            handle: name,
            status: ProductStatus.PUBLISHED,
            title: name,
            type_id: type.id,
        });
        await service.createPackageDetails({
            price_rule: price.rule,
            product_id: id,
            value: valueOf(price),
        });
        await service.createPackageItems(
            items.map(({ dishId, pieces }, position) => ({
                amount: pieces,
                package_id: id,
                position,
                product_id: dishId,
            })),
        );
        return id;
    }

    public async newCoupon({
        amountCents,
        isPerProduct = false,
        percent,
        rule = {},
    }: NewCoupon): Promise<string> {
        const code = `V${randomUUID().slice(0, 8).toUpperCase()}`;
        const promotions = this.scope.resolve(Modules.PROMOTION);
        const { id } = await promotions.createPromotions({
            application_method:
                percent === undefined
                    ? {
                          ...(isPerProduct
                              ? { allocation: 'each', max_quantity: 1 }
                              : { allocation: 'across' }),
                          currency_code: 'eur',
                          target_type: 'items',
                          type: 'fixed',
                          value: Number(toEuros(amountCents ?? 0)),
                      }
                    : {
                          allocation: 'across',
                          target_type: 'items',
                          type: 'percentage',
                          value: percent,
                      },
            code,
            status: 'active',
            type: 'standard',
        });
        await promotions.addPromotionRules(id, [
            { attribute: SHOP_COUPONS, operator: 'in', values: [id] },
        ]);
        await this.scope
            .resolve<CouponsService>(COUPONS_MODULE)
            .createCouponRules({ ...rule, promotion_id: id });
        return code;
    }

    public async newCustomer(points = 0): Promise<string> {
        const { id } = await this.scope
            .resolve(Modules.CUSTOMER)
            .createCustomers({
                email: `${randomUUID()}@example.test`,
                has_account: true,
            });
        if (points > 0) {
            await this.scope
                .resolve<PointsService>(POINTS_MODULE)
                .add(this.scope, {
                    customerId: id,
                    expiresAt: null,
                    key: randomUUID(),
                    orderId: null,
                    person: 'user_invented',
                    points,
                    reason: 'Verzonnen',
                });
        }
        return id;
    }

    public newStaff(role: Role = Role.Owner) {
        return inventStaff(this.scope, role);
    }

    public nextTime(): ChosenTime {
        const time = this.times;
        this.times += 1;
        const hour = FIRST_HOUR + (time % OFFERED_HOURS);
        const day = (Math.floor(time / OFFERED_HOURS) % OFFERED_DAYS) + 1;
        return {
            day: addDays(dayOf(new Date()), day),
            end: `${hour}:15`,
            start: `${hour}:00`,
        };
    }

    public async newCart({
        coupons = [],
        customerId,
        dishes = [],
        email = `${randomUUID()}@example.test`,
        packageIds = [],
        pickup = this.nextTime(),
        points = 0,
    }: NewCart): Promise<string> {
        const by = () => this.askedBy(customerId);
        const { result } = await makeCart(this.scope).run({ input: by() });
        const { cartId } = result;
        for (const dish of dishes) {
            await addDish(this.scope).run({
                input: { ...by(), cartId, choices: [], pieces: 1, ...dish },
            });
        }
        for (const packageId of packageIds) {
            await addPackage(this.scope).run({
                input: { ...by(), cartId, items: [], packageId, pieces: 1 },
            });
        }
        await setDetails(this.scope).run({
            input: {
                ...by(),
                cartId,
                details: {
                    email,
                    firstName: 'Verzonnen',
                    lastName: 'Klant',
                    phone: '0612345678',
                    pickup,
                },
            },
        });
        for (const code of coupons) {
            await addCoupon(this.scope).run({
                input: { ...by(), cartId, code },
            });
        }
        if (points > 0) {
            await setPoints(this.scope).run({
                input: { ...by(), cartId, points },
            });
        }
        return cartId;
    }

    public async readOrderInput(
        cartId: string,
        way: WayToPay,
        changes: Partial<OrderCartInput> = {},
    ): Promise<OrderCartInput> {
        const cart = await readCart(this.scope, cartId);
        const { amounts } = await calculateCart(this.scope, cart);
        const { pickup } = cart.notes;
        if (pickup === null) {
            throw new Error(`Cart ${cartId} has no pickup time.`);
        }
        return {
            ...this.askedBy(cart.customer?.id),
            agreedChanges: [],
            cartId,
            expectedTotalCents: amounts.total.netCents,
            measuring: null,
            method: way === WayToPay.Online ? PayMethod.Ideal : null,
            orderPass: null,
            origin: { detail: '', source: 'direct' },
            overTheLimit: false,
            pickup,
            pickupConfirmed: true,
            way,
            ...changes,
        };
    }

    public async place(input: OrderCartInput): Promise<TestOrder> {
        const { cartId, method } = input;
        const { mustStartPayment, orderId, payAddress } = await placeOrder(
            this.scope,
            input,
        );
        return {
            cartId,
            orderId,
            payAddress: mustStartPayment
                ? await this.startPaying(orderId, method ?? PayMethod.Ideal)
                : payAddress,
        };
    }

    public async order(
        cart: NewCart,
        way: WayToPay = WayToPay.Online,
    ): Promise<TestOrder> {
        const cartId = await this.newCart(cart);
        return this.place(await this.readOrderInput(cartId, way));
    }

    public async paidOrder(cart: NewCart): Promise<TestOrder> {
        const order = await this.order(cart);
        await this.pay(order.orderId);
        return order;
    }

    public async startPaying(
        orderId: string,
        method: PayMethod = PayMethod.Ideal,
    ): Promise<string> {
        const { result } = await startPayment(this.scope).run({
            input: { ...this.askedBy(), cardToken: null, method, orderId },
        });
        if (result.payAddress === null) {
            throw new Error(`Order ${orderId} has no address to pay at.`);
        }
        return result.payAddress;
    }

    public async newestPayment(orderId: string) {
        const [payment] = await this.scope
            .resolve<PaymentsService>(PAYMENTS_MODULE)
            .listMolliePayments(
                { order_id: orderId },
                { order: { attempt: 'DESC' }, take: 1 },
            );
        if (!payment?.mollie_id) {
            throw new Error(`Order ${orderId} has no payment at Mollie.`);
        }
        return { ...payment, mollie_id: payment.mollie_id };
    }

    public async answerPayment(
        orderId: string,
        choice: PaymentChoice,
    ): Promise<string> {
        const payment = await this.newestPayment(orderId);
        if (payment.pay_address === null) {
            throw new Error(`Order ${orderId} cannot be paid any more.`);
        }
        await this.mollie.answer(payment.pay_address, choice);
        return payment.mollie_id;
    }

    public async pay(orderId: string): Promise<string> {
        const mollieId = await this.answerPayment(orderId, PaymentChoice.Paid);
        await this.sendMessage(mollieId);
        return mollieId;
    }

    public async sendMessage(mollieId: string, times = 1): Promise<void> {
        const answers = await Promise.all(
            Array.from({ length: times }, () =>
                fetch(`${this.started.server.address}${MESSAGE_PATH}`, {
                    body: new URLSearchParams({ id: mollieId }),
                    method: 'POST',
                }),
            ),
        );
        const refused = answers.find(({ ok }) => !ok);
        if (refused) {
            throw new Error(`The shop took no message: ${refused.status}.`);
        }
    }

    public async readState(orderId: string) {
        const orders = this.scope.resolve<OrdersService>(ORDERS_MODULE);
        return (await readRecord(orders, orderId)).state;
    }

    public async checkMoney(orderId: string): Promise<OrderMoney> {
        const payments = this.scope.resolve<PaymentsService>(PAYMENTS_MODULE);
        const ofOrder = { order_id: orderId };
        const [money, rows, online, cash, refunds] = await Promise.all([
            readOrderMoney(this.scope, orderId),
            readRows(this.scope, orderId),
            payments.listMolliePayments({
                ...ofOrder,
                outcome: PaymentOutcome.Booked,
            }),
            payments.listCashPayments({ ...ofOrder, taken_back_at: null }),
            payments.listRefundRecords({ ...ofOrder, state: [...BACK] }),
        ]);
        const chargebacks = await payments.listChargebacks({
            mollie_payment_id: online.map(({ id }) => id),
            reversed_on: null,
        });
        const booked = new Set([...online, ...cash].map(({ id }) => id));
        const ledgerCents = sumOf(standingRows(rows), (row) => row.net_cents);
        const paidCents = sumOf(
            [...online, ...cash],
            (row) => row.amount_cents,
        );
        const backCents =
            sumOf(
                refunds.filter((refund) =>
                    booked.has(
                        refund.mollie_payment_id ??
                            refund.cash_payment_id ??
                            '',
                    ),
                ),
                (row) => row.amount_cents,
            ) + sumOf(chargebacks, (row) => row.amount_cents);
        const isRight =
            money.paidCents === paidCents &&
            money.backCents === backCents &&
            (rows.length === 0 ||
                ledgerCents === paidCents - backCents + money.openCents);
        if (!isRight) {
            throw new Error(
                `Ledger ${ledgerCents} is not paid ${paidCents} - back ${backCents} + open ${money.openCents} of order ${orderId}.`,
            );
        }
        return money;
    }

    public async readItems(orderId: string): Promise<OrderLineItemDTO[]> {
        const { items = [] } = await this.scope
            .resolve(Modules.ORDER)
            .retrieveOrder(orderId, { relations: ['items'] });
        return items;
    }

    public async readLedger(orderId: string): Promise<LedgerRow[]> {
        const rows = await readRows(this.scope, orderId);
        return standingRows(rows).map(ledgerRowOf);
    }

    private askedBy(customerId?: string) {
        const actor: Actor =
            customerId === undefined
                ? { kind: ActorKind.Guest }
                : { customerId, kind: ActorKind.Customer };
        return { actor, channel: Channel.Site, key: randomUUID() };
    }

    private async newProduct(
        priceCents: number,
        stock: number | undefined,
        status: ProductStatus = ProductStatus.PUBLISHED,
    ): Promise<TestDish> {
        const [profile] = await this.scope
            .resolve(Modules.FULFILLMENT)
            .listShippingProfiles();
        const name = `gerecht-${randomUUID()}`;
        const { result } = await createProductsWorkflow(this.scope).run({
            input: {
                products: [
                    {
                        handle: name,
                        options: [{ title: 'Soort', values: ['Gewoon'] }],
                        shipping_profile_id: profile?.id,
                        status,
                        title: name,
                        variants: [
                            {
                                manage_inventory: stock !== undefined,
                                options: { Soort: 'Gewoon' },
                                prices: [
                                    {
                                        amount: Number(toEuros(priceCents)),
                                        currency_code: 'eur',
                                    },
                                ],
                                sku: name,
                                title: 'Gewoon',
                            },
                        ],
                    },
                ],
            },
        });
        const [product] = result;
        const variant = product?.variants[0];
        if (!product || !variant) {
            throw new Error('The product was not made.');
        }
        if (stock !== undefined) {
            await this.setStock(variant.id, stock);
        }
        return { id: product.id, variantId: variant.id };
    }

    private async setStock(variantId: string, stock: number): Promise<void> {
        const { data } = await this.scope
            .resolve(ContainerRegistrationKeys.QUERY)
            .graph({
                entity: 'product_variant_inventory_item',
                fields: ['inventory_item_id'],
                filters: { variant_id: variantId },
            });
        const [location] = await this.scope
            .resolve(Modules.STOCK_LOCATION)
            .listStockLocations({});
        const [item] = StockItems.parse(data);
        if (!location || !item) {
            throw new Error('The new dish has no place for its stock.');
        }
        await createInventoryLevelsWorkflow(this.scope).run({
            input: {
                inventory_levels: [
                    {
                        inventory_item_id: item.inventory_item_id,
                        location_id: location.id,
                        stocked_quantity: stock,
                    },
                ],
            },
        });
    }
}
