import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import {
    LimitName,
    LimitPlace,
    LIMITS,
    WithoutCounter,
} from '../src/limits.ts';

const SPECS = '../../../specs/';

const SECONDS: Readonly<Record<string, number>> = {
    second: 1,
    minute: 60,
    hour: 3600,
    day: 86_400,
};

const WITHOUT_COUNTER: Readonly<Record<string, WithoutCounter>> = {
    'Let through': WithoutCounter.LetThrough,
    Refuse: WithoutCounter.Refuse,
};

const ROW =
    /^\| ([A-Z][a-z ]+) \| (\d+) in (\d+) (second|minute|hour|day)s? \| (Let through|Refuse) \|(.*)$/;

function readRows(file: string) {
    const path = fileURLToPath(new URL(`${SPECS}${file}`, import.meta.url));
    return readFileSync(path, 'utf8')
        .split('\n')
        .flatMap((line) => {
            const [, title, number, period, unit, column, rest] =
                ROW.exec(line) ?? [];
            if (!title || !unit || !column || rest === undefined) {
                return [];
            }
            return [
                {
                    name: title.toLowerCase().replaceAll(' ', '_'),
                    number: Number(number),
                    rest,
                    seconds: Number(period) * (SECONDS[unit] ?? 0),
                    withoutCounter: WITHOUT_COUNTER[column],
                },
            ];
        });
}

const ONLY_IN_THE_NEW_SHOP: ReadonlySet<string> = new Set([
    LimitName.AdminOwnRefresh,
    LimitName.AdminPersonList,
    LimitName.ErrorReports,
    LimitName.UnknownPayment,
]);

const ANSWERED_ONCE = 'reorder_click';

const inventory = readRows('001-nextjs-shop/inventory.md').filter(
    ({ name }) => name !== ANSWERED_ONCE,
);
const plan = readRows('004-access/plan.md');
const names = Object.values(LimitName).toSorted();
const limits = new Map<string, (typeof LIMITS)[LimitName]>(
    Object.entries(LIMITS),
);

describe.each([
    [
        'the inventory',
        inventory,
        names.filter((name) => !ONLY_IN_THE_NEW_SHOP.has(name)),
    ],
    ['the plan', plan, names],
])('LIMITS next to %s', (_source, rows, wanted) => {
    it('has the same limits', () => {
        expect(rows.map(({ name }) => name).toSorted()).toEqual(wanted);
    });

    it.each(rows)(
        'has the numbers of $name',
        ({ name, number, seconds, withoutCounter }) => {
            expect(limits.get(name)).toMatchObject({
                number,
                seconds,
                withoutCounter,
            });
        },
    );
});

describe('the place of a limit', () => {
    const texts = plan.reduce<string[]>(
        (before, { rest }) => [
            ...before,
            rest.includes('Same') ? `${before.at(-1)} ${rest}` : rest,
        ],
        [],
    );

    it.each(plan.map(({ name }, row) => [name, texts[row] ?? ''] as const))(
        'follows the plan for %s',
        (name, text) => {
            const places = limits.get(name)?.places ?? [];
            expect(places.includes(LimitPlace.Address)).toBe(
                text.includes('By address'),
            );
            expect(places.includes(LimitPlace.Work)).toBe(
                /In the work|P17 for Telegram/.test(text),
            );
        },
    );

    it('counts 33 limits by address', () => {
        const byAddress = Object.values(LIMITS).filter(({ places }) =>
            places.includes(LimitPlace.Address),
        );
        expect(byAddress).toHaveLength(33);
    });
});
