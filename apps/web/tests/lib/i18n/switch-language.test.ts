import { afterEach, describe, expect, it } from 'vitest';

import { pageInLanguage } from '~/lib/i18n/switch-language';

const HERE = { hash: '', pathname: '/pl/danie/frytki/', search: '?a=1' };

function offer(addresses: Readonly<Record<string, string>>): void {
    document.head.innerHTML = Object.entries(addresses)
        .map(
            ([language, path]) =>
                `<link rel="alternate" hreflang="${language}" href="https://shop.example.test${path}">`,
        )
        .join('');
}

afterEach(() => {
    document.head.innerHTML = '';
});

describe('the page in another language', () => {
    it('has the address that the page names itself', () => {
        offer({ de: '/de/gericht/pommes/', nl: '/gerecht/patat/' });
        expect(pageInLanguage(HERE, 'de')).toBe('/de/gericht/pommes/?a=1');
        expect(pageInLanguage(HERE, 'nl')).toBe('/gerecht/patat/?a=1');
    });

    it('has the Dutch word when it has none of its own', () => {
        offer({ nl: '/gerecht/patat/' });
        expect(pageInLanguage(HERE, 'tr')).toBe('/tr/yemek/patat/?a=1');
    });

    it('has fixed words on a page that names no languages', () => {
        const cart = { ...HERE, hash: '#punten', pathname: '/pl/koszyk/' };
        expect(pageInLanguage(cart, 'en')).toBe('/en/cart/?a=1#punten');
        expect(pageInLanguage(cart, 'nl')).toBe('/winkelmandje/?a=1#punten');
    });
});
