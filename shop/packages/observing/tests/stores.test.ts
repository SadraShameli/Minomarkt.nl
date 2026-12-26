import { expect, it } from 'vitest';

import { askStores } from '../src/stores.ts';

it('says that a database and a Redis that are away do not answer', async () => {
    await expect(
        askStores({
            database: 'postgres://invented:invented@127.0.0.1:1/invented',
            redis: 'redis://127.0.0.1:1',
        }),
    ).resolves.toEqual({ database: false, redis: false });
});
