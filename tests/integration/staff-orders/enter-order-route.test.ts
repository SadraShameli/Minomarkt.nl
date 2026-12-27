import { ContainerRegistrationKeys, Modules } from '@medusajs/framework/utils';
import { DISH_MODULE } from '@minomarkt/medusa/src/modules/dish/index';
import { PEOPLE_MODULE } from '@minomarkt/medusa/src/modules/people/index';
import type { PeopleService } from '@minomarkt/medusa/src/modules/people/service';
import { POINTS_MODULE } from '@minomarkt/medusa/src/modules/points/index';
import type { PointsService } from '@minomarkt/medusa/src/modules/points/service';
import { addBlock } from '@minomarkt/medusa/src/workflows/messages/blocked-addresses';
import { startChanging } from '@minomarkt/medusa/src/workflows/staff-orders/confirm-change';
import { readOrder } from '@minomarkt/medusa/src/workflows/staff-orders/read/read-order';
import { ProblemCode } from '@minomarkt/shared/problems';
import { WayToPay } from '@minomarkt/shared/values/order';
import { BlockReason, Role } from '@minomarkt/shared/values/people';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { accountsOf, newAddress } from '../account/accounts.ts';
import { makeCoupon, makeDish } from '../cart/cart-shop.ts';
import { type MadeProduct, makeTerm } from '../catalogue/catalogue.ts';
import { inventStaff, problemOf } from '../money/invented-order.ts';
import { fillTime, nextTime } from '../money/ordering.ts';
import { type StartedShop, startShop } from '../start.ts';
import { askerOf, codeOf, type InventedPerson, questionOf } from './asker.ts';
import { type Entering, entering, PIET, soup } from './entering.ts';

const POINTS = 100;
const WORTH_CENTS = 500;

let shop: StartedShop;
let dish: MadeProduct;
let noor: InventedPerson;
let desk: Entering;

const dishes = () => [soup(dish.productId)];

async function newMember(): Promise<string> {
    const id = await accountsOf(shop).makeAccount(newAddress());
    await shop.scope.resolve<PointsService>(POINTS_MODULE).add(shop.scope, {
        customerId: id,
        expiresAt: null,
        key: crypto.randomUUID(),
        orderId: null,
        person: noor.staffId,
        points: POINTS,
        reason: 'Verzonnen',
    });
    return id;
}

async function keepStock({ variantId }: MadeProduct, stocked: number) {
    const { scope } = shop;
    await scope
        .resolve(Modules.PRODUCT)
        .updateProductVariants(variantId, { manage_inventory: true });
    const inventory = scope.resolve(Modules.INVENTORY);
    const { id } = await inventory.createInventoryItems({
        sku: crypto.randomUUID(),
    });
    const [location] = await scope
        .resolve(Modules.STOCK_LOCATION)
        .listStockLocations({});
    const level = await inventory.createInventoryLevels({
        inventory_item_id: id,
        location_id: location?.id ?? '',
        stocked_quantity: stocked,
    });
    await scope.resolve(ContainerRegistrationKeys.LINK).create({
        [Modules.PRODUCT]: { variant_id: variantId },
        [Modules.INVENTORY]: { inventory_item_id: id },
        data: { required_quantity: 1 },
    });
    return () =>
        inventory.updateInventoryLevels({
            id: level.id,
            inventory_item_id: id,
            location_id: location?.id ?? '',
            stocked_quantity: 0,
        });
}

beforeAll(async () => {
    shop = await startShop();
    dish = await makeDish(shop.scope, 'Soep', 5.5);
    noor = await inventStaff(shop.scope, Role.Owner);
    desk = entering(shop.scope, noor);
});

afterAll(() => shop.stop());

describe('entering an order for a guest', () => {
    it('asks once with the total, and places it once', async () => {
        const { body } = await desk.previewed(
            desk.wanted({ dishes: dishes() }),
        );
        const problem = await problemOf(desk.send(body));
        expect(questionOf(problem).lines.join(' ')).toContain(
            'De klant betaalt bij het afhalen.',
        );
        const orderId = await desk.confirmed(codeOf(problem));
        expect(await readOrder(shop.scope, orderId)).toMatchObject({
            contact: { firstName: 'Piet' },
            enteredBy: { name: 'Noor' },
            state: 'received',
        });
        expect((await problemOf(desk.send(codeOf(problem))))?.code).toBe(
            ProblemCode.ConfirmationUsed,
        );
    });

    it('gives the first order again when its answer was lost', async () => {
        const { body } = await desk.previewed(
            desk.wanted({ dishes: dishes() }),
        );
        const draft = { ...body, key: crypto.randomUUID() };
        const orderId = await desk.confirmed(
            codeOf(await problemOf(desk.send(draft))),
        );
        const changed = { ...draft, note: 'Toch zonder ui' };
        expect((await desk.send(draft)).orderId).toBe(orderId);
        expect((await desk.send(changed)).orderId).toBe(orderId);
    });

    it('asks a second time for a full time', async () => {
        const pickup = nextTime();
        await fillTime(shop.scope, pickup);
        const { body } = await desk.previewed(
            desk.wanted({ dishes: dishes(), pickup }),
        );
        const first = codeOf(await problemOf(desk.send(body)));
        const second = await problemOf(desk.send(first));
        expect(questionOf(second).lines.join(' ')).toContain('Toch inplannen?');
        expect(await desk.confirmed(codeOf(second))).not.toBe('');
    });

    it('places nothing when a dish sells out after the preview', async () => {
        const scarce = await makeDish(shop.scope, 'Dagschotel', 9);
        const sellOut = await keepStock(scarce, 2);
        const { body } = await desk.previewed(
            desk.wanted({ dishes: [soup(scarce.productId, 1)] }),
        );
        const code = codeOf(await problemOf(desk.send(body)));
        await sellOut();
        expect((await problemOf(desk.send(code)))?.code).toBe(
            ProblemCode.NotEnoughStock,
        );
    });

    it('refuses a total that nobody saw', async () => {
        const { body } = await desk.previewed(
            desk.wanted({ dishes: dishes() }),
        );
        const lower = { ...body, expectedTotalCents: 1 };
        expect((await problemOf(desk.send(lower)))?.code).toBe(
            ProblemCode.TotalChanged,
        );
    });

    it('needs an email address for a payment link', async () => {
        const order = desk.wanted({ dishes: dishes(), way: WayToPay.Online });
        for (const ask of [
            () => desk.look(order),
            () => desk.send({ ...order, expectedTotalCents: 1100 }),
        ]) {
            expect(await problemOf(ask())).toMatchObject({
                code: ProblemCode.DetailsMissing,
                values: { fields: [{ field: 'email' }] },
            });
        }
        const orderId = await desk.enter({
            ...order,
            contact: { ...PIET, email: 'piet@example.test' },
        });
        expect((await readOrder(shop.scope, orderId)).state).toBe(
            'waiting_for_payment',
        );
    });

    it('promises nothing to an address that is blocked', async () => {
        const email = newAddress();
        const contact = { ...PIET, email };
        const order = desk.wanted({ contact, dishes: dishes() });
        expect((await desk.look(order)).confirmedBy).toBe('email');
        await addBlock(shop.scope, {
            at: new Date(),
            email,
            reason: BlockReason.DoesNotExist,
        });
        expect((await desk.look(order)).confirmedBy).toBeNull();
        expect(
            await problemOf(desk.look({ ...order, way: WayToPay.Online })),
        ).toMatchObject({
            code: ProblemCode.DetailsMissing,
            values: { fields: [{ field: 'email' }] },
        });
        const orderId = await desk.enter({ contact, dishes: dishes() });
        expect((await readOrder(shop.scope, orderId)).messagesBy).toBeNull();
    });
});

describe('a coupon', () => {
    it('takes its discount off, and an unknown one is refused', async () => {
        const { code } = await makeCoupon(shop.scope, askerOf(noor).person);
        const { preview } = await desk.previewed(
            desk.wanted({ couponCode: code, dishes: dishes() }),
        );
        expect(preview.amounts.total).toMatchObject({
            couponCents: 110,
            netCents: 990,
        });
        const unknown = desk.wanted({
            couponCode: 'BESTAATNIET',
            dishes: dishes(),
        });
        expect((await problemOf(desk.look(unknown)))?.code).toBe(
            ProblemCode.CouponUnknown,
        );
    });
});

describe('entering an order for a customer', () => {
    it('stands on the account and spends the points', async () => {
        const customerId = await newMember();
        const orderId = await desk.enter({
            customerId,
            dishes: dishes(),
            points: POINTS,
        });
        const order = await readOrder(shop.scope, orderId);
        expect(order.customerId).toBe(customerId);
        expect(order.points?.spent).toBe(POINTS);
        expect(order.amounts.total.pointsCents).toBe(WORTH_CENTS);
    });

    it('names an allergen that the customer avoids', async () => {
        const customerId = await accountsOf(shop).makeAccount(newAddress());
        const termId = await makeTerm(shop.scope);
        const nuts = await makeDish(shop.scope, 'Notentaart', 4);
        await shop.scope.resolve(ContainerRegistrationKeys.LINK).create({
            [Modules.PRODUCT]: { product_id: nuts.productId },
            [DISH_MODULE]: { dish_term_id: termId },
        });
        const people = shop.scope.resolve<PeopleService>(PEOPLE_MODULE);
        const [profile] = await people.listCustomerProfiles({
            customer_id: customerId,
        });
        await (profile === undefined
            ? people.createCustomerProfiles({
                  allergens: [termId],
                  customer_id: customerId,
              })
            : people.updateCustomerProfiles({
                  allergens: [termId],
                  id: profile.id,
              }));
        const order = desk.wanted({
            customerId,
            dishes: [soup(nuts.productId, 1)],
        });
        expect((await problemOf(desk.look(order)))?.code).toBe(
            ProblemCode.HasYourAllergen,
        );
    });
});

describe('a confirmation to change', () => {
    it('does not work for another order', async () => {
        const one = await desk.enter({ dishes: dishes() });
        const other = await desk.enter({ dishes: dishes() });
        const change = {
            contact: { ...PIET, firstName: 'Bep' },
            seenState: 'received' as const,
            work: 'contact' as const,
        };
        const asker = askerOf(noor);
        const code = codeOf(
            await problemOf(startChanging(shop.scope, asker, one, change)),
        );
        expect(
            (await problemOf(startChanging(shop.scope, asker, other, code)))
                ?.code,
        ).toBe(ProblemCode.NotFound);
    });
});
