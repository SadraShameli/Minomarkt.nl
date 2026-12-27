import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { expect, it } from 'vitest';

const TOKEN = 'SENTRY_AUTH_TOKEN';

const image = readFileSync(
    resolve(import.meta.dirname, '../../../infra/docker/shop.Dockerfile'),
    'utf8',
);

it('gives the token of Sentry only as a secret of one step', () => {
    const lines = image.split('\n').filter((line) => line.includes(TOKEN));
    expect(lines.map((line) => line.trim())).toEqual([
        `--mount=type=secret,id=${TOKEN},env=${TOKEN} \\`,
    ]);
});

it('stops a build that leaves a source map for visitors', () => {
    expect(image).toContain(
        `RUN test -z "$(find .next/static -name '*.map')"`,
    );
});
