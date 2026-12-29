import { Locale } from '@minomarkt/shared/values/locale';

import { expect, test } from '../fixtures/shop.ts';
import { expectNothingSideways } from '../fixtures/sideways.ts';
import { chooseBefore, NOTHING, noticeOf } from '../measuring/visit.ts';
import { ONE_PROJECT, packagePage } from '../menu/shop-data.ts';
import {
    hasWholeWords,
    openIn,
    putInCart,
    readKindsOfPage,
} from './in-language.ts';

const LONGEST_MS = 600_000;
const NARROW_AND_HIGH = { height: 844, width: 320 };
const SCREENS = [
    { height: 568, width: 320 },
    { height: 844, width: 390 },
] as const;

test.beforeEach(({}, { project }) => {
    test.skip(
        project.name !== ONE_PROJECT,
        'The test chooses the width of its screen itself.',
    );
    test.setTimeout(LONGEST_MS);
});

for (const locale of [Locale.German, Locale.Ukrainian, Locale.Polish]) {
    for (const screen of SCREENS) {
        test.describe(`${locale} on ${screen.width} pixels`, () => {
            test.use({ viewport: screen });

            test('every page fits, with whole words', async ({
                context,
                menu,
                page,
                pages,
                store,
            }) => {
                await chooseBefore(context, NOTHING);
                await putInCart(page, locale, await menu.dish());
                const { address: order } = await store.order();
                for (const address of [
                    ...(await readKindsOfPage(menu, pages)).map(
                        (shown) => shown.address,
                    ),
                    order,
                ]) {
                    await test.step(address, async () => {
                        await openIn(page, locale, address);
                        await expectNothingSideways(page);
                        await hasWholeWords(page);
                    });
                }
            });

            test('the cookie notice fits, with whole words', async ({
                page,
            }) => {
                await openIn(page, locale, '/contact/');
                await expect(noticeOf(page)).toBeVisible();
                await expectNothingSideways(page);
                await hasWholeWords(page);
            });
        });
    }
}

test.describe('a narrow and high phone', () => {
    test.use({ viewport: NARROW_AND_HIGH });

    test('the package with the most dishes fits in every language', async ({
        menu,
        page,
    }) => {
        const { packages } = await menu.read();
        const [largest = await menu.package()] = packages.toSorted(
            (one, other) => other.items.length - one.items.length,
        );
        for (const locale of Object.values(Locale)) {
            await openIn(page, locale, packagePage(largest));
            await expectNothingSideways(page);
        }
    });
});
