import { PACKAGES_MODULE } from '@minomarkt/medusa/src/modules/packages/index';
import type { PackagesService } from '@minomarkt/medusa/src/modules/packages/service';
import { addCoupon } from '@minomarkt/medusa/src/workflows/cart/add-coupon';
import { addDish } from '@minomarkt/medusa/src/workflows/cart/add-dish';
import { addPackage } from '@minomarkt/medusa/src/workflows/cart/add-package';
import { setPoints } from '@minomarkt/medusa/src/workflows/cart/set-points';
import {
    CHOICE_GROUPS,
    CHOICES,
    DISHES,
    LOW_RATE,
    PACKAGES,
} from '@minomarkt/money/tests/carts/dishes.ts';
import { choicesOf } from '@minomarkt/money/tests/carts/index.ts';
import {
    type ChoiceKey,
    DiscountKind,
    type DishKey,
    type ExampleCart,
    type ExampleDiscount,
    type ExampleItem,
    type ExampleLine,
    type ExamplePackage,
    Outcome,
} from '@minomarkt/money/tests/carts/schema.ts';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { DishOrder } from '@minomarkt/shared/shapes/cart';
import type { PackagePrice } from '@minomarkt/shared/shapes/catalogue';
import type { ChoiceAnswers } from '@minomarkt/shared/shapes/choices';
import type { Actor } from '@minomarkt/shared/shapes/staff';
import { ChoiceKind, PriceRule } from '@minomarkt/shared/values/catalogue';
import {
    PointsExpiry,
    VatClass,
    WayToPay,
} from '@minomarkt/shared/values/order';
import { ActorKind, Channel } from '@minomarkt/shared/values/people';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { expect } from 'vitest';

import { problemOf } from '../integration/money/invented-order.ts';
import type { MoneyShop, TestOrder } from './shop.ts';

const ONE_HUNDRED = 100;

type Coupon = Exclude<ExampleDiscount, { kind: typeof DiscountKind.Points }>;

interface ExampleDish {
    readonly answersFor: (choices: readonly ChoiceKey[]) => ChoiceAnswers;
    readonly id: string;
}

export interface PlacedExample extends TestOrder {
    readonly codes: ReadonlyMap<string, string>;
}

function isWhole(item: ExampleItem): boolean {
    return (
        !('package' in item) ||
        item.copies.every((lines) =>
            lines.every(
                ({ pieces }, place) =>
                    pieces === PACKAGES[item.package][place]?.pieces,
            ),
        )
    );
}

export function endsInAnOrder({
    discounts,
    items,
    refused,
}: ExampleCart): boolean {
    return (
        refused === null &&
        items.every(isWhole) &&
        discounts.every(
            (discount) =>
                discount.kind === DiscountKind.Points || !discount.welcome,
        )
    );
}

function priceOf({ rule, value }: ExamplePackage): PackagePrice {
    switch (rule) {
        case PriceRule.Sum: {
            return { rule };
        }
        case PriceRule.Percent: {
            return { percentHundredths: value, rule };
        }
        case PriceRule.FixedDiscount: {
            return { discountCents: value, rule };
        }
        case PriceRule.FixedPrice: {
            return { priceCents: value, rule };
        }
    }
}

export class ExampleShop {
    private readonly dishes = new Map<string, Promise<ExampleDish>>();

    public constructor(private readonly shop: MoneyShop) {}

    public async place(
        cart: ExampleCart,
        way: WayToPay = WayToPay.Cash,
    ): Promise<PlacedExample> {
        await this.shop.changeSettings(SettingGroup.Ordering, {
            depositMode: cart.depositMode,
        });
        await this.shop.changeSettings(SettingGroup.Points, {
            ...cart.points,
            enabled: true,
            expiry: PointsExpiry.Never,
            reverseOnCancel: true,
        });
        const customerId = await this.shop.newCustomer(
            cart.discounts.reduce(
                (sum, discount) =>
                    discount.kind === DiscountKind.Points
                        ? sum + discount.points
                        : sum,
                0,
            ),
        );
        const by = () => {
            const actor: Actor = { customerId, kind: ActorKind.Customer };
            return { actor, channel: Channel.Site, key: crypto.randomUUID() };
        };
        const cartId = await this.shop.newCart({ customerId });
        const seen = new Map<DishKey, number>();
        for (const item of cart.items) {
            if ('package' in item) {
                await this.addCopies(cart, item, cartId, by);
                continue;
            }
            const turn = seen.get(item.dish) ?? 0;
            seen.set(item.dish, turn + 1);
            await addDish(this.shop.scope).run({
                input: {
                    ...by(),
                    cartId,
                    ...(await this.dishOrder(cart, item, turn)),
                },
            });
        }
        const codes = new Map<string, string>();
        for (const discount of cart.discounts) {
            if (discount.kind === DiscountKind.Points) {
                const spend = (points: number) =>
                    setPoints(this.shop.scope).run({
                        input: { ...by(), cartId, points },
                    });
                const maximum = cart.expected.pointsSpent;
                if (discount.points > maximum) {
                    expect(await problemOf(spend(discount.points))).toEqual({
                        code: ProblemCode.PointsMaximum,
                        values: { maximum },
                    });
                }
                await spend(Math.min(discount.points, maximum));
                continue;
            }
            const code = await this.newCoupon(discount);
            codes.set(discount.code, code);
            await addCoupon(this.shop.scope).run({
                input: { ...by(), cartId, code },
            });
        }
        const order = await this.shop.place(
            await this.shop.readOrderInput(cartId, way),
        );
        return { ...order, codes };
    }

    public async dishOrder(
        cart: ExampleCart,
        line: ExampleLine,
        turn = 0,
    ): Promise<DishOrder> {
        const dish = await this.dishOf(cart, line.dish, turn);
        return {
            choices: dish.answersFor(choicesOf(line)),
            dishId: dish.id,
            pieces: line.pieces,
        };
    }

    private newCoupon(coupon: Coupon): Promise<string> {
        if (coupon.outcome !== Outcome.Counts) {
            throw new Error(`Coupon ${coupon.code} does not count.`);
        }
        const rule = {
            minimum_cents: coupon.minimumCents,
            stands_alone: coupon.standsAlone,
        };
        return this.shop.newCoupon(
            coupon.kind === DiscountKind.Percent
                ? { percent: coupon.value / ONE_HUNDRED, rule }
                : {
                      amountCents: coupon.value,
                      isPerProduct: coupon.kind === DiscountKind.PerProduct,
                      rule,
                  },
        );
    }

    private dishOf(
        cart: ExampleCart,
        key: DishKey,
        turn = 0,
    ): Promise<ExampleDish> {
        const change = cart.dishChanges.find(({ dish }) => dish === key);
        const name = `${key}:${turn}:${JSON.stringify(change ?? null)}`;
        const known = this.dishes.get(name);
        if (known) {
            return known;
        }
        const made = this.makeDish(key, {
            choiceCents: new Map(
                change?.choicePrices.map(({ choice, priceCents }) => [
                    choice,
                    priceCents,
                ]),
            ),
            priceCents: change?.offerCents ?? DISHES[key].priceCents,
        });
        this.dishes.set(name, made);
        return made;
    }

    private async makeDish(
        key: DishKey,
        {
            choiceCents,
            priceCents,
        }: {
            readonly choiceCents: ReadonlyMap<ChoiceKey, number>;
            readonly priceCents: number;
        },
    ): Promise<ExampleDish> {
        const { depositCents, vatRate } = DISHES[key];
        const { id } = await this.shop.newDish({
            depositCents,
            priceCents,
            vat: vatRate === LOW_RATE ? VatClass.Low : VatClass.High,
        });
        const groups: {
            groupId: string;
            ids: ReadonlyMap<ChoiceKey, string>;
        }[] = [];
        for (const { choices, dish, required } of CHOICE_GROUPS) {
            if (dish !== key) {
                continue;
            }
            const keys: readonly ChoiceKey[] = choices;
            const group = await this.shop.newChoiceGroup({
                choices: keys.map((choice) => ({
                    label: CHOICES[choice].name,
                    priceCents:
                        choiceCents.get(choice) ?? CHOICES[choice].priceCents,
                })),
                dishId: id,
                isRequired: required,
                kind: required ? ChoiceKind.Single : ChoiceKind.Multiple,
            });
            groups.push({
                groupId: group.id,
                ids: new Map(
                    keys.map((choice, place) => [
                        choice,
                        group.choiceIds[place] ?? '',
                    ]),
                ),
            });
        }
        return {
            answersFor: (wanted) =>
                groups
                    .map(({ groupId, ids }) => ({
                        choiceIds: wanted.flatMap(
                            (choice) => ids.get(choice) ?? [],
                        ),
                        groupId,
                    }))
                    .filter(({ choiceIds }) => choiceIds.length > 0),
            id,
        };
    }

    private async addCopies(
        cart: ExampleCart,
        item: ExamplePackage,
        cartId: string,
        by: () => { actor: Actor; channel: Channel; key: string },
    ): Promise<void> {
        const content = PACKAGES[item.package];
        const packageId = await this.shop.newPackage({
            items: await Promise.all(
                content.map(async ({ dish, pieces }) => ({
                    dishId: (await this.dishOf(cart, dish)).id,
                    pieces,
                })),
            ),
            price: priceOf(item),
        });
        const stored = await this.shop.scope
            .resolve<PackagesService>(PACKAGES_MODULE)
            .listPackageItems(
                { package_id: packageId },
                { order: { position: 'ASC' } },
            );
        for (const lines of item.copies) {
            await addPackage(this.shop.scope).run({
                input: {
                    ...by(),
                    cartId,
                    items: await Promise.all(
                        lines.map(async (line, place) => ({
                            choices: (
                                await this.dishOf(cart, line.dish)
                            ).answersFor(choicesOf(line)),
                            itemId: stored[place]?.id ?? '',
                        })),
                    ),
                    packageId,
                    pieces: 1,
                },
            });
        }
    }
}
