import { TermKind } from '@minomarkt/shared/values/catalogue';

import { FlowTag } from '@minomarkt/tests/flows';
import { dashboard } from '../access/own-staff.ts';
import {
    type CataloguePage,
    changeWholeShop,
    expect,
    ownName,
    sitePage,
    test,
} from '../pages/catalogue.ts';

const VERSIONS = 'Eerdere versies';
const STOCK_NOW = 6;

changeWholeShop();

function versionsOf({ page }: CataloguePage) {
    return page
        .getByRole('heading', { exact: true, name: VERSIONS })
        .locator('xpath=ancestor::div[.//li][1]')
        .getByRole('listitem');
}

test(
    'scenario 14: an earlier version comes back, with the stock of now',
    { tag: FlowTag.EverydayChanges },
    async ({ make, onSite, owner }) => {
        const [before, after] = [
            ownName('Verzonnen tekst van eerst'),
            ownName('Verzonnen tekst van later'),
        ];
        const group = await make.group({
            choices: [{ label: 'Muntsaus' }, { label: 'Bessensaus' }],
        });
        const dish = await make.dish({
            change: { subtitle: before },
            priceCents: 1111,
        });
        await make.change(dish.id, { price_cents: 1222, subtitle: after });
        await make.stock(dish.id, { number: STOCK_NOW });
        await make.useGroups(dish, [group]);
        const visitor = await onSite(sitePage(dish));
        await visitor.shows(after);
        const off = await owner.page.request.post(
            dashboard('/admin/shop/availability'),
            { data: { id: dish.id, seen: 'on', wanted: 'off' } },
        );
        expect(off.ok()).toBe(true);

        await owner.openDish(dish);
        const price = versionsOf(owner).filter({ hasText: 'Prijs' });
        await expect(price.first()).toContainText('Gewijzigd:');
        await expect(versionsOf(owner).first()).toContainText(
            'Deze staat nu online of klaar',
        );
        const count = await versionsOf(owner).count();
        const place = await versionsOf(owner).evaluateAll((rows) =>
            rows.findIndex((row) => /Prijs/.test(row.textContent ?? '')),
        );
        expect(place).toBeLessThan(count - 1);
        await versionsOf(owner)
            .nth(place + 1)
            .getByRole('button', { name: 'Terugzetten' })
            .click();
        await expect(
            owner.says('De eerdere versie is teruggezet.'),
        ).toBeVisible();

        const {
            choices,
            dish: restored,
            stock,
        } = await make.readDish(dish.id);
        expect(choices.groups).toEqual([]);
        expect(restored).toMatchObject({ price_cents: 1111 });
        expect(stock.number).toBe(STOCK_NOW);
        await visitor.shows(before);
        await visitor.canBeOrdered(false);
    },
);

test('a part that no longer exists is left out and named', async ({
    make,
    owner,
}) => {
    const term = await make.term(TermKind.Ingredient);
    const dish = await make.dish({ change: { term_ids: [term.id] } });
    await make.change(dish.id, { term_ids: [] });
    const removed = await owner.page.request.delete(
        dashboard(`/admin/shop/terms/${term.id}`),
    );
    expect(removed.ok()).toBe(true);
    await owner.openDish(dish);
    await versionsOf(owner)
        .nth(1)
        .getByRole('button', { name: 'Terugzetten' })
        .click();
    await expect(
        owner.says('De eerdere versie is teruggezet.'),
    ).toBeVisible();
    await expect(
        owner.page
            .getByRole('alert')
            .filter({ hasText: 'Dit bestaat niet meer en is weggelaten:' }),
    ).toContainText(`Kenmerk: ${term.name}`);
});
