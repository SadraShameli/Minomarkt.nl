import { dishPage, ONE_PROJECT } from '../menu/shop-data.ts';
import { expect, test } from '../pages/catalogue.ts';

const OFFER_CENTS = 123;
const LONGEST_TEST_MS = 240_000;

test('the dish page explains how reviews are checked', async ({
    menu,
    page,
}) => {
    await page.goto(dishPage(await menu.dish()));
    const reviews = page.getByRole('region', { name: 'Beoordelingen' });
    for (const sentence of [
        'Iedereen kan een beoordeling schrijven.',
        'We lezen elke beoordeling voordat deze online komt.',
        'Bij andere beoordelingen is dat niet gecontroleerd.',
        'De score is het gemiddelde van alle goedgekeurde beoordelingen met sterren.',
    ]) {
        await expect(reviews).toContainText(sentence);
    }
});

test('an offer without 30 days of history shows no old price', async ({
    make,
    onSite,
}, { project }) => {
    test.skip(
        project.name !== ONE_PROJECT,
        'An offer counts for the whole shop, so one browser makes it.',
    );
    test.setTimeout(LONGEST_TEST_MS);
    const dish = await make.dish();
    await make.offer(dish, OFFER_CENTS);
    const visitor = await onSite(dishPage(dish));
    await visitor.shows('€1,23');
    await expect(
        visitor.page.getByRole('main').getByText('Oorspronkelijke prijs'),
    ).toHaveCount(0);
});
