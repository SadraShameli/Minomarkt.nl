import path from 'node:path';

import { SOURCE_FOLDER } from '@minomarkt/web/tests/folders';
import {
    browserCode,
    browserStarts,
    shortName,
    sitePages,
    sourceFile,
} from '@minomarkt/web/tests/followed-imports';
import { describe, expect, it } from 'vitest';

const LATE_OR_ON_THE_SERVER =
    /^(?:@base-ui\/react\/navigation-menu$|@payloadcms\/(?!live-preview-react$)|algoliasearch|libphonenumber-js|payload$|react-day-picker|react-instantsearch|sharp|svgo|vanilla-cookieconsent|zod$)/;

const EVERY_PAGE_STARTS = [
    'app/global-error.tsx',
    'instrumentation-client.ts',
].map((file) => path.join(SOURCE_FOLDER, file));

const SHOWN_AT_ONCE = [
    'features/account/sign-in/sign-in-column.tsx',
    'features/cart/page/cart-screen.tsx',
    'features/checkout/checkout-form.tsx',
    'features/menu/card/menu-card.tsx',
    'features/menu/catalogue/browser-parts.ts',
    'features/menu/dish-row.tsx',
    'views/home/dishes/dish-show.tsx',
];

const MOVES_BY_ITSELF = [
    'features/account/sign-in/sign-in-column.tsx',
    'features/cart/page/cart-screen.tsx',
    'features/checkout/checkout-form.tsx',
    'features/checkout/checkout-steps.tsx',
    'views/home/dishes/dish-show.tsx',
];

const LARGE_MOTION = new Set(['animate', 'motion', 'useSpring']);

const PAGE_OF_PAYLOAD = '[locale]/(site)/[...path]';

const PAGES_WITHOUT_A_FORM = [
    '[locale]/(site)',
    PAGE_OF_PAYLOAD,
    '[locale]/(site)/categorie/[...category]',
    '[locale]/(site)/gerecht/[dish]',
    '[locale]/(site)/kennisbank/[article]',
];

const OF_SOME_DESIGNS = [
    'components/page/moving-row.tsx',
    'features/cart/page/cart-screen.tsx',
    'features/checkout/checkout-form.tsx',
    'features/menu/card/menu-card.tsx',
    'features/menu/catalogue/catalogue-list.tsx',
    'features/menu/dish-card.tsx',
    'views/home/dishes/dish-show.tsx',
];

const pages = sitePages();

describe('the code that a page loads at once', () => {
    it('has no Sentry and no zod before the page itself', () => {
        const { files, packages } = browserCode(EVERY_PAGE_STARTS, {
            withLate: false,
        });
        expect([...files].map(shortName)).toContain(
            '../../packages/observability/src/browser-reports.ts',
        );
        expect([...files].map(shortName)).not.toContain(
            'src/features/error-reports/recording.ts',
        );
        expect(
            [...packages.keys()].filter((address) =>
                /^(?:@sentry\/|zod)/.test(address),
            ),
        ).toEqual([]);
    });

    it('has no texts of a page in the look of a broken site', () => {
        const { packages } = browserCode(
            [path.join(SOURCE_FOLDER, 'app/global-error.tsx')],
            { withLate: false },
        );
        expect([...packages.keys()]).toContain('react');
        expect([...packages.keys()]).not.toContain('@base-ui/react/button');
        expect([...packages.keys()]).not.toContain('next-intl');
    });

    it.each(pages)('has no heavy package on $name', ({ starts }) => {
        const { files, packages } = browserCode(browserStarts(starts), {
            withLate: false,
        });
        const heavy = [...packages]
            .filter(([address]) => LATE_OR_ON_THE_SERVER.test(address))
            .map(([address, way]) => `${way} > ${address}`);
        expect(heavy).toEqual([]);
        expect(files.size).toBeGreaterThan(1);
    });

    it.each(SHOWN_AT_ONCE)('has no heavy package in %s', (file) => {
        const { packages } = browserCode([path.join(SOURCE_FOLDER, file)], {
            withLate: false,
        });
        expect(
            [...packages.keys()].filter((address) =>
                LATE_OR_ON_THE_SERVER.test(address),
            ),
        ).toEqual([]);
    });

    it.each(MOVES_BY_ITSELF)('has no large part of Motion in %s', (file) => {
        const { files } = browserCode([path.join(SOURCE_FOLDER, file)], {
            withLate: false,
        });
        const large = [...files].filter((one) =>
            sourceFile(one).loads.some(
                ({ address, names }) =>
                    address === 'motion/react' &&
                    (names ?? ['motion']).some((name) =>
                        LARGE_MOTION.has(name),
                    ),
            ),
        );
        expect(large.map(shortName)).toEqual([]);
    });

    it.each(PAGES_WITHOUT_A_FORM)('waits with the forms on %s', (name) => {
        const page = pages.find((one) => one.name === name);
        const { files, packages } = browserCode(
            browserStarts(page?.starts ?? []),
            { withLate: false },
        );
        expect(files.size).toBeGreaterThan(1);
        expect(
            [...packages.keys()].filter((address) =>
                /^(?:@hookform\/|react-hook-form$)/.test(address),
            ),
        ).toEqual([]);
    });

    it('has filters in the address only in the part that has them', () => {
        const page = pages.find(({ name }) => name === PAGE_OF_PAYLOAD);
        const starts = browserStarts(page?.starts ?? []);
        const adapter = 'nuqs/adapters/next/app';
        expect([
            ...browserCode(starts, { withLate: false }).packages.keys(),
        ]).not.toContain(adapter);
        expect([
            ...browserCode(starts, { withLate: true }).packages.keys(),
        ]).toContain(adapter);
    });

    it('has the windows of Base UI on no page that shows none', () => {
        const home = pages.find(({ name }) => name === '[locale]/(site)');
        const { files, packages } = browserCode(
            browserStarts(home?.starts ?? []),
            { withLate: false },
        );
        const names = [...files].map(shortName);
        expect(names).toContain('src/components/frame/phone-menu.tsx');
        expect(names).not.toContain(
            'src/components/frame/phone-menu-window.tsx',
        );
        expect([...packages.keys()]).not.toContain('@base-ui/react/dialog');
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

    it.each(pages)('has no look of a broken page on $name', ({ starts }) => {
        const { files } = browserCode(browserStarts(starts), {
            withLate: false,
        });
        expect([...files].map(shortName)).not.toContain(
            'src/views/fault/fault-view.tsx',
        );
    });

    it('is looked at for every page', () => {
        expect(pages.map(({ name }) => name)).toContain(
            '[locale]/(checkout)/afrekenen',
        );
    });
});
