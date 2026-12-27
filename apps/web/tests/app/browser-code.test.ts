import path from 'node:path';

import { SOURCE_FOLDER } from '@minomarkt/web/tests/folders';
import {
    browserCode,
    browserStarts,
    shortName,
    sitePages,
} from '@minomarkt/web/tests/followed-imports';
import { describe, expect, it } from 'vitest';

const LATE_OR_ON_THE_SERVER =
    /^(?:@payloadcms\/(?!live-preview-react$)|algoliasearch|altcha|libphonenumber-js|payload$|react-day-picker|react-instantsearch|sharp|svgo|vanilla-cookieconsent|zod$)/;

const PAGES_WITH_PHONE = new Set(['[locale]/(site)/account/bewerken']);

const SHOWN_AT_ONCE = [
    'features/account/sign-in/sign-in-column.tsx',
    'features/cart/page/cart-screen.tsx',
    'features/checkout/checkout-form.tsx',
    'features/menu/card/menu-card.tsx',
    'features/menu/catalogue/browser-parts.ts',
    'features/menu/dish-row.tsx',
    'views/home/dishes/dish-show.tsx',
    'views/home/layer-stack.tsx',
];

const PAGE_OF_PAYLOAD = '[locale]/(site)/[...path]';

const OF_SOME_DESIGNS = [
    'components/page/moving-row.tsx',
    'features/cart/page/cart-screen.tsx',
    'features/checkout/checkout-form.tsx',
    'features/menu/card/menu-card.tsx',
    'features/menu/catalogue/catalogue-list.tsx',
    'features/menu/dish-card.tsx',
    'views/home/dishes/dish-show.tsx',
    'views/home/layer-stack.tsx',
];

const pages = sitePages();

describe('the code that a page loads at once', () => {
    it.each(pages)('has no heavy package on $name', ({ name, starts }) => {
        const { files, packages } = browserCode(browserStarts(starts), {
            withLate: false,
        });
        const heavy = [...packages]
            .filter(
                ([address]) =>
                    LATE_OR_ON_THE_SERVER.test(address) &&
                    !(
                        address.startsWith('libphonenumber-js') &&
                        PAGES_WITH_PHONE.has(name)
                    ),
            )
            .map(([address, way]) => `${way} > ${address}`);
        expect(heavy).toEqual([]);
        expect(files.size).toBeGreaterThan(1);
    });

    it.each(SHOWN_AT_ONCE)('has no zod in %s, which shows at once', (file) => {
        const { packages } = browserCode(
            [path.join(SOURCE_FOLDER, file)],
            { withLate: false },
        );
        expect(packages.get('zod')).toBeUndefined();
    });

    it('has no large part of one design on a page of Payload', () => {
        const page = pages.find(({ name }) => name === PAGE_OF_PAYLOAD);
        const { files } = browserCode(browserStarts(page?.starts ?? []), {
            withLate: false,
        });
        const names = [...files].map(shortName);
        expect(names).toContain('src/views/home/on-demand.tsx');
        expect(
            OF_SOME_DESIGNS.filter((file) => names.includes(`src/${file}`)),
        ).toEqual([]);
    });

    it('is looked at for every page', () => {
        expect(pages.map(({ name }) => name)).toContain(
            '[locale]/(checkout)/afrekenen',
        );
    });
});
