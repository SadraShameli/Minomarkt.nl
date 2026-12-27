import { afterEach, describe, expect, it } from 'vitest';

import { addressWithKey, takeKeyOutOfAddress } from '~/features/order/kept-key';
import { pageInLanguage } from '~/lib/i18n/switch-language';

const ORDER = '/afrekenen/bestelling-ontvangen/1042/';

afterEach(() => {
    window.history.replaceState(null, '', '/');
});

describe('the key of an order', () => {
    it('goes along to another language', () => {
        window.history.replaceState(null, '', `${ORDER}?key=invented`);
        takeKeyOutOfAddress('invented');
        expect(window.location.search).toBe('');
        expect(pageInLanguage(addressWithKey(), 'ar')).toBe(
            '/ar/checkout/order-received/1042/?key=invented',
        );
    });

    it('is added to no other page', () => {
        window.history.replaceState(null, '', '/pakketten/?a=1');
        expect(pageInLanguage(addressWithKey(), 'ar')).toBe(
            '/ar/deals/?a=1',
        );
    });
});
