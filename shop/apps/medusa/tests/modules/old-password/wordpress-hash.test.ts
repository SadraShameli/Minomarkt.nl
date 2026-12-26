import { describe, expect, it } from 'vitest';

import {
    isWordpressPassword,
    trimPassword,
} from '../../../src/modules/old-password/wordpress-hash.ts';

const LONG = `${'lang woord '.repeat(20)}einde`;

const MADE_BY_PHP = [
    [
        'geheim-woord',
        '$wp$2y$04$H4uWTDmo1E2W024siEQPQ./Vxi/yh0U1PjhsryUy9dOVTYYGUN9ZG',
    ],
    [
        'Wachtwöord ñ é',
        '$wp$2y$04$kPFXnlvKtgsVjCN9b26sneigYFPU6RdZ4yiXAf4c8XIN75cf6Cefi',
    ],
    [
        LONG,
        '$wp$2y$04$fC173sIBrFrJ4BuxUz22o.OHKeVfM8IRLxqREBnaaRjH54b7ez9Gm',
    ],
] as const;

describe('a password of the old shop', () => {
    it.each(MADE_BY_PHP)('%s is accepted', async (password, hash) => {
        expect(await isWordpressPassword(password, hash)).toBe(true);
        expect(await isWordpressPassword(` ${password}\n`, hash)).toBe(true);
    });

    it.each(MADE_BY_PHP)('%s is wrong with one more sign', async (word, hash) => {
        expect(await isWordpressPassword(`${word}x`, hash)).toBe(false);
    });

    it.each([
        ['bcrypt without the kind', MADE_BY_PHP[0][1].slice(3)],
        [
            'the password itself in bcrypt',
            '$2y$04$sxERQMJN7PwalaIj4Y5Jz.e48Eonkc00QDpTPb0MRE/YJ3OCmokDW',
        ],
        ['phpass', '$P$BinventedinventedinventedinventO'],
        ['another bcrypt', MADE_BY_PHP[0][1].replace('$2y$', '$2b$')],
        ['something behind it', `${MADE_BY_PHP[0][1]}x`],
        ['an empty text', ''],
        ['nothing', undefined],
    ])('is refused for %s', async (_, hash) => {
        expect(await isWordpressPassword('geheim-woord', hash)).toBe(false);
    });
});

describe('the ends of a password', () => {
    it.each([
        [' \t\n\r\0\vwoord twee \v\0', 'woord twee'],
        ['\u00a0woord\u00a0', '\u00a0woord\u00a0'],
        ['   ', ''],
        ['', ''],
    ])('%j becomes %j, as in PHP', (typed, kept) => {
        expect(trimPassword(typed)).toBe(kept);
    });
});
