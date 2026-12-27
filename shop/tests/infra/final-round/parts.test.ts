import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { expect, it } from 'vitest';

import { Counter } from '@minomarkt/infra/final-round/counted';
import { SHOP_FOLDER } from '@minomarkt/infra/final-round/missing';
import {
    describeJobs,
    describeSteps,
    MOST_GB,
} from '@minomarkt/infra/final-round/parts';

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

const ONLY_COMPUTER_CHROMIUM =
    /project\.name !== (?:ONE_PROJECT|'computer chromium')|browserName !== 'chromium' \|\| isMobile/;

it('opens a test for computers in Chromium on a computer', () => {
    const steps = describeSteps().filter(
        ({ counter }) => counter === Counter.Playwright,
    );
    const onComputer = new Set(
        steps
            .filter(({ command = [] }) =>
                command.includes('--project=computer chromium'),
            )
            .flatMap(({ needs = [] }) => needs),
    );
    const silent = steps
        .flatMap(({ needs = [] }) => needs)
        .filter(
            (file) =>
                !onComputer.has(file) &&
                ONLY_COMPUTER_CHROMIUM.test(
                    readFileSync(join(SHOP_FOLDER, file), 'utf8'),
                ),
        );

    expect(onComputer.size).toBeGreaterThan(0);
    expect(silent).toEqual([]);
});

it('starts nothing twice through the sign-in of staff', () => {
    for (const { command = [], counter } of describeSteps()) {
        if (counter === Counter.Playwright) {
            expect(command).toContain('--no-deps');
        }
    }
});

it('looks at the version and signs staff in before every other test', () => {
    const jobs = describeJobs().filter(({ isWithShop }) => isWithShop);

    expect(jobs).not.toEqual([]);
    for (const { id, steps } of jobs) {
        expect(steps.slice(0, 2).map((step) => step.id)).toEqual([
            `${id}-image`,
            `${id}-staff`,
        ]);
    }
});

it('asks no more memory than the Mac may give to one run', () => {
    for (const { containersGb = 0, memoryGb } of describeJobs()) {
        expect(memoryGb).toBeLessThanOrEqual(MOST_GB);
        expect(memoryGb - containersGb).toBeGreaterThanOrEqual(1);
    }
});

it('has the memory for all containers of a shop', () => {
    const limitsIn = (file: string) =>
        [
            ...readFileSync(
                join(SHOP_FOLDER, 'infra/local', file),
                'utf8',
            ).matchAll(/ mem_limit: (\d+)([gm])/g),
        ].map(
            ([, size, unit]) => Number(size) * (unit === 'g' ? 1024 : 1),
        );
    const [shop = 0, worker = 0, render = 0] = limitsIn('image.yaml');
    const databases = limitsIn('compose.yaml');
    const megabytes = [shop, shop, worker, render, ...databases].reduce(
        (sum, one) => sum + one,
        0,
    );
    const wanted = describeJobs().find(({ isWithShop }) => isWithShop);

    expect(databases).toHaveLength(2);
    expect(megabytes / 1024).toBe(wanted?.containersGb);
});

it('orders again before it counts the orders again', () => {
    const steps = describeSteps();
    const counting = steps.findIndex(({ id }) => id === 'orders-counted');

    expect(
        steps
            .slice(counting - 2, counting)
            .map(({ id, isAlwaysRun }) => [id, isAlwaysRun]),
    ).toEqual([
        ['few-portions', true],
        ['ordering', true],
    ]);
});

it('takes exactly the packages of bun.lock before anything else', () => {
    expect(describeSteps()[0]?.command).toEqual([
        'bun',
        'install',
        '--frozen-lockfile',
    ]);
});

it('stops programs in steps of their own, one test at a time', () => {
    const jobs = describeJobs();
    const kills = jobs.find(({ id }) => id === 'money-kills')?.steps ?? [];
    const money = jobs.find(({ id }) => id === 'money')?.steps[0];

    expect(kills).not.toEqual([]);
    for (const { command = [], needs } of kills) {
        expect(command).toContain('--maxWorkers=1');
        expect(needs).toHaveLength(1);
    }
    expect(money?.command).toContain('--exclude=tests/money/kills/**');
});
