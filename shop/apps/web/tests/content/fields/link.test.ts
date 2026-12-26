import { describe, expect, it } from 'vitest';

import { isOwnAddress } from '~/content/fields/link';

describe('an own address', () => {
    it.each([
        '/contact/',
        '/contact/#bezoek',
        '#aanvragen',
        'https://www.example.test/',
        'mailto:info@example.test',
        'tel:+31600000000',
    ])('may be %s', (address) => {
        expect(isOwnAddress(address)).toBe(true);
    });

    it.each([
        '',
        'contact',
        'www.example.test',
        '//example.test',
        'javascript:alert(1)',
        'data:text/html,x',
        '/twee woorden/',
    ])('may not be %o', (address) => {
        expect(isOwnAddress(address)).toBe(false);
    });
});
