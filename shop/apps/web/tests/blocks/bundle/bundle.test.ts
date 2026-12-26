import { describe, expect, it, vi } from 'vitest';

import { shownPackages } from '~/blocks/bundle/bundle';

import { samplePackage } from '../../sample-dish';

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

    it('shows nothing when every chosen one is gone', () => {
        expect(shownPackages(['gone'], PACKAGES)).toEqual([]);
    });
});
