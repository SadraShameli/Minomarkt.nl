import { ProblemCode } from '@minomarkt/shared/problems';

import { FlowTag } from '@minomarkt/tests/flows';
import { dashboard } from '../access/own-staff.ts';
import { expectAccessible } from '../fixtures/accessibility.ts';
import {
    CataloguePage,
    changeWholeShop,
    expect,
    refusalOf,
    sitePage,
    test,
} from '../pages/catalogue.ts';

const PAGE = '/beschikbaarheid';
const SWITCH = '/admin/shop/availability';
const PHONE = { height: 844, width: 390 };
const STOCK = 7;

changeWholeShop();

function rowOf(screen: CataloguePage, list: string, name: string) {
    return screen.page
        .getByRole('list', { exact: true, name: list })
        .getByRole('listitem')
        .filter({ hasText: name });
}

async function search(screen: CataloguePage, name: string) {
    await screen.page
        .getByRole('searchbox', { name: 'Zoek een gerecht of keuze' })
        .fill(name);
    const found = rowOf(screen, 'Gevonden', name);
    await expect(found).toBeVisible();
    return found;
}

test(
    'scenarios 1 and 6: staff switch a dish off until tomorrow, and on again',
    {
        annotation: {
            description:
                '1, after midnight: tests/integration/catalogue/availability.test.ts',
            type: 'scenario in an integration test',
        },
        tag: FlowTag.EverydayChanges,
    },
    async ({ make, onSite, staff: { page, person } }) => {
        const dish = await make.dish();
        const visitor = await onSite(sitePage(dish));
        await visitor.canBeOrdered(true);
        await page.setViewportSize(PHONE);
        const screen = new CataloguePage(page);
        await screen.open(PAGE);
        const found = await search(screen, dish.name);
        await found.getByRole('button', { name: 'Uit tot morgen' }).click();
        await expect(
            screen.says(`${dish.name} staat uit tot morgen.`),
        ).toBeVisible();

        const off = rowOf(screen, 'Nu uit of op', dish.name);
        await expect(off).toContainText(
            new RegExp(`Uit sinds .+, door ${person.name}\\.`),
        );
        await expect(off).toContainText(/Gaat vanzelf weer aan op .+00:00/);
        await expect(
            screen.says('Zet dit ook uit bij Thuisbezorgd.'),
        ).toBeVisible();
        await expect(
            page.getByRole('link', { name: 'Open Thuisbezorgd' }).first(),
        ).toHaveAttribute('href', /^https:/);
        await expectAccessible(page, { within: 'main' });
        await visitor.canBeOrdered(false);

        await off.getByRole('button', { name: 'Aanzetten' }).click();
        await expect(screen.says(`${dish.name} staat aan.`)).toBeVisible();
        await expect(off).toHaveCount(0);
        await visitor.canBeOrdered(true);
    },
);

test(
    'scenario 2: off for good after off until tomorrow has no end',
    {
        annotation: {
            description:
                '2, at midnight: tests/integration/catalogue/availability.test.ts',
            type: 'scenario in an integration test',
        },
    },
    async ({ make, staff: { page } }) => {
        const dish = await make.dish();
        const screen = new CataloguePage(page);
        await screen.open(PAGE);
        const found = await search(screen, dish.name);
        await found.getByRole('button', { name: 'Uit tot morgen' }).click();
        await expect(found).toContainText('Gaat vanzelf weer aan');
        await found.getByRole('button', { name: 'Uitzetten' }).click();
        await expect(screen.says(`${dish.name} staat uit.`)).toBeVisible();
        await expect(found).not.toContainText('Gaat vanzelf weer aan');
        expect((await make.readDish(dish.id)).offUntil).toBeNull();
    },
);

test('scenario 3: a choice that is off is off for every dish with its group', async ({
    make,
    onSite,
    staff: { page },
}) => {
    const group = await make.group({
        choices: [{ label: 'Bosuisaus' }, { label: 'Vlierbessensaus' }],
    });
    const dishes = [await make.dish(), await make.dish()];
    for (const dish of dishes) {
        await make.useGroups(dish, [group]);
    }
    const visitors = await Promise.all(
        dishes.map((dish) => onSite(sitePage(dish))),
    );
    for (const visitor of visitors) {
        await visitor.offers(group.title, 'Bosuisaus', true);
    }
    const screen = new CataloguePage(page);
    await screen.open(PAGE);
    await search(screen, 'Bosuisaus');
    const found = rowOf(screen, 'Gevonden', `Keuze in ${group.staffName}`);
    await found
        .getByRole('button', { exact: true, name: 'Uitzetten' })
        .click();
    await expect(screen.says('Bosuisaus staat uit.')).toBeVisible();
    for (const visitor of visitors) {
        await visitor.offers(group.title, 'Bosuisaus', false);
        await visitor.offers(group.title, 'Vlierbessensaus', true);
    }
});

test('scenario 5: of two presses at once, the second reads that it was done', async ({
    make,
    owner,
    staff: { page },
}) => {
    const { id } = await make.dish();
    const data = { id, seen: 'on', wanted: 'off' };
    const answers = await Promise.all(
        [owner.page, page].map(({ request }) =>
            request.post(dashboard(SWITCH), { data }),
        ),
    );
    expect(answers.filter((answer) => answer.ok())).toHaveLength(1);
    const [second] = answers.filter((answer) => !answer.ok());
    if (second === undefined) {
        throw new Error('Both presses changed the dish.');
    }
    expect((await refusalOf(second)).code).toBe(ProblemCode.AlreadyDone);
});

test('scenario 5: a button from before another change says so', async ({
    make,
    owner,
    staff: { page },
}) => {
    const { id, name } = await make.dish();
    const screen = new CataloguePage(page);
    await screen.open(PAGE);
    const found = await search(screen, name);
    await page.route(`**${SWITCH}`, async (route) => {
        await owner.page.request.post(dashboard(SWITCH), {
            data: { id, seen: 'on', wanted: 'off' },
        });
        await route.fallback();
    });
    await found
        .getByRole('button', { exact: true, name: 'Uitzetten' })
        .click();
    await expect(
        screen.says('Iemand anders was je voor: dit was al gedaan.'),
    ).toBeVisible();
    await expect(
        found.getByRole('button', { name: 'Aanzetten' }),
    ).toBeVisible();
});

test('scenario 7: switching off and on leaves the stock number', async ({
    make,
    owner,
}) => {
    const dish = await make.dish();
    await make.stock(dish.id, { number: STOCK });
    await owner.openDish(dish);
    const form = owner.form('Voorraad en beschikbaarheid');
    await form.getByRole('button', { exact: true, name: 'Uitzetten' }).click();
    await expect(owner.says(`${dish.name} staat uit.`)).toBeVisible();
    await form.getByRole('button', { name: 'Aanzetten' }).click();
    await expect(owner.says(`${dish.name} staat aan.`)).toBeVisible();
    await expect(owner.field(form, 'Voorraad')).toHaveValue(String(STOCK));
    expect((await make.readDish(dish.id)).stock.number).toBe(STOCK);
});

test('staff cannot open or change what belongs to the owner', async ({
    make,
    staff: { page },
}) => {
    const dish = await make.dish();
    const screen = new CataloguePage(page);
    for (const [path, sentence] of [
        ['/keuzes', /Alleen de eigenaar/],
        ['/kenmerken', 'Alleen de eigenaar kan kenmerken aanpassen.'],
        ['/pakketten/nieuw', 'Alleen de eigenaar kan pakketten aanpassen.'],
    ] as const) {
        await screen.open(path);
        await expect(screen.says(sentence)).toBeVisible();
    }
    await screen.open('/products');
    await expect(
        page.getByRole('button', { name: 'Nieuw gerecht' }),
    ).toHaveCount(0);
    await screen.open(`/products/${dish.id}`);
    await expect(
        page.getByRole('heading', { name: 'Prijs en btw' }),
    ).toHaveCount(0);
    for (const [path, data] of [
        [
            `/admin/shop/dishes/${dish.id}`,
            { change: { price_cents: 1 }, version: null },
        ],
        [`/admin/shop/dishes/${dish.id}/stock`, { number: 1, version: null }],
        ['/admin/shop/dishes', { title: 'Van een medewerker' }],
        [`/admin/products/${dish.id}`, { title: 'Van een medewerker' }],
    ] as const) {
        const refused = await page.request.post(dashboard(path), { data });
        expect((await refusalOf(refused)).code, path).toBe(
            ProblemCode.NotAllowed,
        );
    }
    for (const path of ['choice-groups', 'terms', 'offers', 'dishes/export']) {
        const refused = await page.request.get(
            dashboard(`/admin/shop/${path}`),
        );
        expect((await refusalOf(refused)).code, path).toBe(
            ProblemCode.NotAllowed,
        );
    }
    expect((await make.readDish(dish.id)).dish.title).toBe(dish.name);
});
