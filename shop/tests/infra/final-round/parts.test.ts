import { existsSync } from 'node:fs';
import { join } from 'node:path';

import { expect, it } from 'vitest';

import { SHOP_FOLDER } from '../../../infra/final-round/missing.ts';
import { describeSteps } from '../../../infra/final-round/parts.ts';

const SPEED_AND_LOAD = [7, 8];

it('gives every step a name of its own', () => {
    const ids = describeSteps().map(({ id }) => id);

    expect(ids).toEqual([...new Set(ids)]);
});

it('starts only load and speed tests that exist', () => {
    const files = describeSteps()
        .filter(({ part }) => SPEED_AND_LOAD.includes(part))
        .flatMap(({ needs }) => needs ?? []);

    expect(files).not.toEqual([]);
    expect(
        files.filter((file) => !existsSync(join(SHOP_FOLDER, file))),
    ).toEqual([]);
});
