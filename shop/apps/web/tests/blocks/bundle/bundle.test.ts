import { describe, expect, it, vi } from 'vitest';

import { shownPackages } from '~/blocks/bundle/bundle';

import { samplePackage } from '@minomarkt/web/tests/sample-dish';

vi.mock('~/server/shop', () => ({ readMenu: vi.fn() }));

const PACKAGES = [
    samplePackage({ id: 'second', position: 2 }),
    samplePackage({ id: 'first', position: 1 }),
];

describe('the block with packages', () => {
    it('shows all packages in their order when none is chosen', () => {
        expect(shownPackages([], PACKAGES).map(({ id }) => id)).toEqual([
            'first',
            'second',
        ]);
    });

    it('shows the chosen ones in the chosen order', () => {
        expect(
            shownPackages(['second', 'gone', 'first'], PACKAGES).map(
                ({ id }) => id,
            ),
        ).toEqual(['second', 'first']);
    });

    it('stops at 6 packages', () => {
        const many = Array.from({ length: 8 }, (_, position) =>
            samplePackage({ id: `package-${position}`, position }),
        );
        expect(shownPackages([], many)).toHaveLength(6);
        expect(
            shownPackages(
                many.map(({ id }) => id),
                many,
            ),
        ).toHaveLength(6);
    });

    it('shows nothing when every chosen one is gone', () => {
        expect(shownPackages(['gone'], PACKAGES)).toEqual([]);
    });
});
