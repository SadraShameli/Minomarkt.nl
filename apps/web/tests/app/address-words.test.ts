import { globSync } from 'node:fs';
import path from 'node:path';

import { CHOICES } from '@minomarkt/observability/choices';
import { cleanAddress } from '@minomarkt/observability/scrub';
import { pathInWords } from '@minomarkt/shared/address-words';
import { FILES_OF_THE_SITE } from '@minomarkt/shared/locale-path';
import { LOCALES } from '@minomarkt/shared/values/locale';
import { SOURCE_FOLDER } from '@minomarkt/web/tests/folders';
import { describe, expect, it } from 'vitest';

import { routes } from '~/lib/routes';

const PLACES = globSync('**/{page.tsx,route.ts}', {
    cwd: path.join(SOURCE_FOLDER, 'app'),
}).map((file) => `/${path.dirname(file)}`);

const shown = (address: string) => cleanAddress(address, CHOICES.addressWords);

describe('the words that a report may name', () => {
    it('are all folders of the site, in every language', () => {
        expect(PLACES.length).toBeGreaterThan(40);
        for (const place of [
            ...PLACES,
            ...FILES_OF_THE_SITE.map((file) => `/${file}`),
        ]) {
            expect(shown(place)).toBe(place);
        }
        for (const locale of LOCALES) {
            const path = pathInWords(routes.checkout.testOrder, locale);
            expect(shown(`/${locale}${path}`)).toBe(`/${locale}${path}`);
        }
    });

    it.each([
        ['/gerecht/pizza-voorbeeld/', '/gerecht/*/'],
        ['/de/gericht/noor/', '/de/gericht/*/'],
        ['/bestellen/soep/', '/bestellen/*/'],
        ['/categorie/schotels/warm/', '/categorie/*/*/'],
        ['/account/bestelgegevens/1042/', '/account/bestelgegevens/*/'],
        ['/kennisbank/noor-over-kaas/', '/kennisbank/*/'],
        ['/noor/', '/*/'],
    ])('leave out what a person chose: %s', (address, clean) => {
        expect(shown(address)).toBe(clean);
    });
});
