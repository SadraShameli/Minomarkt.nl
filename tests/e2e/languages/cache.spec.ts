import { Locale } from '@minomarkt/shared/values/locale';
import { messagesIn } from '@minomarkt/web/src/lib/i18n/messages/index';

import { ONE_PROJECT, onSite } from '../findability/look.ts';
import { expect, test } from '../fixtures/shop.ts';
import { dishPage } from '../menu/shop-data.ts';
import { pageIn } from './in-language.ts';

const LANGUAGES = [Locale.Dutch, Locale.English, Locale.Arabic] as const;
const ROUNDS = [LANGUAGES, LANGUAGES.toReversed(), LANGUAGES] as const;

test.beforeEach(({}, { project }) => {
    test.skip(
        project.name !== ONE_PROJECT,
        'The memory of the site is the same for every browser.',
    );
});

test('a page of one language never comes from the memory of another', async ({
    menu,
    request,
}) => {
    const dutchMenu = await menu.read();
    for (const address of [
        '/',
        '/contact/',
        '/producten/',
        '/pakketten/',
        dishPage(await menu.dish()),
    ]) {
        for (const languages of ROUNDS) {
            const shown = await Promise.all(
                languages.map(async (locale) => ({
                    html: await (
                        await request.get(
                            onSite(pageIn(dutchMenu, address, locale)),
                        )
                    ).text(),
                    locale,
                })),
            );
            for (const { html, locale } of shown) {
                const { skip } = messagesIn(locale).frame;
                const others = LANGUAGES.filter((other) => other !== locale);
                expect(html, `${locale} ${address}`).toMatch(
                    new RegExp(`<html[^>]* lang="${locale}"`),
                );
                expect(html, `${locale} ${address}`).toContain(skip);
                for (const other of others) {
                    expect(
                        html,
                        `${other} in ${locale} ${address}`,
                    ).not.toContain(messagesIn(other).frame.skip);
                }
            }
        }
    }
});
