import { expect, it } from 'vitest';

import { mergedMetadata } from '~/workflows/catalogue/category-metadata';

it('keeps what is not changed and takes out what is emptied', () => {
    expect(
        mergedMetadata(
            { home_name: 'Pizza', kind: 'pizza' },
            { home_name: null, photo_id: '7' },
        ),
    ).toEqual({ kind: 'pizza', photo_id: '7' });
    expect(mergedMetadata(null, { kind: 'pizza' })).toEqual({ kind: 'pizza' });
});
