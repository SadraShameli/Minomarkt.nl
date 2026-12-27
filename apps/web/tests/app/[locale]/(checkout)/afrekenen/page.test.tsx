import { describe, expect, it, vi } from 'vitest';

import { generateMetadata } from '~/app/[locale]/(checkout)/afrekenen/page';

const { describeContentPage } = vi.hoisted(() => ({
    describeContentPage: vi.fn(),
}));

vi.mock('~/server/content/pages', () => ({ readPage: vi.fn() }));
vi.mock('~/blocks/checkout/checkout', () => ({ Checkout: () => null }));
vi.mock('~/views/describe-content-page', () => ({ describeContentPage }));

describe('the head of the checkout', () => {
    it('comes from its page in Payload and stays out of Google', async () => {
        describeContentPage.mockResolvedValue({
            robots: { index: true },
            title: 'Afrekenen',
        });
        const searchParams = Promise.resolve({});
        await expect(
            generateMetadata({
                params: Promise.resolve({ locale: 'nl' }),
                searchParams,
            }),
        ).resolves.toEqual({
            robots: { follow: false, index: false },
            title: 'Afrekenen',
        });
        expect(describeContentPage).toHaveBeenCalledExactlyOnceWith(
            '/afrekenen/',
            searchParams,
        );
    });
});
