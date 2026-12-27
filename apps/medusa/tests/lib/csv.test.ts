import { describe, expect, it } from 'vitest';

import { csvOf } from '~/lib/csv';

describe('a list as CSV', () => {
    it('has a header and a line for each row', () => {
        expect(
            csvOf(
                [
                    { aan: true, aantal: -2, naam: 'Sam', leeg: null },
                    { aan: false, aantal: 0, naam: '', leeg: '' },
                ],
                ',',
            ),
        ).toBe('aan,aantal,naam,leeg\ntrue,-2,Sam,\nfalse,0,,');
    });

    it('quotes what needs it', () => {
        expect(
            csvOf(
                [{ Details: '{"a":1}', Onderwerp: 'a;b', Tijd: 'x\ny' }],
                ';',
            ),
        ).toBe('Details;Onderwerp;Tijd\n"{""a"":1}";"a;b";"x\ny"');
    });

    it('has the columns of every row', () => {
        expect(csvOf([{ bot: 'a' }, { chat: 'b' }], ',')).toBe(
            'bot,chat\na,\n,b',
        );
    });

    it('is empty without rows', () => {
        expect(csvOf([], ',')).toBe('');
    });

    it.each(['=1+1', '+som', '-som', '@som', ' =som', '\t=som', '=a\nb'])(
        'makes %j harmless',
        (text) => {
            expect(csvOf([{ a: text }], ',')).toBe(`a\n"'${text}"`);
        },
    );

    it.each(['+31600000000', '-10', '-1.5', 'a=b', '9-1-2027'])(
        'leaves %s alone',
        (text) => {
            expect(csvOf([{ a: text }], ',')).toBe(`a\n${text}`);
        },
    );
});
