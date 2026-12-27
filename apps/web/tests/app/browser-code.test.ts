import {
    browserCode,
    browserStarts,
    sitePages,
} from '@minomarkt/web/tests/followed-imports';
import { describe, expect, it } from 'vitest';

const LATE_OR_ON_THE_SERVER =
    /^(?:@payloadcms\/(?!live-preview-react$)|algoliasearch|altcha|libphonenumber-js|payload$|react-day-picker|react-instantsearch|sharp|svgo|vanilla-cookieconsent|zod$)/;

const PAGES_WITH_PHONE = new Set(['[locale]/(site)/account/bewerken']);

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

    it('is looked at for every page', () => {
        expect(pages.map(({ name }) => name)).toContain(
            '[locale]/(checkout)/afrekenen',
        );
    });
});
