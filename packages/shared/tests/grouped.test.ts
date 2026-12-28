import { expect, it } from 'vitest';

import { groupedBy } from '@minomarkt/shared/grouped';

it('keeps the order of the keys and of the items', () => {
    const groups = groupedBy([3, 1, 4, 6, 5], (number) => number % 2);
    expect([...groups]).toEqual([
        [1, [3, 1, 5]],
        [0, [4, 6]],
    ]);
});
