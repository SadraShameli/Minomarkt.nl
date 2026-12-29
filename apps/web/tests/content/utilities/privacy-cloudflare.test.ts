import { describe, expect, it } from 'vitest';

import { addCloudflare } from '~/content/utilities/privacy-cloudflare';
import { PrivacyOutcome } from '~/content/utilities/privacy-text';

const NOW = new Date('2027-01-09T12:00:00Z');

function words(text: string) {
    return { text, type: 'text' };
}

function block(type: string, ...children: object[]) {
    return { children, type };
}

function item(text: string, value: number) {
    return { ...block('listitem', words(text)), value };
}

const TOP = block(
    'paragraph',
    words('Bijgewerkt op 27 december 2026 voor alle klanten.'),
);
const HOSTING = item('Hosting van de shop', 1);
const BACKUPS = item('Backblaze (reservekopieën)', 2);
const AFTER = block('paragraph', words('Sinds 1 maart 2019 in Alkmaar.'));

function page(...children: object[]) {
    return { root: { children, direction: 'ltr', type: 'root' } };
}

const PAGE = page(TOP, block('list', HOSTING, BACKUPS), AFTER);

function added(stored: unknown) {
    const change = addCloudflare(stored, 'nl', NOW);
    if (change.outcome !== PrivacyOutcome.Added) {
        throw new Error(change.outcome);
    }
    return change;
}

describe('the paragraph about Cloudflare', () => {
    it('stands before Backblaze, and only the date at the top changes', () => {
        const { document, warnings } = added(PAGE);
        const [top, list, after] = document.root.children;
        const items = list?.children ?? [];

        expect(warnings).toEqual([]);
        expect(top).toEqual(
            block(
                'paragraph',
                words('Bijgewerkt op 9 januari 2027 voor alle klanten.'),
            ),
        );
        expect(after).toEqual(AFTER);
        expect(items).toHaveLength(3);
        expect(items[0]).toEqual(HOSTING);
        expect(items[1]?.value).toBe(2);
        expect(items[1]?.children?.[0]?.text).toBe('Cloudflare');
        expect(items[2]).toEqual({ ...BACKUPS, value: 3 });
        expect(document.root.direction).toBe('ltr');
    });

    it('is added once', () => {
        const { document } = added(PAGE);
        expect(addCloudflare(document, 'nl', NOW)).toEqual({
            outcome: PrivacyOutcome.Present,
        });
    });

    it.each([
        ['nl', 'Cloudflare geeft alleen het verkeer door.'],
        ['en', 'Cloudflare only passes the traffic on.'],
        ['de', 'Cloudflare leitet nur den Datenverkehr weiter.'],
        ['tr', 'Cloudflare yalnızca trafiği iletir.'],
        ['pl', 'Cloudflare tylko przekazuje ruch.'],
        ['uk', 'Cloudflare лише передає трафік.'],
        ['ar', 'Cloudflare تمرر حركة البيانات فقط.'],
        ['fa', 'Cloudflare فقط ترافیک را عبور می‌دهد.'],
    ] as const)('says in %s that the data stays', (locale, sentence) => {
        const change = JSON.stringify(addCloudflare(PAGE, locale, NOW));
        expect(change).toContain(sentence);
        expect(change).toContain('https://www.cloudflare.com/privacypolicy/');
    });

    it.each([
        ['no text', null],
        ['no list', page(TOP, AFTER)],
        ['no Backblaze', page(TOP, block('list', HOSTING))],
    ])('is not added with %s', (_case, stored) => {
        expect(addCloudflare(stored, 'nl', NOW)).toEqual({
            outcome: PrivacyOutcome.NoSection,
        });
    });

    it('is added without a date where none stands at the top', () => {
        const top = block('paragraph', words('Ons privacybeleid.'));
        const { document, warnings } = added(page(top, block('list', BACKUPS)));
        expect(warnings).toEqual(['No date was found at the top']);
        expect(document.root.children[0]).toEqual(top);
    });
});
