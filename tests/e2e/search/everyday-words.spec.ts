import {
    expect,
    foundCard,
    LONGEST_FOLLOWING_MS,
    ONE_PROJECT,
    test,
    untilSearchShows,
} from './own-dishes.ts';

const DISHES = [
    'Kipshoarma',
    'Pittige proefwrap',
    'Patat',
    'Turkse pizza',
    'Broodje döner',
    'Pizza tonijn',
    'Pizza garnalen',
    'Pasta mosselen',
    'Pizza ansjovis',
    'Burger met kip',
    'Kapsalon',
    'Falafel vegan',
    'Pizza kip',
] as const;

const WORDS: readonly (readonly [string, readonly string[]])[] = [
    ['shoarma', ['Kipshoarma']],
    ['sjoarma', ['Kipshoarma']],
    ['shawarma', ['Kipshoarma']],
    ['spicy', ['Pittige proefwrap']],
    ['pikant', ['Pittige proefwrap']],
    ['friet', ['Patat']],
    ['frietjes', ['Patat']],
    ['patatje', ['Patat']],
    ['lahmacun', ['Turkse pizza']],
    ['kebab', ['Broodje döner']],
    [
        'vis',
        ['Pizza tonijn', 'Pizza garnalen', 'Pasta mosselen', 'Pizza ansjovis'],
    ],
    ['kipburger', ['Burger met kip']],
    ['kapsaln', ['Kapsalon']],
    ['vegan', ['Falafel vegan']],
    ['pizza met kip', ['Pizza kip']],
];

test('everyday words find their dish', async ({ ownDishes, page }, {
    project,
}) => {
    test.skip(
        project.name !== ONE_PROJECT,
        'The dishes belong to the whole shop, so one browser makes them.',
    );
    test.setTimeout(5 * LONGEST_FOLLOWING_MS);
    const mark = `proefkaart${crypto
        .randomUUID()
        .replaceAll(/[^a-f]/g, '')
        .slice(0, 8)}`;
    for (const name of DISHES) {
        await ownDishes.make({ name, shortText: mark });
    }
    for (const [word, names] of WORDS) {
        await test.step(word, () =>
            untilSearchShows(page, `${word} ${mark}`, async () => {
                for (const name of names) {
                    await expect(foundCard(page, name).first()).toBeVisible({
                        timeout: 1000,
                    });
                }
            }),
        );
    }
    for (const word of ['halal', 'veganistisch']) {
        await test.step(`${word} is not guessed`, async () => {
            await page.goto(`/zoeken/?zoek=${word}`);
            await expect(foundCard(page, 'Falafel vegan')).toHaveCount(0);
        });
    }
});
