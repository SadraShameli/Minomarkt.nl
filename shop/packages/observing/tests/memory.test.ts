import { expect, it } from 'vitest';

import { shareOfLimit } from '../src/memory.ts';

it('counts no memory that the system can take back', () => {
    expect(shareOfLimit('900\n', '1000\n', 'anon 1\ninactive_file 400\n')).toBe(
        0.5,
    );
});

it('knows no share without a limit', () => {
    expect(shareOfLimit('900\n', 'max\n', '')).toBeNull();
});
