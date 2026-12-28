import { expect, it } from 'vitest';

import { readsQuery } from '~/content/utilities/query-blocks';

it.each(['knowledge-base', 'menu-board', 'product-overview'])(
    'finds %s among the blocks and deep in a text',
    (blockType) => {
        expect(readsQuery([{ blockType }], null)).toBe(true);
        expect(
            readsQuery(undefined, {
                root: { children: [{ fields: { blockType }, type: 'block' }] },
            }),
        ).toBe(true);
    },
);

it('leaves a page alone that only talks about it', () => {
    expect(
        readsQuery([{ blockType: 'accordion', title: 'knowledge-base' }], {}),
    ).toBe(false);
});
