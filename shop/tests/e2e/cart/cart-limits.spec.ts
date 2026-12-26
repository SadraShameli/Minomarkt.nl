import { expect, test } from '../fixtures/shop.ts';
import { dishOf } from '../menu/shop-data.ts';
import { CartPage, type DishKey } from './cart-page.ts';

const MOST_OF_DISH = 20;
const MOST_ITEMS = 100;
const ITEMS_TEXT = `Maximaal ${MOST_ITEMS} producten per bestelling. Elk gerecht in een pakket telt mee.`;
const WEIGHT_TEXT = 'Maximaal 50 kg per bestelling.';

const LIGHT_DISHES = [
    'calzone-vuurtoren',
    'plaatbrood-molenwiek',
    'bak-driehoog',
    'salade-boomgaard',
    'thee-ochtendmist',
] as const satisfies readonly DishKey[];

function dishText(key: DishKey): string {
    return `Maximaal ${MOST_OF_DISH}× ${dishOf(key).name} per bestelling.`;
}

async function fillWith(
    cart: CartPage,
    amounts: Partial<Record<DishKey, number>>,
): Promise<void> {
    const keys = Object.keys(amounts) as DishKey[];
    for (const key of keys) {
        await cart.addDish(key);
    }
    await cart.open();
    let held = keys.length;
    for (const key of keys) {
        const pieces = amounts[key] ?? 1;
        await cart.setAmount(cart.dish(key), pieces);
        held += pieces - 1;
        await cart.holds(held);
    }
}

test('3.1 and 1.4 at most 20 of one dish, and the amount goes back', async ({
    page,
}) => {
    const cart = new CartPage(page);
    await fillWith(cart, { 'calzone-vuurtoren': MOST_OF_DISH });
    const line = cart.dish('calzone-vuurtoren');
    const refused = cart.message(dishText('calzone-vuurtoren'));
    await cart.more(line).click();
    await expect(refused).toBeVisible();
    await expect(cart.amount(line)).toHaveValue(String(MOST_OF_DISH));

    await line.getByRole('button', { name: 'Verlagen' }).click();
    await cart.holds(MOST_OF_DISH - 1);
    await expect(refused).toHaveCount(0);
});

test('3.1 at most 100 dishes', async ({ page }) => {
    test.slow();
    const cart = new CartPage(page);
    await fillWith(
        cart,
        Object.fromEntries(LIGHT_DISHES.map((key) => [key, MOST_OF_DISH])),
    );
    await cart.holds(MOST_ITEMS);
    await page.goto(`/product/${dishOf('taart-honingraat').address}/`);
    await page
        .locator('[data-slot=panels] > section')
        .first()
        .getByRole('button', { name: /^Bestellen/ })
        .filter({ visible: true })
        .first()
        .click();
    await expect(cart.message(ITEMS_TEXT)).toBeVisible();
    await cart.holds(MOST_ITEMS);
});

test('3.1 at most 50 kg', async ({ page }) => {
    test.slow();
    const cart = new CartPage(page);
    await fillWith(cart, {
        'gehakt-per-kilo': MOST_OF_DISH,
        'schaal-kampvuur': MOST_OF_DISH,
        'feestschaal-lantaarn': 1,
    });
    const heavy = cart.dish('feestschaal-lantaarn');
    await cart.more(heavy).click();
    await expect(cart.message(WEIGHT_TEXT)).toBeVisible();
    await expect(cart.amount(heavy)).toHaveValue('1');
});

test('3.2 dishes in a package count too', async ({ page }) => {
    const cart = new CartPage(page);
    await cart.addPackage('duo');
    await cart.addDish('limonade-vlierwolk');
    await cart.open();
    const line = cart.dish('limonade-vlierwolk');
    await cart.setAmount(line, MOST_OF_DISH - 1);
    await expect(
        cart.message(dishText('limonade-vlierwolk')),
    ).toBeVisible();
    await expect(cart.amount(line)).toHaveValue('1');
    await cart.setAmount(line, MOST_OF_DISH - 2);
    await cart.holds(MOST_OF_DISH - 1);
});

test('3.1 an undo over the limit is refused and changes nothing', async ({
    page,
}) => {
    const cart = new CartPage(page);
    const { name } = dishOf('limonade-vlierwolk');
    await fillWith(cart, {
        'limonade-vlierwolk': MOST_OF_DISH,
        'taart-honingraat': 1,
    });
    await cart.bin(cart.line(name)).click();
    await expect(cart.lines).toHaveCount(1);
    const undo = cart.undo(name);
    await undo.hover();
    const other = new CartPage(await page.context().newPage());
    await other.addDish('limonade-vlierwolk');
    await page.bringToFront();
    await undo.click();
    await expect(
        cart.message(dishText('limonade-vlierwolk')),
    ).toBeVisible();
    await cart.holds(2);
});
