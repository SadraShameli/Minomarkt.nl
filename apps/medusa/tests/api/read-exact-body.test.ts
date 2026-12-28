import { expect, it } from 'vitest';
import { z } from 'zod';

import { readExactBody } from '~/api/read-exact-body';

const Asked = z.object({ code: z.string().min(1) });

it('gives the checked body', async () => {
    expect(await readExactBody(Asked, { code: 'one' })).toEqual({
        code: 'one',
    });
});

it.each([
    ['a missing field', {}],
    ['a field nobody asked for', { code: 'one', other: 1 }],
])('refuses %s', async (_fault, body) => {
    await expect(readExactBody(Asked, body)).rejects.toMatchObject({
        type: 'invalid_data',
    });
});
