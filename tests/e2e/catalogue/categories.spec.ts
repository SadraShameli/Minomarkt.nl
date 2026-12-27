import { z } from 'zod';

import { dashboard } from '../access/own-staff.ts';
import { expectAccessible } from '../fixtures/accessibility.ts';
import {
    changeWholeShop,
    expect,
    ownName,
    read,
    refusalOf,
    test,
} from '../pages/catalogue.ts';

const FORM = 'Categorie op de site';

const MadeCategory = z.object({
    product_category: z.object({ id: z.string() }),
});
const StoredCategory = z.object({
    category: z.looseObject({ home_name: z.string().nullable() }),
});

changeWholeShop();

test('the owner sets where a category stands, and its text in Google', async ({
    make,
    onSite,
    owner,
}) => {
    const name = ownName('Verzonnen categorie');
    const handle = name.toLowerCase().replaceAll(' ', '-');
    const made = await make.do('/admin/product-categories', {
        handle,
        is_active: true,
        is_internal: false,
        name,
    });
    const { id } = MadeCategory.parse(await made.json()).product_category;
    make.keep(`/admin/product-categories/${id}`);

    await owner.open(`/categories/${id}`);
    const form = owner.form(FORM);
    await owner.choose(form, 'Soort gerecht', 'Nagerechten');
    await form.getByLabel('Homepage, bij de gerechten').click();
    await owner.field(form, 'Korte naam op de homepage').fill('Verzonnen');
    await owner.field(form, 'Plek op de homepage').fill('0');
    await owner.save(form);
    await expect(form).toContainText('Vul 1 of hoger in, of laat dit leeg.');
    await expect(owner.field(form, 'Korte naam op de homepage')).toHaveValue(
        'Verzonnen',
    );

    const title = ownName('Verzonnen titel');
    await owner.field(form, 'Plek op de homepage').fill('9');
    await owner.field(form, 'Titel in Google').fill(title);
    await expectAccessible(owner.page, { within: 'main' });
    await owner.save(form);
    await owner.isSaved(form);
    const { category } = await read(
        owner.page,
        `/admin/shop/categories/${id}`,
        StoredCategory,
    );
    expect(category).toMatchObject({
        hidden_places: ['home'],
        home_name: 'Verzonnen',
        home_position: 9,
        kind: 'desserts',
        search_title: title,
    });
    const visitor = await onSite(`/product-category/${handle}/`);
    await visitor.becomes(() =>
        expect(visitor.page).toHaveTitle(new RegExp(title), { timeout: 5000 }),
    );
});

test('staff cannot read or change a category', async ({ make, staff }) => {
    const id = await make.categoryId('winkeltje');
    const address = dashboard(`/admin/shop/categories/${id}`);
    const { request } = staff.page;
    for (const answer of [
        await request.get(address),
        await request.post(address, { data: {} }),
    ]) {
        expect((await refusalOf(answer)).code).toBe('not_allowed');
    }
});
