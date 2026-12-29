import { ProblemCode } from '@minomarkt/shared/problems';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { LinkKind } from '~/content/fields/link';
import { linkFrom } from '~/server/content-view';

const { readSettings } = vi.hoisted(() => ({ readSettings: vi.fn() }));

vi.mock('~/environment', () => ({ environment: {} }));
vi.mock('~/server/shop', () => ({ readMenu: vi.fn(), readSettings }));

const REVIEWS = {
    googleUrl: 'https://reviews.example.test/grill',
    shopGoogleUrl: 'https://reviews.example.test/shop',
};

beforeEach(() => {
    readSettings.mockResolvedValue({ reviews: REVIEWS });
});

describe('a link to a review', () => {
    it.each([
        [LinkKind.ReviewGrill, REVIEWS.googleUrl],
        [LinkKind.ReviewShop, REVIEWS.shopGoogleUrl],
    ])('of kind %s takes its address from the settings', async (kind, url) => {
        expect(await linkFrom({ kind, text: 'Beoordeel ons' })).toMatchObject({
            address: url,
            text: 'Beoordeel ons',
        });
    });

    it('is not there without an address', async () => {
        readSettings.mockResolvedValue({
            reviews: { ...REVIEWS, shopGoogleUrl: '' },
        });
        expect(await linkFrom({ kind: LinkKind.ReviewShop })).toBeNull();
    });

    it('is not there when the shop gives no settings', async () => {
        readSettings.mockResolvedValue({
            code: ProblemCode.NotFound,
            values: {},
        });
        expect(await linkFrom({ kind: LinkKind.ReviewShop })).toBeNull();
    });
});
