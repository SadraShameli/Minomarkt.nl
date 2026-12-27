import type { Dish } from '@minomarkt/shared/shapes/catalogue';

import type { FoundMenu } from '../fixtures/found-menu.ts';
import { dishPage } from '../menu/shop-data.ts';
import { expect, test } from '../pages/catalogue.ts';
import { CartPage } from './cart-page.ts';

const GRAMS_PER_KG = 1000;
const MORE_THAN_HALF = 0.6;

function dishText({ name }: Dish, maxPerDish: number): string {
    return `Maximaal ${maxPerDish}× ${name} per bestelling.`;
}

async function fillWith(
    cart: CartPage,
    amounts: readonly (readonly [dish: Dish, pieces: number])[],
): Promise<void> {
    for (const [dish] of amounts) {
        await cart.addDish(dish);
    }
    await cart.open();
    let held = amounts.length;
    for (const [{ name }, pieces] of amounts) {
        await cart.setAmount(cart.line(name), pieces);
        held += pieces - 1;
        await cart.holds(held);
    }
}

async function fullCart(
    menu: FoundMenu,
    { maxItems, maxPerDish }: { maxItems: number; maxPerDish: number },
): Promise<readonly (readonly [Dish, number])[]> {
    const amounts: (readonly [Dish, number])[] = [];
    for (let left = maxItems; left > 0; left -= maxPerDish) {
        const dish = await menu.dish({ place: amounts.length });
        amounts.push([dish, Math.min(left, maxPerDish)]);
    }
    return amounts;
}

test('3.1 and 1.4 no more of one dish than allowed, and the amount goes back', async ({
    menu,
    page,
    settings,
}) => {
    const { maxPerDish } = settings.ordering;
    const cart = new CartPage(page);
    const dish = await menu.dish();
    await fillWith(cart, [[dish, maxPerDish]]);
    const line = cart.line(dish.name);
    const refused = cart.message(dishText(dish, maxPerDish));
    await cart.more(line).click();
    await expect(refused).toBeVisible();
    await expect(cart.amount(line)).toHaveValue(String(maxPerDish));

    await line.getByRole('button', { name: 'Verlagen' }).click();
    await cart.holds(maxPerDish - 1);
    await expect(refused).toHaveCount(0);
});

test('3.1 no more dishes than allowed', async ({ menu, page, settings }) => {
    test.slow();
    const { maxItems } = settings.ordering;
    const cart = new CartPage(page);
    const amounts = await fullCart(menu, settings.ordering);
    await fillWith(cart, amounts);
    await cart.holds(maxItems);
    await page.goto(dishPage(await menu.dish({ place: amounts.length })));
    await page
        .locator('[data-slot=panels] > section')
        .first()
        .getByRole('button', { name: /^Bestellen/ })
        .filter({ visible: true })
        .first()
        .click();
    await expect(
        cart.message(
            `Maximaal ${maxItems} producten per bestelling. Elk gerecht in een pakket telt mee.`,
        ),
    ).toBeVisible();
    await cart.holds(maxItems);
});

test('3.1 no more weight than allowed', async ({
    make,
    menu,
    page,
    settings,
}) => {
    test.slow();
    const { maxWeightKg } = settings.ordering;
    const weight = Math.ceil(maxWeightKg * GRAMS_PER_KG * MORE_THAN_HALF);
    const cart = new CartPage(page);
    const heavy = await menu.shown(await make.dish({ change: { weight } }));
    await cart.addDish(heavy);
    await cart.open();
    const line = cart.line(heavy.name);
    await cart.more(line).click();
    await expect(
        cart.message(`Maximaal ${maxWeightKg} kg per bestelling.`),
    ).toBeVisible();
    await expect(cart.amount(line)).toHaveValue('1');
});

test('3.2 dishes in a package count too', async ({ menu, page, settings }) => {
    const { maxPerDish } = settings.ordering;
    const cart = new CartPage(page);
    const found = await menu.package();
    const [item = { dishId: '', pieces: 0 }] = found.items;
    const dish = await menu.dishOf(item);
    const left = maxPerDish - item.pieces;
    await cart.addPackage(found);
    await cart.addDish(dish);
    await cart.open();
    const line = cart.line(dish.name);
    await cart.setAmount(line, left + 1);
    await expect(cart.message(dishText(dish, maxPerDish))).toBeVisible();
    await expect(cart.amount(line)).toHaveValue('1');
    await cart.setAmount(line, left);
    await cart.holds(left + 1);
});

test('3.1 an undo over the limit is refused and changes nothing', async ({
    menu,
    page,
    settings,
}) => {
    const { maxPerDish } = settings.ordering;
    const cart = new CartPage(page);
    const dish = await menu.dish();
    const { name } = dish;
    await fillWith(cart, [
        [dish, maxPerDish],
        [await menu.dish({ place: 1 }), 1],
    ]);
    await cart.bin(cart.line(name)).click();
    await expect(cart.lines).toHaveCount(1);
    const undo = cart.undo(name);
    await undo.hover();
    const other = new CartPage(await page.context().newPage());
    await other.addDish(dish);
    await page.bringToFront();
    await undo.click();
    await expect(cart.message(dishText(dish, maxPerDish))).toBeVisible();
    await cart.holds(2);
});
