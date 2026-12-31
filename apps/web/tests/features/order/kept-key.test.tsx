import { afterEach, describe, expect, it } from 'vitest';

import {
    addressWithKey,
    keepKey,
    takeKeyOutOfAddress,
} from '~/features/order/kept-key';
import { pageInLanguage } from '~/lib/i18n/switch-language';

const ORDER = '/afrekenen/bestelling-ontvangen/1042/';

afterEach(() => {
    window.history.replaceState(null, '', '/');
});

describe('the key of an order', () => {
    it('goes along to another language', () => {
        window.history.replaceState(null, '', `${ORDER}?code=invented`);
        takeKeyOutOfAddress('invented');
        expect(window.location.search).toBe('');
        expect(pageInLanguage(addressWithKey(), 'ar')).toBe(
            '/ar/checkout/order-received/1042/?code=invented',
        );
    });

    it('restores access beside other parameters on its own path', () => {
        window.history.replaceState(null, '', `${ORDER}?code=invented`);
        takeKeyOutOfAddress('invented');
        const entry: unknown = window.history.state;
        window.history.replaceState(
            entry,
            '',
            `${ORDER}?id=other&tag=a&tag=b&token=extra#part`,
        );
        const address = addressWithKey();
        expect(address.searchParams.get('code')).toBe('invented');
        expect(address.searchParams.getAll('tag')).toEqual(['a', 'b']);
        expect(address.hash).toBe('#part');
        window.history.replaceState(entry, '', `${ORDER}?code=other`);
        expect(addressWithKey().searchParams.get('code')).toBe('other');
        window.history.replaceState(entry, '', ORDER.replace('1042', '1043'));
        expect(addressWithKey().searchParams.has('code')).toBe(false);
    });

    it('keeps access when tags replace the history state', () => {
        window.history.replaceState({ other: 1 }, '', `${ORDER}?id=ad`);
        keepKey('invented');
        expect(window.history.state).toMatchObject({ other: 1 });
        expect(addressWithKey().searchParams.get('code')).toBe('invented');
    });

    it('restores access on a translated order page', () => {
        const path = '/ar/checkout/order-received/1042/';
        window.history.replaceState(null, '', `${path}?code=invented`);
        takeKeyOutOfAddress('invented');
        expect(addressWithKey().searchParams.get('code')).toBe('invented');
    });

    it('never restores an old key on an unrelated page', () => {
        window.history.replaceState(
            { minoOrderKey: 'invented' },
            '',
            '/pakketten/?tag=a',
        );
        expect(addressWithKey().searchParams.has('code')).toBe(false);
    });

    it('is added to no other page', () => {
        window.history.replaceState(null, '', '/pakketten/?a=1');
        expect(pageInLanguage(addressWithKey(), 'ar')).toBe('/ar/deals/?a=1');
    });
});
