import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { expect, it } from 'vitest';

import { Counter } from '@minomarkt/infra/final-round/counted';
import { SHOP_FOLDER } from '@minomarkt/infra/final-round/missing';
import { describeSteps } from '@minomarkt/infra/final-round/parts';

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

it.each(
    describeSteps().filter(
        ({ counter, needs = [] }) =>
            counter === Counter.Playwright && needs.length > 0,
    ),
)('$id uses a browser in which its tests do not skip', (step) => {
    const { command = [], needs = [] } = step;
    const wantsComputer = needs.some((file) =>
        ONLY_COMPUTER_CHROMIUM.test(
            readFileSync(join(SHOP_FOLDER, file), 'utf8'),
        ),
    );
    const isWebKitOnly = command.every((word) => !word.includes('chromium'));

    expect(
        !wantsComputer ||
            isWebKitOnly ||
            command.includes('--project=computer chromium'),
    ).toBe(true);
});

it('starts nothing twice through the sign-in of staff', () => {
    for (const { command = [], counter } of describeSteps()) {
        if (counter === Counter.Playwright) {
            expect(command).toContain('--no-deps');
        }
    }
});

it('signs staff in before the browsers, and changes the whole shop last', () => {
    const inShop = describeSteps()
        .filter(({ counter }) => counter === Counter.Playwright)
        .map(({ id }) => id);

    expect(inShop.at(0)).toBe('staff-sign-in');
    expect(inShop.at(-1)).toBe('whole-shop');
});
