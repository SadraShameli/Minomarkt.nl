import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { expect, it } from 'vitest';

import { services } from './read-compose.ts';

const START = 'compose -p <app> -f ./shop/docker-compose.dokploy.yml ';
const REFUSED_BY_DOKPLOY = /[;|`$(){}<>\n\\]|(?<!&)&(?!&)|&&&/;
const TWO_COPIES = ['render', 'medusa', 'web'];

const guide = readFileSync(
    resolve(import.meta.dirname, '../../../infra/running.md'),
    'utf8',
);
const line =
    guide
        .split('\n')
        .find((text) => text.trim().startsWith(`${START}build &&`))
        ?.trim() ?? '';
const parts = line
    .split(' && docker ')
    .map((part) => part.slice(START.length));

function placeOf(part: string): number {
    const place = parts.indexOf(part);
    expect(place, part).toBeGreaterThan(-1);
    return place;
}

it('is a line that Dokploy accepts', () => {
    expect(line).not.toBe('');
    expect(line.replaceAll('<app>', 'invented')).not.toMatch(
        REFUSED_BY_DOKPLOY,
    );
    for (const part of line.split(' && docker ')) {
        expect(part.startsWith(START)).toBe(true);
    }
});

it('names every service of the compose file', () => {
    const words = new Set(parts.join(' ').split(' '));
    expect(
        Object.keys(services).filter((service) => !words.has(service)),
    ).toEqual([]);
});

it('never lets one command stop the programs for another one', () => {
    for (const part of parts) {
        if (/^(?:run|up) /.test(part)) {
            expect(part).toContain(' --no-deps ');
        }
    }
});

it('changes the tables after the save and before any program', () => {
    const migrate = placeOf('run --rm -T --no-deps migrate');
    expect(placeOf('run --rm -T --no-deps save')).toBeLessThan(migrate);
    expect(placeOf('rm --force render medusa worker web')).toBeGreaterThan(
        migrate,
    );
});

it.each(TWO_COPIES)('stops the old %s only after a healthy new one', (name) => {
    const second = placeOf(
        `up -d --no-deps --wait --no-recreate --scale ${name}=2 ${name}`,
    );
    const alone = parts.findIndex(
        (part, place) =>
            place > second &&
            part.startsWith('up -d --no-deps --wait ') &&
            part.endsWith(` ${name}`),
    );
    expect(alone).toBeGreaterThan(second);
});

it('never runs two workers, and proves the version before it stops one', () => {
    expect(line).not.toContain('worker=');
    expect(placeOf('up -d --no-deps --wait worker')).toBeGreaterThan(
        placeOf(
            'up -d --no-deps --wait --no-recreate --scale medusa=2 medusa',
        ),
    );
});
