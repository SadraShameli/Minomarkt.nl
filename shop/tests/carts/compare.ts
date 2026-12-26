import {
    Cents,
    SignedCents,
    VatRate,
} from '@minomarkt/shared/shapes/basics';
import * as z from 'zod';

import { CHOICES, CHOICE_GROUPS, DISHES, PACKAGES } from './dishes.ts';
import {
    EXAMPLE_CARTS,
    EXAMPLE_ORDERS,
    choicesOf,
    inOneOrder,
    newAmounts,
} from './index.ts';
import type {
    ExampleCart,
    ExampleItem,
    ExampleLine,
    ExpectedAmounts,
} from './schema.ts';

const EXPORT = 'export';

const Verdict = { OnPurpose: 'On purpose', Fault: 'FAULT' } as const;

type Verdict = (typeof Verdict)[keyof typeof Verdict];

const Reading = z.object({
    number: z.int().positive(),
    refused: z.boolean(),
    lines: z.array(
        z.object({ grossCents: Cents, beforePackageCents: Cents }),
    ),
    coupons: z.array(z.object({ code: z.string(), cents: Cents })),
    vat: z.array(z.object({ vatRate: VatRate, vatCents: SignedCents })),
    goodsCents: Cents,
    pointsCents: Cents,
    pointsSpent: z.int().nonnegative(),
    packageCents: Cents,
    depositCents: Cents,
    totalCents: Cents,
    pointsEarned: z.int().nonnegative(),
});
type Reading = z.infer<typeof Reading>;

type Figures = Map<string, string>;

type Difference = {
    cart: number;
    what: string;
    expected: string;
    current: string;
    new: string;
    verdict: Verdict;
};

const NOTHING = '-';

function euros(cents: number): string {
    const whole = Math.trunc(Math.abs(cents) / 100);
    const rest = String(Math.abs(cents) % 100).padStart(2, '0');
    return `${cents < 0 ? '-' : ''}€${whole}.${rest}`;
}

function bothShops(amounts: Omit<Reading, 'number' | 'refused'>): Figures {
    return new Map([
        ...amounts.lines.flatMap((line, index): [string, string][] => [
            [`Dish ${index + 1}, price`, euros(line.grossCents)],
            [
                `Dish ${index + 1}, after coupons and points`,
                euros(line.beforePackageCents),
            ],
        ]),
        ...amounts.coupons.map(({ code, cents }): [string, string] => [
            `Coupon ${code}`,
            euros(cents),
        ]),
        ...amounts.vat.map(({ vatRate, vatCents }): [string, string] => [
            `VAT ${vatRate / 100}%`,
            euros(vatCents),
        ]),
        ['Dishes', euros(amounts.goodsCents)],
        ['Points, discount', euros(amounts.pointsCents)],
        ['Points, taken', String(amounts.pointsSpent)],
        ['Package saving', euros(amounts.packageCents)],
        ['Deposit', euros(amounts.depositCents)],
        ['To pay', euros(amounts.totalCents)],
        ['Points, earned', String(amounts.pointsEarned)],
    ]);
}

function shared(amounts: ExpectedAmounts): Figures {
    return bothShops({
        ...amounts,
        lines: amounts.lines.map(({ grossCents, netCents, packageCents }) => ({
            grossCents,
            beforePackageCents: netCents + packageCents,
        })),
        packageCents: amounts.packageSavingsCents.reduce(
            (sum, cents) => sum + cents,
            0,
        ),
    });
}

function onlyNewShop(amounts: ExpectedAmounts): Figures {
    return new Map([
        ...amounts.lines.flatMap((line, index): [string, string][] => [
            [`Dish ${index + 1}, coupons`, euros(line.couponCents)],
            [`Dish ${index + 1}, points`, euros(line.pointsCents)],
            [`Dish ${index + 1}, package`, euros(line.packageCents)],
            [`Dish ${index + 1}, to pay`, euros(line.netCents)],
            [`Dish ${index + 1}, VAT`, euros(line.vatCents)],
        ]),
        ...amounts.packageSavingsCents.map((cents, index): [string, string] => [
            `Package ${index + 1}`,
            euros(cents),
        ]),
    ]);
}

function inNewShop(amounts: ExpectedAmounts): Figures {
    return new Map([...shared(amounts), ...onlyNewShop(amounts)]);
}

function withRefusal(figures: Figures, refused: boolean): Figures {
    return new Map([...figures, ['Refused', refused ? 'yes' : 'no']]);
}

function differencesOf(cart: ExampleCart, reading: Reading): Difference[] {
    const expected = withRefusal(
        inNewShop(inOneOrder(cart.expected)),
        cart.refused !== null,
    );
    const today = withRefusal(
        shared({
            ...cart.expected,
            vat: cart.difference?.todayVat ?? cart.expected.vat,
        }),
        cart.refused !== null,
    );
    const current = withRefusal(bothShops(reading), reading.refused);
    const calculated = inNewShop(newAmounts(cart));
    const names = new Set([
        ...expected.keys(),
        ...current.keys(),
        ...calculated.keys(),
    ]);
    return [...names].flatMap((what) => {
        const isNewRight =
            what === 'Refused' || calculated.get(what) === expected.get(what);
        const isTodayRight = current.get(what) === today.get(what);
        const isSame =
            !current.has(what) || current.get(what) === expected.get(what);
        if (isNewRight && isTodayRight && isSame) {
            return [];
        }
        return [
            {
                cart: cart.number,
                what,
                expected: expected.get(what) ?? NOTHING,
                current: current.get(what) ?? NOTHING,
                new: calculated.get(what) ?? NOTHING,
                verdict:
                    isNewRight && isTodayRight
                        ? Verdict.OnPurpose
                        : Verdict.Fault,
            },
        ];
    });
}

function withChoices(line: ExampleLine) {
    return { ...line, choices: choicesOf(line) };
}

function itemWithChoices(item: ExampleItem) {
    return 'dish' in item
        ? withChoices(item)
        : { ...item, copies: item.copies.map((copy) => copy.map(withChoices)) };
}

function forCurrentShop() {
    return {
        dishes: DISHES,
        choices: CHOICES,
        choiceGroups: CHOICE_GROUPS,
        packages: PACKAGES,
        carts: EXAMPLE_CARTS.map((cart) => ({
            number: cart.number,
            items: cart.items.map(itemWithChoices),
            removed: cart.removed.map(withChoices),
            tried: cart.refused?.items.map(itemWithChoices) ?? [],
            dishChanges: cart.dishChanges,
            discounts: cart.discounts,
            points: cart.points,
            depositMode: cart.depositMode,
            person: cart.person,
            earlierOrder: cart.earlierOrder,
        })),
    };
}

function table(differences: Difference[]): string {
    return [
        '| Cart | What | Expected | Current shop | New shop | |',
        '| --- | --- | --- | --- | --- | --- |',
        ...differences.map(
            (row) =>
                `| ${row.cart} | ${row.what} | ${row.expected} | ${row.current} | ${row.new} | ${row.verdict} |`,
        ),
    ].join('\n');
}

function report(differences: Difference[]): string {
    const faults = differences.filter(
        ({ verdict }) => verdict === Verdict.Fault,
    );
    const reasons = EXAMPLE_CARTS.flatMap(({ number, difference }) =>
        difference === null ? [] : [`- Cart ${number}: ${difference.reason}`],
    );
    const onlyNew = EXAMPLE_ORDERS.map(
        ({ number, proves }) => `- ${number}: ${proves}`,
    );
    return [
        '# Example carts: the current shop next to the new shop',
        `${EXAMPLE_CARTS.length} carts compared. ${differences.length - faults.length} amounts differ on purpose, ${faults.length} are a fault.`,
        '## Differences',
        differences.length === 0 ? 'None.' : table(differences),
        '## Why some differ on purpose',
        reasons.join('\n'),
        '## Only in the new shop, not compared here',
        onlyNew.join('\n'),
        '',
    ].join('\n\n');
}

async function compare(path: string): Promise<void> {
    const readings = z.array(Reading).parse(await Bun.file(path).json());
    const differences = EXAMPLE_CARTS.flatMap((cart) => {
        const found = readings.filter(({ number }) => number === cart.number);
        const [reading] = found;
        if (reading === undefined || found.length > 1) {
            throw new Error(`Cart ${cart.number} has ${found.length} readings`);
        }
        return differencesOf(cart, reading);
    });
    process.stdout.write(report(differences));
    if (differences.some(({ verdict }) => verdict === Verdict.Fault)) {
        process.exitCode = 1;
    }
}

const [task] = process.argv.slice(2);

if (task === undefined) {
    throw new Error('Give "export", or the file with the current amounts');
}

if (task === EXPORT) {
    process.stdout.write(JSON.stringify(forCurrentShop()));
} else {
    await compare(task);
}
