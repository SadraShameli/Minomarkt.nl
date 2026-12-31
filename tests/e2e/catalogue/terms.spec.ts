import { TermKind } from '@minomarkt/shared/values/catalogue';
import { z } from 'zod';

import { expectAccessible } from '../fixtures/accessibility.ts';
import {
    type CataloguePage,
    changeWholeShop,
    expect,
    ownName,
    read,
    sitePage,
    test,
} from '../pages/catalogue.ts';

const LIST = '/kenmerken?soort=';
const DATA = 'Gegevens';

const Terms = z.object({
    terms: z.array(z.object({ id: z.string(), name: z.string() })),
});

changeWholeShop();

async function openTerm(owner: CataloguePage, kind: TermKind, name: string) {
    const { page } = owner;
    await owner.open(`${LIST}${kind}`);
    await page.getByRole('searchbox', { name: 'Zoek op naam' }).fill(name);
    await page.getByRole('button', { name }).first().click();
    const drawer = page.getByRole('dialog', { name });
    await expect(
        drawer.getByRole('heading', { name: 'Waar dit wordt gebruikt' }),
    ).toBeVisible();
    return drawer;
}

test('the owner adds an ingredient and changes its name on the site', async ({
    make,
    onSite,
    owner,
}) => {
    const { page } = owner;
    const name = ownName('Verzonnen kruid');
    await owner.open(`${LIST}${TermKind.Ingredient}`);
    await page.getByRole('button', { exact: true, name: 'Toevoegen' }).click();
    const added = page.getByRole('dialog', { name: 'Ingrediënt toevoegen' });
    await added.getByLabel('Naam', { exact: true }).fill(name);
    await added
        .getByLabel('Webadres', { exact: true })
        .fill(name.toLowerCase().replaceAll(' ', '-'));
    await expectAccessible(page);
    await owner.save(added);
    await expect(added).toBeHidden();

    const { terms } = await read(page, '/admin/shop/terms', Terms);
    const id = terms.find((term) => term.name === name)?.id ?? '';
    expect(id).not.toBe('');
    make.keep(`/admin/shop/terms/${id}`);
    const dish = await make.dish({ change: { term_ids: [id] } });
    const visitor = await onSite(sitePage(dish));
    await visitor.shows(name);

    const drawer = await openTerm(owner, TermKind.Ingredient, name);
    await expect(drawer).toContainText(dish.name);
    const after = ownName('Verzonnen bloem');
    const form = owner.form(DATA);
    await owner.field(form, 'Naam').fill(after);
    await owner.save(form);
    await owner.isSaved(form);
    await visitor.shows(after);
});

test('a term that a dish still uses is not deleted', async ({
    make,
    owner,
}) => {
    const term = await make.term(TermKind.Diet);
    const dish = await make.dish({ change: { term_ids: [term.id] } });
    const drawer = await openTerm(owner, TermKind.Diet, term.name);
    await drawer.getByRole('button', { name: 'Verwijderen' }).click();
    await owner.answer('Verwijderen');
    await expect(
        owner.says(`Dit wordt nog gebruikt door ${dish.name}.`),
    ).toBeVisible();

    await make.change(dish.id, { term_ids: [] });
    await drawer.getByRole('button', { name: 'Verwijderen' }).click();
    await owner.answer('Verwijderen');
    await expect(owner.says(`${term.name} is verwijderd.`)).toBeVisible();
});

test('two terms become one, on every dish', async ({ make, onSite, owner }) => {
    const stays = await make.term();
    const goes = await make.term();
    const dish = await make.dish({ change: { term_ids: [goes.id] } });
    const drawer = await openTerm(owner, TermKind.Ingredient, stays.name);
    await drawer.getByLabel('Kenmerk dat verdwijnt').click();
    const option = owner.page.getByRole('option', {
        exact: true,
        name: goes.name,
    });
    await option.evaluate((item) => item.scrollIntoView({ block: 'center' }));
    await option.click();
    await drawer.getByRole('button', { name: 'Samenvoegen' }).click();
    await expect(owner.question()).toContainText(
        `${goes.name} verdwijnt en wordt overal ${stays.name}.`,
    );
    await owner.answer('Samenvoegen');
    await expect(owner.says('De kenmerken zijn samengevoegd.')).toBeVisible();
    await expect(drawer).toContainText(dish.name);
    await (await onSite(sitePage(dish))).shows(stays.name);
});
