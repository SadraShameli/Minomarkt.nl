import { LOCALES } from '@minomarkt/shared/values/locale';
import { describe, expect, it } from 'vitest';

import { MEASURING_WORDS } from '~/content/utilities/measuring-words';
import { addCloudflare } from '~/content/utilities/privacy-cloudflare';
import { addMeasuring } from '~/content/utilities/privacy-measuring';
import { PrivacyOutcome } from '~/content/utilities/privacy-text';

const NOW = new Date('2027-01-09T12:00:00Z');

function words(text: string) {
    return { text, type: 'text' };
}

function block(type: string, ...children: object[]) {
    return { children, type };
}

function page(sentence: string, ...items: string[]) {
    const topic = {
        answer: {
            root: block('root', block('paragraph', words(sentence))),
        },
        question: '1.9 Statistieken',
    };
    return {
        root: block(
            'root',
            block('paragraph', words('Bijgewerkt op 27 december 2026.')),
            { fields: { items: [topic] }, type: 'block' },
            block(
                'list',
                ...items.map((item) => block('listitem', words(item))),
            ),
        ),
    };
}

const CLOUDFLARE = 'Cloudflare (bescherming en snelheid).';
const BACKUPS = 'Backblaze (reservekopieën).';
const WAIT = MEASURING_WORDS.nl.before;

function added(stored: unknown) {
    const change = addMeasuring(stored, 'nl', NOW);
    if (change.outcome !== PrivacyOutcome.Added) {
        throw new Error(change.outcome);
    }
    return change;
}

describe('the words about measuring by Cloudflare', () => {
    it('follow its paragraph, correct the sentence and date the page', () => {
        const { document, warnings } = added(
            page(`Eerst. ${WAIT} Daarna.`, CLOUDFLARE, BACKUPS),
        );
        const { added: sentence, after } = MEASURING_WORDS.nl;
        const [top, topic, list] = document.root.children;

        expect(warnings).toEqual([]);
        expect(JSON.stringify(top)).toContain('9 januari 2027');
        expect(JSON.stringify(topic)).toContain(`Eerst. ${after} Daarna.`);
        expect(list?.children?.[0]?.children).toEqual([
            words(CLOUDFLARE),
            expect.objectContaining({ text: ` ${sentence}` }),
        ]);
        expect(list?.children?.[1]).toEqual(block('listitem', words(BACKUPS)));
    });

    it('are added once', () => {
        const { document } = added(page(WAIT, CLOUDFLARE));
        expect(addMeasuring(document, 'nl', NOW)).toEqual({
            outcome: PrivacyOutcome.Present,
        });
    });

    it('are not added without the paragraph about Cloudflare', () => {
        expect(addMeasuring(page(WAIT, BACKUPS), 'nl', NOW)).toEqual({
            outcome: PrivacyOutcome.NoSection,
        });
    });

    it('are added with a warning where the sentence is another', () => {
        expect(added(page('Anders.', CLOUDFLARE)).warnings).toHaveLength(1);
    });

    it.each(LOCALES)('follow the paragraph in %s', (locale) => {
        const before = addCloudflare(
            page(MEASURING_WORDS[locale].before, BACKUPS),
            locale,
            NOW,
        );
        if (before.outcome !== PrivacyOutcome.Added) {
            throw new Error(before.outcome);
        }
        const change = JSON.stringify(
            addMeasuring(before.document, locale, NOW),
        );
        expect(change).toContain(MEASURING_WORDS[locale].added);
        expect(change).toContain(MEASURING_WORDS[locale].after);
    });
});
