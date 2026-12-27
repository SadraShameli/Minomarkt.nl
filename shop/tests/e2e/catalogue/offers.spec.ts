import { z } from 'zod';

import { FlowTag } from '@minomarkt/tests/flows';
import { dashboard, inDatabase } from '../access/own-staff.ts';
import { expectAccessible } from '../fixtures/accessibility.ts';
import {
    changeWholeShop,
    expect,
    type OwnDish,
    ownName,
    read,
    refusalOf,
    send,
    sitePage,
    test,
} from '../pages/catalogue.ts';

const NEW_OFFER = 'Nieuwe aanbieding';
const LISTS = '/admin/price-lists';
const NORMAL_CENTS = 1111;
const OFFER_CENTS = 888;
const SECOND_MS = 1000;
const STARTS_AFTER_MS = 30 * SECOND_MS;
const LASTS_MS = 100 * SECOND_MS;
const LONGEST_MS = 400 * SECOND_MS;
const FIVE = 5;

const Offers = z.object({ offers: z.array(z.object({ id: z.string() })) });

changeWholeShop();

async function knowPriceLongAgo({ id }: OwnDish): Promise<void> {
    await inDatabase(
        (sql) => sql`
            update "price_change" p
            set "valid_from" = now() - interval '60 days'
            from "product_variant" v
            where v."id" = p."variant_id" and v."product_id" = ${id}
        `,
    );
}

test(
    'scenario 25: a new offer says which price customers see crossed out',
    { tag: FlowTag.EverydayChanges },
    async ({ make, onSite, owner }) => {
        const { page } = owner;
        const dish = await make.dish({ priceCents: NORMAL_CENTS });
        await knowPriceLongAgo(dish);
        const visitor = await onSite(sitePage(dish));
        await visitor.shows('11,11');
        await owner.openDish(dish);
        await page.getByRole('button', { name: NEW_OFFER }).click();
        const form = owner.form(NEW_OFFER);
        await owner.field(form, 'Aanbiedingsprijs').fill('12');
        await owner.save(form);
        await expect(
            owner.says(/lager (?:is|zijn) dan de gewone prijs\./),
        ).toBeVisible();
        await owner.field(form, 'Aanbiedingsprijs').fill('8.88');
        await owner.save(form);

        const offer = page
            .getByRole('listitem')
            .filter({ hasText: 'Van-prijs voor klanten:' });
        await expect(offer).toContainText('8,88');
        await expect(offer).toContainText('Loopt nu');
        await expect(offer).toContainText(
            /Van-prijs voor klanten:\s*€\s*11,11/,
        );
        await expectAccessible(page, { within: 'main' });
        await visitor.shows('8,88');
        await expect(
            visitor.page
                .getByRole('main')
                .getByText('Oorspronkelijke prijs')
                .first(),
        ).toBeAttached();

        await offer.getByRole('button', { name: 'Stoppen' }).click();
        await owner.answer('Stoppen');
        await expect(
            owner.says('De aanbieding is gestopt.'),
        ).toBeVisible();
        await expect(offer).toHaveCount(0);
        await visitor.becomes(() =>
            expect(
                visitor.page.getByRole('main').getByText('8,88'),
            ).toHaveCount(0),
        );
    },
);

test('scenario 25: a price of less than 30 days says why there is none', async ({
    make,
    owner,
}) => {
    const dish = await make.dish({ priceCents: NORMAL_CENTS });
    await make.offer(dish, OFFER_CENTS);
    await owner.openDish(dish);
    await expect(
        owner.page
            .getByRole('listitem')
            .filter({ hasText: 'Van-prijs voor klanten:' }),
    ).toContainText(
        'Nog geen. Bij het begin is de prijs nog geen 30 dagen bekend.',
    );
});

test('scenario 24: an offer begins and ends by itself', async ({
    make,
    onSite,
}) => {
    test.setTimeout(LONGEST_MS);
    const dish = await make.dish({ priceCents: NORMAL_CENTS });
    const visitor = await onSite(sitePage(dish));
    const start = Date.now() + STARTS_AFTER_MS;
    await make.offer(dish, OFFER_CENTS, {
        ends_at: new Date(start + LASTS_MS).toISOString(),
        starts_at: new Date(start).toISOString(),
    });
    const waitUntil = (moment: number) =>
        visitor.page.waitForTimeout(Math.max(0, moment - Date.now()));
    await visitor.shows('11,11');
    await waitUntil(start);
    await visitor.shows('8,88');
    await waitUntil(start + LASTS_MS);
    await visitor.becomes(() =>
        expect(visitor.page.getByRole('main').getByText('8,88')).toHaveCount(
            0,
        ),
    );
    await visitor.shows('11,11');
});

test('scenario 26: a second offer in the same days is refused by name', async ({
    make,
    owner,
}) => {
    const { page } = owner;
    const dish = await make.dish({ priceCents: NORMAL_CENTS });
    const { title } = await make.priceList([{ cents: OFFER_CENTS, dish }]);
    await owner.openDish(dish);
    await page.getByRole('button', { name: NEW_OFFER }).click();
    const form = owner.form(NEW_OFFER);
    await owner.field(form, 'Aanbiedingsprijs').fill('7.77');
    await owner.save(form);
    await expect(
        owner.says(`In deze dagen loopt al de aanbieding "${title}".`),
    ).toBeVisible();
    await expect(owner.field(form, 'Aanbiedingsprijs')).toHaveValue('7.77');

    const inMedusa = await send(
        page,
        LISTS,
        await make.priceListBody([{ cents: 777, dish }]),
    );
    const { message } = await refusalOf(inMedusa);
    expect(message).toContain(dish.name);
    expect(message).toContain(title);
});

test('scenario 34: a price list with five dishes counts whole or not at all', async ({
    make,
    owner,
}) => {
    const dishes: OwnDish[] = [];
    for (let made = 0; made < FIVE; made += 1) {
        dishes.push(
            await make.dish({ isPublished: false, priceCents: NORMAL_CENTS }),
        );
    }
    const pricesWith = (last: number) =>
        dishes.map((dish, place) => ({
            cents: place === FIVE - 1 ? last : OFFER_CENTS,
            dish,
        }));
    const refused = await send(
        owner.page,
        LISTS,
        await make.priceListBody(pricesWith(NORMAL_CENTS)),
    );
    expect((await refusalOf(refused)).message).toContain(
        dishes.at(-1)?.name ?? '',
    );
    for (const { id } of dishes) {
        const { offers } = await read(
            owner.page,
            `/admin/shop/offers?dish=${id}`,
            Offers,
        );
        expect(offers).toEqual([]);
    }

    const { id } = await make.priceList(pricesWith(OFFER_CENTS));
    await owner.open(`/price-lists/${id}`);
    const check = owner.page
        .getByRole('row')
        .filter({ hasText: 'Nog geen. Bij het begin' });
    await expect(check).toHaveCount(FIVE);
    for (const { name } of dishes) {
        await expect(check.filter({ hasText: name })).toContainText('8,88');
        await expect(
            owner.page.getByRole('region', { name }),
        ).toContainText(/Aanbieding €\s*8,88, gewone prijs €\s*11,11/);
    }
});

test('scenario 35: groups, amounts and overrides are refused, and the text stays', async ({
    make,
    owner,
}) => {
    const { page } = owner;
    const dish = await make.dish({ priceCents: NORMAL_CENTS });
    const { id, title } = await make.priceList([{ cents: OFFER_CENTS, dish }]);
    const typed = ownName('Verzonnen andere naam');
    await owner.open(`/price-lists/${id}/edit`);
    const drawer = page.getByRole('dialog');
    await drawer.locator('input[name="title"]').fill(typed);
    await drawer.getByRole('radio', { name: /Overschrijving/ }).click();
    await owner.save(drawer);
    await expect(
        owner.says(
            'Kies het type aanbieding. Een overschrijving kan niet.',
        ),
    ).toBeVisible();
    await expect(drawer.locator('input[name="title"]')).toHaveValue(typed);

    const forGroup = await send(page, `${LISTS}/${id}`, {
        rules: { 'customer.groups.id': ['cusgroup_invented'] },
    });
    expect((await refusalOf(forGroup)).message).toContain(
        'Haal de klantgroep weg.',
    );
    const other = await make.dish({ priceCents: NORMAL_CENTS });
    const [price] = z
        .object({ prices: z.array(z.object({}).loose()) })
        .parse(
            await make.priceListBody([{ cents: OFFER_CENTS, dish: other }]),
        ).prices;
    const forMany = await send(
        page,
        LISTS,
        await make.priceListBody([], {
            prices: [{ ...price, min_quantity: 3 }],
        }),
    );
    expect((await refusalOf(forMany)).message).toContain(
        'zonder aantallen',
    );
    const stored = await page.request.get(dashboard(`${LISTS}/${id}`));
    expect(await stored.json()).toMatchObject({
        price_list: { title, type: 'sale' },
    });
});
