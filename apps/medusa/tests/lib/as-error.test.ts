import { expect, it } from 'vitest';

import { asError } from '~/lib/as-error';

it('passes an error on as it is', () => {
    const error = new TypeError('Invented fault');
    expect(asError(error)).toBe(error);
});

it('keeps anything else as the cause', () => {
    expect(asError('invented')).toMatchObject({ cause: 'invented' });
});
