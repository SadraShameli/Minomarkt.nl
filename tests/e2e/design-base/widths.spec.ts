import { Locale } from '@minomarkt/shared/values/locale';

import { ONE_PROJECT } from '../findability/look.ts';
import { expect, test } from '../fixtures/shop.ts';
import { expectNothingSideways } from '../fixtures/sideways.ts';
import { openIn, readKindsOfPage } from '../languages/in-language.ts';
import { chooseBefore, NOTHING } from '../measuring/visit.ts';

const LONGEST_MS = 900_000;
const HEIGHT = 900;
const NARROWEST = 320;
const WIDTHS = [
    320, 360, 390, 480, 640, 768, 900, 1024, 1180, 1280, 1440,
] as const;
const LETTERS = {
    'letters twice as large': 2,
    'the usual letters': 1,
} as const;
const LANGUAGES = [Locale.Dutch, Locale.German, Locale.Persian] as const;

test.use({ contextOptions: { reducedMotion: 'reduce' } });

test.beforeEach(async ({ context }, { project }) => {
    test.skip(
        project.name !== ONE_PROJECT,
        'One browser goes through all the widths.',
    );
    await chooseBefore(context, NOTHING);
});

for (const locale of LANGUAGES) {
    for (const [name, times] of Object.entries(LETTERS)) {
        test(`every page fits from a phone to a desk in ${locale} with ${name}`, async ({
            menu,
            page,
            pages,
        }) => {
            test.setTimeout(LONGEST_MS);
            const kinds = await readKindsOfPage(menu, pages);
            for (const { address, status } of kinds) {
                expect
                    .soft(await openIn(page, locale, address), address)
                    .toBe(status);
                for (const width of WIDTHS.filter(
                    (one) => one / times >= NARROWEST,
                )) {
                    await page.setViewportSize({
                        height: HEIGHT / times,
                        width: width / times,
                    });
                    await expectNothingSideways(
                        page,
                        `${address} at ${width} pixels`,
                    );
                }
            }
        });
    }
}
