import { describe, expect, it } from 'vitest';

import { messageFaults } from './message-checks.ts';

const PIECES = '{count, plural, one {{count} stuk} other {{count} stuks}}';
const PIECES_POLISH =
    '{count, plural, one {{count} a} few {{count} b} many {{count} c} other {{count} d}}';

function faultsInPolish(dutch: string, polish?: string): string[] {
    return messageFaults({ text: dutch }, (locale) =>
        locale === 'pl'
            ? { ...(polish === undefined ? {} : { text: polish }) }
            : { text: dutch },
    )
        .filter(({ locale }) => locale === 'pl')
        .map(({ fault }) => fault);
}

describe('the check of the message files', () => {
    it.each([
        ['Sluiten', 'Zamknij'],
        ['van {opens} tot {closes}', 'od {opens} do {closes}'],
        [
            '{on, select, true {aan} other {uit}}',
            '{on, select, true {wł.} other {wył.}}',
        ],
        [PIECES, PIECES_POLISH],
        ['Zie <link>ons beleid</link>', 'Zobacz <link>zasady</link>'],
    ])('accepts %s', (dutch, polish) => {
        expect(faultsInPolish(dutch, polish)).toEqual([]);
    });

    it.each([
        ['Sluiten', undefined, 'is missing'],
        ['Sluiten', ' ', 'is missing'],
        ['tot {closes}', 'do {close}', 'has other names or tags than in Dutch'],
        ['<b>Kip</b>', 'Kurczak', 'has other names or tags than in Dutch'],
        [PIECES, PIECES, 'has no form few, many'],
        [
            PIECES,
            PIECES_POLISH.replace('{count} a', '# a'),
            'has # instead of the name of the number',
        ],
    ])('refuses %s as %s', (dutch, polish, fault) => {
        expect(faultsInPolish(dutch, polish)).toContain(fault);
    });

    it('refuses a text that Dutch does not have', () => {
        expect(
            messageFaults({}, (locale) => (locale === 'tr' ? { a: 'b' } : {})),
        ).toEqual([{ fault: 'is not in Dutch', key: 'a', locale: 'tr' }]);
    });
});
