import { afterEach, describe, expect, it } from 'vitest';

import { addressWithKey, takeKeyOutOfAddress } from '~/features/order/kept-key';
import { languageSwitchUrl } from '~/lib/i18n/language-switch-url';

const ORDER = '/afrekenen/bestelling-ontvangen/1042/';

afterEach(() => {
    window.history.replaceState(null, '', '/');
});

describe('the key of an order', () => {
    it('goes along to another language', () => {
        window.history.replaceState(null, '', `${ORDER}?key=invented`);
        takeKeyOutOfAddress('invented');
        expect(window.location.search).toBe('');
        expect(languageSwitchUrl(addressWithKey(), 'ar')).toBe(
            '/ar/checkout/order-received/1042/?key=invented&taal=1',
        );
    });

    it('is added to no other page', () => {
        window.history.replaceState(null, '', '/pakketten/?a=1');
        expect(languageSwitchUrl(addressWithKey(), 'ar')).toBe(
            '/ar/deals/?a=1&taal=1',
        );
    });
});
