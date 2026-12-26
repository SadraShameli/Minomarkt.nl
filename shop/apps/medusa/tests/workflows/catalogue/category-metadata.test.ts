import { expect, it } from 'vitest';

import { mergedMetadata } from '../../../src/workflows/catalogue/category-metadata.ts';

it('keeps what is not changed and takes out what is emptied', () => {
    expect(
        mergedMetadata(
            { home_name: 'Pizza', kind: 'pizza' },
            { home_name: null, reported_address: 'pizzas' },
        ),
    ).toEqual({ kind: 'pizza', reported_address: 'pizzas' });
    expect(mergedMetadata(null, { kind: 'pizza' })).toEqual({ kind: 'pizza' });
});
