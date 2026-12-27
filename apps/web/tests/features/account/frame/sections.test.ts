import { AccountPlace } from '@minomarkt/shared/values/people';
import { describe, expect, it } from 'vitest';

import {
    accountAddress,
    AccountSection,
    askedPlace,
    currentMark,
    orderAddress,
} from '~/features/account/frame/sections';

describe('the links of the account', () => {
    it('marks the page itself', () => {
        expect(currentMark(AccountSection.Saved, AccountSection.Saved)).toBe(
            'page',
        );
    });

    it.each([
        [AccountSection.Orders, AccountSection.Order],
        [AccountSection.Details, AccountSection.Addresses],
        [AccountSection.Details, AccountSection.Preferences],
    ])('marks %s for the page %s below it', (link, page) => {
        expect(currentMark(link, page)).toBe('true');
    });

    it('leaves the other links alone', () => {
        expect(
            currentMark(AccountSection.Overview, AccountSection.Orders),
        ).toBeUndefined();
    });

    it('carries the place to return to only when there is one', () => {
        expect(accountAddress(AccountSection.Overview)).toBe('/account/');
        expect(
            accountAddress(AccountSection.Overview, AccountPlace.Checkout),
        ).toBe('/account/?terug=afrekenen');
    });

    it.each(Object.values(AccountPlace))(
        'reads the place %s back from the address',
        (place) => {
            const { searchParams } = new URL(
                accountAddress(AccountSection.Overview, place),
                'https://shop.example.test',
            );
            expect(askedPlace(searchParams.get('terug'))).toBe(place);
        },
    );

    it('gives the address of one order', () => {
        expect(orderAddress('1042')).toBe('/account/bestelgegevens/1042/');
    });
});
