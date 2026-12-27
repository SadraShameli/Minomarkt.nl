import { addDays, dayOf } from '@minomarkt/shared/dates';
import { CategoryKind, DishAvailability } from '@minomarkt/shared/values/catalogue';
import { AlertKind, MessageKind } from '@minomarkt/shared/values/message-kinds';
import { WayToPay } from '@minomarkt/shared/values/order';
import type { Page } from '@playwright/test';
import { z } from 'zod';

import { dashboard, inDatabase } from '../access/own-staff.ts';
import { CartPage } from '../cart/cart-page.ts';
import { CheckoutPage } from '../checkout/checkout-page.ts';
import { expectAccessible } from '../fixtures/accessibility.ts';
import { openStore } from '../fixtures/store.ts';
import {
    changeWholeShop,
    expect,
    type OwnDish,
    ownName,
    refusalOf,
    send,
    sitePage,
    test,
} from '../pages/catalogue.ts';

const Counted = z.object({ count: z.int() });

const PRICE = 'Prijs en btw';
const SHOWING = 'Tonen';
const PREORDER = 'Voorbestelling';
const STOCK = 'Voorraad en beschikbaarheid';
const ALERT_WITHIN_MS = 60_000;
const ORDER_AGAIN_MS = 10_000;
const ORDER_WITHIN_MS = 120_000;
const FRESH = 'Voor vers eten geldt geen wettelijke bedenktijd.';
const SEALED = 'Je hebt na het afhalen 14 dagen bedenktijd.';

changeWholeShop();

async function orderOnSite(page: Page, dish: OwnDish): Promise<CartPage> {
    const cart = new CartPage(page);
    await page.goto(sitePage(dish));
    await page
        .getByRole('main')
        .getByRole('button', { name: /^Bestellen/ })
        .filter({ visible: true })
        .first()
        .click();
    return cart;
}

test(
    'scenario 8: a new dish is a draft that no visitor sees, until it is online',
    async ({ make, onSite, owner }) => {
        const { page } = owner;
        const name = ownName('Verzonnen ovenschotel');
        await owner.open('/products');
        await page.getByRole('button', { name: 'Nieuw gerecht' }).click();
        const added = page.getByRole('dialog');
        await added.getByRole('button', { name: 'Maken' }).click();
        await expect(added).toContainText('Vul eerst een naam in.');
        await added.getByLabel('Naam', { exact: true }).fill(name);
        await added.getByRole('button', { name: 'Maken' }).click();
        await page.waitForURL(/\/products\/prod_/);
        const id = new URL(page.url()).pathname.split('/').at(-1) ?? '';
        make.keep(`/admin/products/${id}`);

        await owner.openDish({ id });
        const price = owner.form(PRICE);
        await owner.field(price, 'Prijs').fill('11.37');
        await owner.choose(price, 'Btw-tarief', '9%');
        await owner.save(price);
        await owner.isSaved(price);
        await expectAccessible(page, { within: 'main' });
        await make.change(id, {
            allergens_checked: true,
            category_ids: [await make.categoryId()],
            details: { hidden: true },
        });
        const { dish } = await make.readDish(id);
        expect(dish).toMatchObject({ price_cents: 1137, status: 'draft' });

        const address = String(dish.handle);
        const visitor = await onSite(sitePage({ address }));
        expect(await visitor.status()).toBe(404);
        await owner.openDish({ id });
        const showing = owner.form(SHOWING);
        await owner.choose(showing, 'Status', 'Op de site');
        await owner.save(showing);
        await owner.isSaved(showing);
        await visitor.shows('11,37');
    },
);

test('scenario 9: a dish without a VAT rate is not published', async ({
    make,
    onSite,
    owner,
}) => {
    const dish = await make.dish({
        change: { vat_class: undefined },
        isPublished: false,
    });
    await owner.openDish(dish);
    const showing = owner.form(SHOWING);
    await owner.choose(showing, 'Status', 'Op de site');
    await owner.save(showing);
    await expect(owner.says('Controleer nog: Btw-tarief.')).toBeVisible();
    await expect(owner.field(showing, 'Status')).toHaveText('Op de site');

    const inMedusa = await send(owner.page, `/admin/products/${dish.id}`, {
        status: 'published',
    });
    expect((await refusalOf(inMedusa)).message).toContain('een btw-tarief');
    expect((await make.readDish(dish.id)).dish.status).toBe('draft');
    expect(await (await onSite(sitePage(dish))).status()).toBe(404);
});

test('scenario 10: unchecked allergens are asked first, and told to customers', async ({
    make,
    onSite,
    owner,
}) => {
    const dish = await make.dish({
        change: { allergens_checked: false },
        isPublished: false,
    });
    await owner.openDish(dish);
    const showing = owner.form(SHOWING);
    await owner.choose(showing, 'Status', 'Op de site');
    await owner.save(showing);
    await expect(owner.question()).toContainText(
        'De allergenen van dit gerecht zijn nog niet gecontroleerd.',
    );
    await owner.answer('Annuleren');
    expect((await make.readDish(dish.id)).dish.status).toBe('draft');

    await owner.save(showing);
    await owner.answer();
    await owner.isSaved(showing);
    await (
        await onSite(sitePage(dish))
    ).shows('De allergenen van dit gerecht zijn nog niet gecontroleerd.');
});

test(
    'scenario 11: a new price counts, stands in the history, and leaves orders',
    async ({ make, onSite, owner, playwright }) => {
        const dish = await make.dish({ priceCents: 1111 });
        const visitor = await onSite(sitePage(dish));
        await visitor.shows('11,11');
        const store = await openStore(playwright);
        const cart = await store.fillCart(WayToPay.Cash, {
            dishAddresses: [dish.address],
        });
        const placed = await store.tryToPlace(cart);
        expect(placed.ok(), `place: ${placed.status()}`).toBe(true);
        await store.close();

        await owner.openDish(dish);
        const price = owner.form(PRICE);
        await owner.field(price, 'Prijs').fill('12.22');
        await owner.save(price);
        await owner.isSaved(price);
        await visitor.shows('12,22');

        const rows = await inDatabase(
            (sql) => sql<unknown[]>`
                select p."price_cents" as "cents", p."valid_to" is null as "isNow"
                from "price_change" p
                join "product_variant" v on v."id" = p."variant_id"
                where v."product_id" = ${dish.id}
                order by p."valid_from"
            `,
        );
        expect([...rows]).toEqual([
            { cents: 1111, isNow: false },
            { cents: 1222, isNow: true },
        ]);
        const [ordered] = await inDatabase(
            (sql) => sql<unknown[]>`
                select "gross_cents" as "cents" from "order_line_amount"
                where "name" = ${dish.name}
            `,
        );
        expect(ordered).toEqual({ cents: 1111 });
    },
);

test('scenario 12: a preorder needs a last time to order', async ({
    make,
    owner,
}) => {
    const dish = await make.dish();
    const today = dayOf(new Date());
    await owner.openDish(dish);
    const preorder = owner.form(PREORDER);
    await owner
        .field(preorder, 'Afhaaldatum voorbestelling')
        .fill(addDays(today, 5));
    await owner.save(preorder);
    await expect(
        owner.says('Controleer nog: Bestellen kan tot.'),
    ).toBeVisible();
    await expect(
        owner.field(preorder, 'Afhaaldatum voorbestelling'),
    ).toHaveValue(addDays(today, 5));

    await owner
        .field(preorder, 'Bestellen kan tot')
        .fill(`${addDays(today, 3)}T18:00`);
    await owner.save(preorder);
    await owner.isSaved(preorder);
    await expect(preorder).toContainText(
        'Deze voorbestelling heeft geen vast aantal.',
    );
});

test(
    'scenario 13: a planned dish waits for its moment',
    {
        annotation: {
            description:
                '13, when its time comes: tests/integration/catalogue/publish-planned.test.ts',
            type: 'scenario in an integration test',
        },
    },
    async ({ make, onSite, owner }) => {
        const dish = await make.dish({ isPublished: false });
        const moment = `${addDays(dayOf(new Date()), 1)}T12:00`;
        await owner.openDish(dish);
        const showing = owner.form(SHOWING);
        await owner.field(showing, 'Online zetten op').fill(moment);
        await owner.save(showing);
        await owner.isSaved(showing);
        await owner.openDish(dish);
        await expect(
            owner.field(owner.form(SHOWING), 'Online zetten op'),
        ).toHaveValue(moment);
        await expect(owner.field(owner.form(SHOWING), 'Status')).toHaveText(
            'Concept',
        );
        expect(await (await onSite(sitePage(dish))).status()).toBe(404);
    },
);

test(
    'scenario 15: the owner sees a draft in the preview, a visitor does not',
    {
        annotation: {
            description:
                '15, after an hour: apps/medusa/tests/workflows/catalogue/preview-code.test.ts',
            type: 'scenario in a unit test',
        },
    },
    async ({ make, onSite, owner }) => {
        const dish = await make.dish({ isPublished: false });
        await owner.openDish(dish);
        const opened = owner.page.waitForEvent('popup');
        await owner.page
            .getByRole('button', { name: 'Bekijk voorbeeld' })
            .click();
        const preview = await opened;
        await expect(
            preview.getByRole('heading', { level: 1, name: dish.name }),
        ).toBeVisible();
        expect(await (await onSite(sitePage(dish))).status()).toBe(404);
    },
);

test('scenario 16: a copy is a draft of its own', async ({ make, owner }) => {
    const { page } = owner;
    const dish = await make.dish({
        change: { product_number: ownName('PROEF') },
    });
    await make.stock(dish.id, { number: 8 });
    await owner.open('/products');
    await page.getByRole('button', { name: 'Nieuw gerecht' }).click();
    const added = page.getByRole('dialog');
    await added.getByLabel('Met een kopie van een ander gerecht').click();
    await owner.find(added, 'Welk gerecht?', dish.name);
    await added.getByRole('button', { name: 'Maken' }).click();
    await page.waitForURL(/\/products\/prod_/);
    const id = new URL(page.url()).pathname.split('/').at(-1) ?? '';
    make.keep(`/admin/products/${id}`);
    expect(id).not.toBe(dish.id);
    const copy = await make.readDish(id);
    expect(copy.dish).toMatchObject({
        price_cents: 1000,
        product_number: null,
        status: 'draft',
    });
    expect(copy.dish.handle).not.toBe(dish.address);
    expect(copy.stock.number).toBeNull();
});

for (const [answer, sentence] of [
    ['Ja', SEALED],
    ['Nee', FRESH],
    ['Volgens de categorie', FRESH],
] as const) {
    test(`scenario 31: the checkout follows "Verzegeld of verpakt": ${answer}`, async ({
        make,
        onSite,
        owner,
        page,
    }) => {
        const dish = await make.dish({
            details: { packaged: answer === 'Ja' ? null : true },
        });
        await owner.openDish(dish);
        const terms = owner.form('Kenmerken');
        await owner.choose(terms, 'Verzegeld of verpakt', answer);
        await owner.save(terms);
        await owner.isSaved(terms);
        await (await onSite(sitePage(dish))).canBeOrdered(true);
        await (await orderOnSite(page, dish)).holds(1);
        const checkout = new CheckoutPage(page);
        await checkout.open();
        await expect(checkout.form).toContainText(sentence);
    });
}

test('scenario 31: a drink counts as sealed when nothing is chosen', async ({
    menu,
    page,
}) => {
    const { categories, dishes } = await menu.read();
    const drinks = categories.find(({ kind }) => kind === CategoryKind.Drinks);
    const drink = dishes.find(
        ({ availability, categoryIds, hasChoices, packaged }) =>
            availability === DishAvailability.Available &&
            packaged === null &&
            !hasChoices &&
            categoryIds.includes(drinks?.id ?? ''),
    );
    if (drink === undefined) {
        throw new Error('The menu has no drink that follows its category.');
    }
    await new CartPage(page).addDish(drink);
    const checkout = new CheckoutPage(page);
    await checkout.open();
    await expect(checkout.form).toContainText(SEALED);
});

test('scenario 32: the cart keeps one of a dish that is once per order', async ({
    make,
    onSite,
    owner,
    page,
}) => {
    const dish = await make.dish();
    await owner.openDish(dish);
    const stock = owner.form(STOCK);
    await owner.field(stock, 'Hoogstens één per bestelling').click();
    await owner.save(stock);
    await owner.isSaved(stock);
    await (await onSite(sitePage(dish))).canBeOrdered(true);
    const cart = await orderOnSite(page, dish);
    await cart.holds(1);
    await orderOnSite(page, dish);
    await expect(
        cart.message(`Maximaal 1× ${dish.name} per bestelling.`),
    ).toBeVisible();
    await cart.open();
    await expect(cart.amount(cart.line(dish.name))).toHaveValue('1');
});

test('scenario 33: a dish below zero is accepted, and staff hear it', async ({
    make,
    owner,
    playwright,
}) => {
    const dish = await make.dish();
    await owner.openDish(dish);
    const stock = owner.form(STOCK);
    await owner.field(stock, 'Voorraad').fill('0');
    await owner.field(stock, 'Ook bestellen als de voorraad op is').click();
    await owner.save(stock);
    await owner.isSaved(stock);
    const store = await openStore(playwright);
    const cart = await store.fillCart(WayToPay.Cash, {
        dishAddresses: [dish.address],
    });
    const placed = await store.tryToPlace(cart);
    expect(placed.ok(), `place: ${placed.status()}`).toBe(true);
    await store.close();

    await owner.openDish(dish);
    await expect(owner.form(STOCK)).toContainText(
        'Er zijn er 1 te weinig voor de open bestellingen.',
    );
    await expect
        .poll(
            async () => {
                const [row] = await inDatabase(
                    (sql) => sql<unknown[]>`
                        select count(*)::int as "count" from "message" m
                        join "product_variant" v
                        on position(v."id" in m."subject") > 0
                        where m."kind" in (${AlertKind.StockBelow}, ${MessageKind.ShopStockBelow})
                        and v."product_id" = ${dish.id}
                    `,
                );
                return Counted.parse(row).count;
            },
            { timeout: ALERT_WITHIN_MS },
        )
        .toBeGreaterThan(0);
    await make.stock(dish.id, { allow_backorder: false, number: null });
});

test(
    'a new place in the list is saved for every dish',
    async ({ make, owner }) => {
        const dish = await make.dish();
        const { page } = owner;
        await expect(async () => {
            await owner.open('/products');
            await page.getByRole('button', { name: 'Volgorde' }).click();
            const order = page.getByRole('dialog');
            const place = order.getByLabel(`Plek van ${dish.name}`);
            await place.fill('1');
            await place.press('Enter');
            await expect(place).toHaveValue('1');
            await order
                .getByRole('button', { exact: true, name: 'Opslaan' })
                .click();
            await expect(owner.says('Opgeslagen.')).toBeVisible();
            const answer = await page.request.get(
                dashboard('/admin/shop/dishes'),
            );
            expect(await answer.json()).toMatchObject({
                dishes: expect.arrayContaining([
                    expect.objectContaining({ id: dish.id, position: 0 }),
                ]),
            });
        }).toPass({ intervals: [ORDER_AGAIN_MS], timeout: ORDER_WITHIN_MS });
    },
);
