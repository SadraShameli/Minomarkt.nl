import { LOCALES } from '@minomarkt/shared/values/locale';
import { describe, expect, it } from 'vitest';

import {
    addCookieMeasuring,
    COOKIE_WORDS,
} from '~/content/utilities/cookie-measuring';
import { PageOutcome } from '~/content/utilities/page-text';

const NOW = new Date('2027-01-09T12:00:00Z');

function paragraph(text: string) {
    return { children: [{ text, type: 'text' }], type: 'paragraph' };
}

function page(...sentences: string[]) {
    return {
        root: {
            children: [
                paragraph('Bijgewerkt op 27 december 2026.'),
                ...sentences.map(paragraph),
            ],
            type: 'root',
        },
    };
}

describe('the measuring by Cloudflare in the cookie text', () => {
    it.each(LOCALES)('is the only change in %s, with the date', (locale) => {
        const { after, before } = COOKIE_WORDS[locale];
        const change = addCookieMeasuring(
            page('Eerst.', `Daarvoor. ${before}`),
            locale,
            NOW,
        );
        if (change.outcome !== PageOutcome.Added) {
            throw new Error(change.outcome);
        }
        const [top, first, second] = change.document.root.children;

        expect(change.warnings).toEqual([]);
        expect(JSON.stringify(top)).not.toContain('27 december 2026');
        expect(first).toEqual(paragraph('Eerst.'));
        expect(second).toEqual(paragraph(`Daarvoor. ${after}`));
        expect(addCookieMeasuring(change.document, locale, NOW)).toEqual({
            outcome: PageOutcome.Present,
        });
    });

    it.each([
        ['no text', null],
        ['another sentence', page('Anders.')],
    ])('is not added with %s', (_case, stored) => {
        expect(addCookieMeasuring(stored, 'nl', NOW)).toEqual({
            outcome: PageOutcome.NoSection,
        });
    });
});
