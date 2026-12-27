import { localizedPath } from '@minomarkt/shared/locale-path';
import { Locale } from '@minomarkt/shared/values/locale';

import { onSite } from '../findability/look.ts';
import { expect, test } from '../fixtures/shop.ts';
import { ONE_PROJECT } from '../menu/shop-data.ts';
import { isIn, languageLink } from './in-language.ts';

test.use({ javaScriptEnabled: false });

test.beforeEach(({}, { project }) => {
    test.skip(
        project.name !== ONE_PROJECT,
        'A page without scripts is the same in every browser.',
    );
});

for (const locale of [Locale.English, Locale.Arabic]) {
    test(`the footer changes the language to ${locale}, and it stays`, async ({
        menu,
        page,
        pages,
        store,
    }) => {
        const { address } = await pages.withBlock('menu-book');
        const [category] = await menu.categories();
        const nameIn = (await store.menu(locale)).categories.find(
            ({ id }) => id === category?.id,
        )?.name;

        await page.goto(address);
        await languageLink(page, Locale.Dutch, locale).click();
        await expect(page).toHaveURL(onSite(localizedPath(address, locale)));
        await isIn(page, locale);
        await expect(
            page
                .getByRole('main')
                .getByText(nameIn ?? '')
                .first(),
        ).toBeVisible();

        await page.goto('/contact/');
        await expect(page).toHaveURL(
            onSite(localizedPath('/contact/', locale)),
        );
        await languageLink(page, locale, Locale.Dutch).click();
        await expect(page).toHaveURL(onSite('/contact/'));
        await isIn(page, Locale.Dutch);
    });
}
