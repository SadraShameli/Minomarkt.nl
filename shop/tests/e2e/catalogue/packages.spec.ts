import { PriceRule } from '@minomarkt/shared/values/catalogue';
import type { Locator } from '@playwright/test';
import { z } from 'zod';

import { expectAccessible } from '../fixtures/accessibility.ts';
import { dishOf, packageOf } from '../menu/shop-data.ts';
import {
    changeWholeShop,
    expect,
    ownName,
    read,
    refusalOf,
    send,
    test,
} from '../pages/catalogue.ts';

const FORM = 'Pakket';
const AMOUNTS = ['Gerechten samen', 'Korting', 'Klanten betalen'] as const;

const Products = z.object({
    products: z.array(z.object({ id: z.string() })).length(1),
});

changeWholeShop();

async function showsAmounts(
    form: Locator,
    euros: readonly [string, string, string],
): Promise<void> {
    for (const [place, name] of AMOUNTS.entries()) {
        await expect(
            form
                .locator('dl > div')
                .filter({ has: form.page().getByText(name, { exact: true }) })
                .locator('dd'),
        ).toContainText(euros[place] ?? '');
    }
}

test('scenario 22: the price follows the rule and the dishes, as in the cart', async ({
    owner,
}) => {
    const { products } = await read(
        owner.page,
        `/admin/products?fields=id&handle=${packageOf('duo').address}`,
        Products,
    );
    await owner.open(`/pakketten/${products[0]?.id ?? ''}`);
    const form = owner.form(FORM);
    await showsAmounts(form, ['22,72', '2,84', '19,88']);
    await expectAccessible(owner.page, { within: 'main' });

    await owner.choose(form, 'Prijsregel', 'Vaste prijs');
    await expect(form).toContainText(
        'Vul de korting of de prijs in, dan zie je wat klanten betalen.',
    );
    await owner.field(form, 'Prijs van het pakket').fill('15');
    await showsAmounts(form, ['22,72', '7,72', '15,00']);
    await owner.choose(form, 'Prijsregel', 'Vast bedrag korting');
    await owner.field(form, 'Korting in euro').fill('2.50');
    await showsAmounts(form, ['22,72', '2,50', '20,22']);
    await owner.choose(
        form,
        'Prijsregel',
        'Prijs van de gerechten samen',
    );
    await owner
        .field(form, `Aantal van ${dishOf('burger-tractor').name}`)
        .fill('4');
    await owner
        .field(form, `Aantal van ${dishOf('limonade-vlierwolk').name}`)
        .fill('4');
    await showsAmounts(form, ['45,44', '0,00', '45,44']);

    await form.getByRole('button', { name: 'Terugzetten' }).click();
    await showsAmounts(form, ['22,72', '2,84', '19,88']);
});

test('the owner makes a package, which starts as a draft', async ({
    make,
    owner,
}) => {
    const { page } = owner;
    const dish = await make.dish({ priceCents: 800 });
    const name = ownName('Verzonnen lunch');
    await owner.open('/pakketten');
    await page.getByRole('link', { name: 'Pakket maken' }).click();
    const form = owner.form(FORM);
    await owner.field(form, 'Naam').fill(name);
    await owner.find(form, 'Gerecht toevoegen', dish.name);
    await owner.field(form, `Aantal van ${dish.name}`).fill('2');
    await owner.choose(form, 'Prijsregel', 'Percentage korting');
    await owner.field(form, 'Korting in procenten').fill('12.5');
    await showsAmounts(form, ['16,00', '2,00', '14,00']);
    await owner.save(form);
    await page.waitForURL(/\/pakketten\/prod_/);
    const id = new URL(page.url()).pathname.split('/').at(-1) ?? '';
    make.keep(`/admin/products/${id}`);
    await expect(owner.field(form, 'Status')).toHaveText('Concept');
    await showsAmounts(form, ['16,00', '2,00', '14,00']);
});

test('scenario 23: a package with a draft or removed dish is not published', async ({
    make,
    owner,
}) => {
    const dish = await make.dish();
    const draft = await make.dish({ isPublished: false });
    const pack = await make.package(
        [
            { amount: 1, dish },
            { amount: 1, dish: draft },
        ],
        { rule: PriceRule.Sum },
    );
    await owner.open(`/pakketten/${pack.id}`);
    const form = owner.form(FORM);
    await expect(form).toContainText('Niet online');
    await owner.choose(form, 'Status', 'Online');
    await owner.save(form);
    await expect(
        owner.says(`${draft.name} staat nog niet op de site.`),
    ).toBeVisible();
    await expect(owner.field(form, 'Status')).toHaveText('Online');

    const inMedusa = await send(owner.page, `/admin/products/${pack.id}`, {
        status: 'published',
    });
    expect((await refusalOf(inMedusa)).message).toContain(draft.name);
    const removed = await send(
        owner.page,
        `/admin/products/${dish.id}`,
        {},
        'delete',
    );
    expect((await refusalOf(removed)).message).toContain(pack.name);
});
